import {
  isValidLocalDate,
  parseSafetyDecision,
  parseScheduledOccurrence,
  parseSessionResult,
  parseUserProfile,
  parseValidList,
  parseWeekPlan,
} from '../domain/guards';
import type {
  SafetyDecision,
  ScheduledOccurrence,
  SessionResult,
  UserProfile,
  WeekPlan,
} from '../domain/types';
import { CURRENT_STORAGE_SCHEMA_VERSION, type WorkoutRepository } from './repository';

/** Minimal key-value contract; `@react-native-async-storage/async-storage` satisfies it structurally. */
export interface StorageBackend {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  getAllKeys(): Promise<readonly string[]>;
  multiGet?(keys: readonly string[]): Promise<readonly (readonly [string, string | null])[]>;
  multiSet?(keyValuePairs: ReadonlyArray<readonly [string, string]>): Promise<void>;
  multiRemove?(keys: readonly string[]): Promise<void>;
}

export function createMemoryStorageBackend(): StorageBackend {
  const map = new Map<string, string>();
  return {
    getItem: async (key) => map.get(key) ?? null,
    setItem: async (key, value) => {
      map.set(key, value);
    },
    removeItem: async (key) => {
      map.delete(key);
    },
    getAllKeys: async () => [...map.keys()],
    multiGet: async (keys) => keys.map((key) => [key, map.get(key) ?? null] as const),
    multiSet: async (pairs) => {
      for (const [key, value] of pairs) {
        map.set(key, value);
      }
    },
    multiRemove: async (keys) => {
      for (const key of keys) {
        map.delete(key);
      }
    },
  };
}

export interface StorageMigration {
  /** Version the store is at after this migration ran. Must be contiguous starting at 1. */
  toVersion: number;
  run(backend: StorageBackend, keyPrefix: string): Promise<void>;
}

export const DEFAULT_MIGRATIONS: readonly StorageMigration[] = [
  // v1: initial layout; nothing to transform on a fresh store.
  { toVersion: 1, run: async () => undefined },
];

/** Compact weekly roll-up replacing raw results older than the retention window. */
export interface WeeklyResultSummary {
  weekStartDate: string;
  sessions: number;
  elapsedSec: number;
  activeModerateSec: number;
  activeVigorousSec: number;
  completionPctSum: number;
  painFlagCount: number;
}

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export function parseWeeklyResultSummary(value: unknown): WeeklyResultSummary | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.weekStartDate !== 'string' || !isValidLocalDate(record.weekStartDate)) return null;
  if (
    !isFiniteNonNegative(record.sessions) ||
    !isFiniteNonNegative(record.elapsedSec) ||
    !isFiniteNonNegative(record.activeModerateSec) ||
    !isFiniteNonNegative(record.activeVigorousSec) ||
    !isFiniteNonNegative(record.completionPctSum) ||
    !isFiniteNonNegative(record.painFlagCount)
  ) {
    return null;
  }
  return {
    weekStartDate: record.weekStartDate,
    sessions: record.sessions,
    elapsedSec: record.elapsedSec,
    activeModerateSec: record.activeModerateSec,
    activeVigorousSec: record.activeVigorousSec,
    completionPctSum: record.completionPctSum,
    painFlagCount: record.painFlagCount,
  };
}

export interface AsyncStorageRepositoryOptions {
  backend: StorageBackend;
  keyPrefix?: string;
  migrations?: readonly StorageMigration[];
  now?: () => Date;
  retentionDays?: number;
}

export const SESSION_RESULT_RETENTION_DAYS = 180;
const DAY_MS = 86_400_000;

function isoDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Monday (UTC) of the week containing the ISO timestamp / date. */
export function weekStartOf(isoTimestamp: string): string {
  const ms = Date.parse(isoTimestamp.length === 10 ? `${isoTimestamp}T00:00:00Z` : isoTimestamp);
  const dow = (new Date(ms).getUTCDay() + 6) % 7;
  return isoDay(ms - dow * DAY_MS);
}

export class StorageSchemaError extends Error {}

export class AsyncStorageWorkoutRepository implements WorkoutRepository {
  private readonly backend: StorageBackend;
  private readonly prefix: string;
  private readonly migrations: readonly StorageMigration[];
  private readonly now: () => Date;
  private readonly retentionDays: number;
  private ready: Promise<void> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private lastPrunedDay: string | null = null;

  constructor(options: AsyncStorageRepositoryOptions) {
    this.backend = options.backend;
    this.prefix = options.keyPrefix ?? 'workout:';
    this.migrations = options.migrations ?? DEFAULT_MIGRATIONS;
    this.now = options.now ?? (() => new Date());
    this.retentionDays = options.retentionDays ?? SESSION_RESULT_RETENTION_DAYS;
    this.validateMigrations();
  }

  // ---------- keys & primitives ----------

  private key(name: string): string {
    return `${this.prefix}${name}`;
  }

  private async readRawJson(name: string): Promise<unknown> {
    const raw = await this.backend.getItem(this.key(name));
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }

  private async readValidated<T>(name: string, parser: (value: unknown) => T | null): Promise<T | null> {
    const parsed = await this.readRawJson(name);
    if (parsed === null) return null;
    return parser(parsed);
  }

  private async readValidatedList<T>(name: string, parser: (value: unknown) => T | null): Promise<T[]> {
    const parsed = await this.readRawJson(name);
    return parseValidList(parsed, parser);
  }

  private async writeJson(name: string, value: unknown): Promise<void> {
    await this.backend.setItem(this.key(name), JSON.stringify(value));
  }

  private async readMultiRawJson(names: readonly string[]): Promise<Map<string, unknown>> {
    const out = new Map<string, unknown>();
    if (names.length === 0) return out;
    if (this.backend.multiGet) {
      const pairs = await this.backend.multiGet(names.map((n) => this.key(n)));
      for (const [fullKey, raw] of pairs) {
        const name = fullKey.slice(this.prefix.length);
        if (raw === null) {
          out.set(name, null);
          continue;
        }
        try {
          out.set(name, JSON.parse(raw) as unknown);
        } catch {
          out.set(name, null);
        }
      }
      return out;
    }
    const entries = await Promise.all(names.map(async (n) => [n, await this.readRawJson(n)] as const));
    for (const [name, parsed] of entries) {
      out.set(name, parsed);
    }
    return out;
  }

  private async writeMultiJson(entries: ReadonlyArray<readonly [string, unknown]>): Promise<void> {
    if (entries.length === 0) return;
    const pairs: Array<readonly [string, string]> = entries.map(([name, value]) => [
      this.key(name),
      JSON.stringify(value),
    ]);
    if (this.backend.multiSet) {
      await this.backend.multiSet(pairs);
      return;
    }
    await Promise.all(pairs.map(([k, v]) => this.backend.setItem(k, v)));
  }

  private async removeMulti(names: readonly string[]): Promise<void> {
    if (names.length === 0) return;
    const fullKeys = names.map((n) => this.key(n));
    if (this.backend.multiRemove) {
      await this.backend.multiRemove(fullKeys);
      return;
    }
    await Promise.all(fullKeys.map((k) => this.backend.removeItem(k)));
  }

  private async keysWithPrefix(sub: string): Promise<string[]> {
    const full = this.key(sub);
    const all = await this.backend.getAllKeys();
    return all.filter((k) => k.startsWith(full)).map((k) => k.slice(this.prefix.length));
  }

  /** Serialises read-modify-write sequences (AsyncStorage has no transactions). */
  private serialize<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  /** Used by non-serialised entry points; migration itself runs inside the write queue. */
  private ensureReady(): Promise<void> {
    this.ready ??= this.serialize(() => this.migrate());
    return this.ready;
  }

  /** Used from inside `serialize()`; never queues (would deadlock on itself). */
  private ensureReadyLocked(): Promise<void> {
    this.ready ??= this.migrate();
    return this.ready;
  }

  private async migrate(): Promise<void> {
    try {
      await this.runMigrations();
    } catch (error) {
      this.ready = null;
      throw error;
    }
  }

  // ---------- schema versioning ----------

  private validateMigrations(): void {
    this.migrations.forEach((m, i) => {
      if (m.toVersion !== i + 1) {
        throw new StorageSchemaError(
          `Migrations must be contiguous from 1; got ${m.toVersion} at index ${i}`,
        );
      }
    });
  }

  private targetVersion(): number {
    return this.migrations.length > 0 ? this.migrations.length : CURRENT_STORAGE_SCHEMA_VERSION;
  }

  async getSchemaVersion(): Promise<number> {
    const raw = await this.backend.getItem(this.key('schemaVersion'));
    const parsed = raw === null ? 0 : Number.parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  migrateIfNeeded(): Promise<void> {
    return this.ensureReady();
  }

  private async runMigrations(): Promise<void> {
    let version = await this.getSchemaVersion();
    const target = this.targetVersion();
    if (version > target) {
      throw new StorageSchemaError(`Stored schema ${version} is newer than supported ${target}`);
    }
    for (const m of this.migrations) {
      if (m.toVersion <= version) continue;
      await m.run(this.backend, this.prefix);
      version = m.toVersion;
      await this.backend.setItem(this.key('schemaVersion'), String(version));
    }
    await this.pruneSessionResultsUnlocked();
  }

  // ---------- profile / safety ----------

  async getProfile(): Promise<UserProfile | null> {
    await this.ensureReady();
    return this.readValidated('profile', parseUserProfile);
  }

  async saveProfile(profile: UserProfile): Promise<void> {
    await this.ensureReady();
    await this.writeJson('profile', profile);
  }

  async getLatestSafetyDecision(): Promise<SafetyDecision | null> {
    await this.ensureReady();
    return this.readValidated('safety:latest', parseSafetyDecision);
  }

  async saveSafetyDecision(decision: SafetyDecision): Promise<void> {
    await this.ensureReady();
    await this.writeJson('safety:latest', decision);
  }

  // ---------- plans & occurrences ----------

  async getWeekPlan(weekStartDate: string): Promise<WeekPlan | null> {
    await this.ensureReady();
    return this.readValidated(`weekplan:${weekStartDate}`, parseWeekPlan);
  }

  async saveWeekPlan(plan: WeekPlan): Promise<void> {
    await this.ensureReady();
    await this.writeJson(`weekplan:${plan.weekStartDate}`, plan);
  }

  async listOccurrences(fromLocalDate: string, toLocalDate: string): Promise<ScheduledOccurrence[]> {
    await this.ensureReady();
    const prefix = 'occ:';
    const keys = (await this.keysWithPrefix(prefix)).filter((k) => {
      const date = k.slice(prefix.length);
      return date >= fromLocalDate && date <= toLocalDate;
    });
    const buckets = await Promise.all(keys.map((k) => this.readValidatedList(k, parseScheduledOccurrence)));
    return buckets
      .flat()
      .sort((a, b) => `${a.localDate}${a.localTime ?? ''}`.localeCompare(`${b.localDate}${b.localTime ?? ''}`));
  }

  upsertOccurrence(occurrence: ScheduledOccurrence): Promise<void> {
    return this.saveOccurrences([occurrence]);
  }

  saveOccurrences(occurrences: ScheduledOccurrence[]): Promise<void> {
    return this.serialize(async () => {
      await this.ensureReadyLocked();
      if (occurrences.length === 0) return;

      const incomingById = new Map<string, ScheduledOccurrence>();
      for (const occ of occurrences) {
        incomingById.set(occ.id, occ);
      }

      const incomingByBucket = new Map<string, ScheduledOccurrence[]>();
      for (const occ of incomingById.values()) {
        const bucket = `occ:${occ.localDate}`;
        const list = incomingByBucket.get(bucket);
        if (list) list.push(occ);
        else incomingByBucket.set(bucket, [occ]);
      }

      const existingKeys = await this.keysWithPrefix('occ:');
      const rawByKey = await this.readMultiRawJson(existingKeys);

      const toSet: Array<readonly [string, ScheduledOccurrence[]]> = [];
      const toRemove: string[] = [];
      const handledBuckets = new Set<string>();

      for (const k of existingKeys) {
        const existing = parseValidList(rawByKey.get(k) ?? null, parseScheduledOccurrence);
        const kept = existing.filter((o) => !incomingById.has(o.id));
        const added = incomingByBucket.get(k);
        if (added) {
          handledBuckets.add(k);
          toSet.push([k, [...kept, ...added]]);
        } else if (kept.length !== existing.length) {
          if (kept.length === 0) toRemove.push(k);
          else toSet.push([k, kept]);
        }
      }

      for (const [k, added] of incomingByBucket) {
        if (!handledBuckets.has(k)) {
          toSet.push([k, added]);
        }
      }

      await this.writeMultiJson(toSet);
      await this.removeMulti(toRemove);
    });
  }

  // ---------- session results ----------

  appendSessionResult(result: SessionResult): Promise<void> {
    return this.serialize(async () => {
      await this.ensureReadyLocked();
      const name = `results:${result.completedAt.slice(0, 7)}`;
      const chunk = await this.readValidatedList(name, parseSessionResult);
      chunk.push(result);
      await this.writeJson(name, chunk);
      const parsedMs = Date.parse(result.completedAt);
      const cutoffMs = this.now().getTime() - this.retentionDays * DAY_MS;
      const isExpired = Number.isFinite(parsedMs) && parsedMs < cutoffMs;
      await this.pruneSessionResultsUnlocked(isExpired);
    });
  }

  /** Newest first. */
  async listSessionResults(limit?: number): Promise<SessionResult[]> {
    await this.ensureReady();
    const keys = (await this.keysWithPrefix('results:')).sort().reverse();
    const out: SessionResult[] = [];
    for (const k of keys) {
      const chunk = await this.readValidatedList(k, parseSessionResult);
      out.push(...[...chunk].sort((a, b) => b.completedAt.localeCompare(a.completedAt)));
      if (limit !== undefined && out.length >= limit) break;
    }
    return limit === undefined ? out : out.slice(0, limit);
  }

  async listWeeklyRollups(): Promise<WeeklyResultSummary[]> {
    await this.ensureReady();
    const keys = (await this.keysWithPrefix('rollup:')).sort();
    const all = await Promise.all(keys.map((k) => this.readValidated(k, parseWeeklyResultSummary)));
    return all.filter((r): r is WeeklyResultSummary => r !== null);
  }

  /** Rolls raw results older than the retention window into weekly summaries and deletes them. */
  pruneSessionResults(): Promise<void> {
    return this.serialize(async () => {
      await this.ensureReadyLocked();
      await this.pruneSessionResultsUnlocked(true);
    });
  }

  private async pruneSessionResultsUnlocked(force = false): Promise<void> {
    const today = isoDay(this.now().getTime());
    if (!force) {
      if (this.lastPrunedDay === today) return;
      const storedDay = await this.backend.getItem(this.key('lastPruneDay'));
      if (storedDay === today) {
        this.lastPrunedDay = today;
        return;
      }
    }
    const cutoffMs = this.now().getTime() - this.retentionDays * DAY_MS;
    const cutoffMonth = isoDay(cutoffMs).slice(0, 7);
    for (const k of await this.keysWithPrefix('results:')) {
      if (k.slice('results:'.length) > cutoffMonth) continue;
      const chunk = await this.readValidatedList(k, parseSessionResult);
      const old = chunk.filter((r) => Date.parse(r.completedAt) < cutoffMs);
      if (old.length === 0) continue;
      await this.rollUp(old);
      // Records with unparseable timestamps are kept rather than silently dropped.
      const keep = chunk.filter((r) => !old.includes(r));
      if (keep.length === 0) await this.backend.removeItem(this.key(k));
      else await this.writeJson(k, keep);
    }
    this.lastPrunedDay = today;
    await this.backend.setItem(this.key('lastPruneDay'), today);
  }

  private async rollUp(results: SessionResult[]): Promise<void> {
    const byWeek = new Map<string, SessionResult[]>();
    for (const r of results) {
      const wk = weekStartOf(r.completedAt);
      byWeek.set(wk, [...(byWeek.get(wk) ?? []), r]);
    }
    for (const [weekStartDate, items] of byWeek) {
      const name = `rollup:${weekStartDate}`;
      const prev = await this.readValidated(name, parseWeeklyResultSummary);
      const base: WeeklyResultSummary = prev ?? {
        weekStartDate,
        sessions: 0,
        elapsedSec: 0,
        activeModerateSec: 0,
        activeVigorousSec: 0,
        completionPctSum: 0,
        painFlagCount: 0,
      };
      for (const r of items) {
        base.sessions += 1;
        base.elapsedSec += r.elapsedSec;
        base.activeModerateSec += r.activeModerateSec;
        base.activeVigorousSec += r.activeVigorousSec;
        base.completionPctSum += r.completionPct;
        base.painFlagCount += r.painFlags?.length ?? 0;
      }
      await this.writeJson(name, base);
    }
  }

  // ---------- reset ----------

  /** Removes every key owned by this repository (including the schema version). */
  clearAll(): Promise<void> {
    return this.serialize(async () => {
      const all = await this.backend.getAllKeys();
      const owned = all.filter((k) => k.startsWith(this.prefix));
      if (owned.length > 0) {
        if (this.backend.multiRemove) await this.backend.multiRemove(owned);
        else await Promise.all(owned.map((k) => this.backend.removeItem(k)));
      }
      this.ready = null;
      this.lastPrunedDay = null;
    });
  }
}
