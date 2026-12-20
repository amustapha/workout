import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { SafetyDecision, UserProfile, WeekPlan } from '../domain/types';
import {
  compileWeekPlan,
  createUnknownSafetyDecision,
  evaluateSafetyTriage,
  getCurrentWeekStartDate,
  isSafetyBlockedState,
  resolveBootstrapRoute,
  type BootstrapRoute,
  type SafetyTriageAnswers,
} from '../engine';
import {
  createWorkoutRepository,
  type AsyncStorageWorkoutRepository,
  type WorkoutRepository,
} from '../storage';

export type StoreStatus = 'loading' | 'ready' | 'error';

export interface WorkoutStoreValue {
  status: StoreStatus;
  error: string | null;
  profile: UserProfile | null;
  safetyDecision: SafetyDecision | null;
  weekPlan: WeekPlan | null;
  bootstrapRoute: BootstrapRoute;
  completeOnboarding: (
    profile: UserProfile,
    safetyDecision: SafetyDecision,
    weekPlan: WeekPlan,
  ) => Promise<void>;
  recordSafetyDecision: (
    decision: SafetyDecision,
    updatedProfile?: UserProfile,
    triageAnswers?: SafetyTriageAnswers,
  ) => Promise<void>;
  reopenSafetyScreen: () => Promise<void>;
  acknowledgeClinicianClearance: () => Promise<{
    profile: UserProfile;
    safetyDecision: SafetyDecision;
    weekPlan: WeekPlan;
  } | null>;
  resetAllData: () => Promise<void>;
  refresh: () => Promise<void>;
}

const WorkoutStoreContext = createContext<WorkoutStoreValue | null>(null);

export interface WorkoutProviderProps {
  children: ReactNode;
  repository?: WorkoutRepository;
}

function isClearableRepo(repo: WorkoutRepository): repo is AsyncStorageWorkoutRepository {
  return 'clearAll' in repo && typeof (repo as AsyncStorageWorkoutRepository).clearAll === 'function';
}

export function WorkoutProvider({ children, repository }: WorkoutProviderProps) {
  const repoRef = useRef<WorkoutRepository>(repository ?? createWorkoutRepository());
  const [status, setStatus] = useState<StoreStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [safetyDecision, setSafetyDecision] = useState<SafetyDecision | null>(null);
  const [weekPlan, setWeekPlan] = useState<WeekPlan | null>(null);
  const lastTriageAnswersRef = useRef<SafetyTriageAnswers>({});

  const loadFromStorage = useCallback(async () => {
    const repo = repoRef.current;
    try {
      setStatus('loading');
      setError(null);
      await repo.migrateIfNeeded();
      const [loadedProfile, loadedSafety, loadedPlan] = await Promise.all([
        repo.getProfile(),
        repo.getLatestSafetyDecision(),
        repo.getWeekPlan(getCurrentWeekStartDate()),
      ]);
      setProfile(loadedProfile);
      setSafetyDecision(loadedSafety);
      setWeekPlan(loadedPlan);
      setStatus('ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load local workout data.');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void loadFromStorage();
  }, [loadFromStorage]);

  const completeOnboarding = useCallback(
    async (nextProfile: UserProfile, nextSafety: SafetyDecision, nextPlan: WeekPlan) => {
      const repo = repoRef.current;
      await repo.saveProfile(nextProfile);
      await repo.saveSafetyDecision(nextSafety);
      await repo.saveWeekPlan(nextPlan);
      for (const occ of nextPlan.occurrences) {
        await repo.upsertOccurrence(occ);
      }
      setProfile(nextProfile);
      setSafetyDecision(nextSafety);
      setWeekPlan(nextPlan);
      setStatus('ready');
    },
    [],
  );

  const recordSafetyDecision = useCallback(
    async (
      decision: SafetyDecision,
      updatedProfile?: UserProfile,
      triageAnswers?: SafetyTriageAnswers,
    ) => {
      const repo = repoRef.current;
      if (triageAnswers) {
        lastTriageAnswersRef.current = { ...triageAnswers };
      }
      if (updatedProfile) {
        await repo.saveProfile(updatedProfile);
        setProfile(updatedProfile);
      }
      await repo.saveSafetyDecision(decision);
      setSafetyDecision(decision);
      if (isSafetyBlockedState(decision.state)) {
        setWeekPlan(null);
      }
      setStatus('ready');
    },
    [],
  );

  /** Clears only the blocked safety decision back to 'unknown' without wiping user profile or history. */
  const reopenSafetyScreen = useCallback(async () => {
    const repo = repoRef.current;
    const unknownDecision = createUnknownSafetyDecision();
    await repo.saveSafetyDecision(unknownDecision);
    lastTriageAnswersRef.current = {};
    setSafetyDecision(unknownDecision);
    setStatus('ready');
  }, []);

  const acknowledgeClinicianClearance = useCallback(async () => {
    if (!profile) {
      return null;
    }
    const nextFlags = profile.capabilityFlags.includes('clinician_cleared')
      ? [...profile.capabilityFlags]
      : [...profile.capabilityFlags, 'clinician_cleared' as const];
    const updatedProfile: UserProfile = {
      ...profile,
      capabilityFlags: nextFlags,
    };
    const nextSafety = evaluateSafetyTriage(lastTriageAnswersRef.current, updatedProfile);
    const nextPlan = compileWeekPlan(updatedProfile, nextSafety, getCurrentWeekStartDate());
    await completeOnboarding(updatedProfile, nextSafety, nextPlan);
    return {
      profile: updatedProfile,
      safetyDecision: nextSafety,
      weekPlan: nextPlan,
    };
  }, [completeOnboarding, profile]);

  const resetAllData = useCallback(async () => {
    const repo = repoRef.current;
    if (isClearableRepo(repo)) {
      await repo.clearAll();
      await repo.migrateIfNeeded();
    }
    setProfile(null);
    setSafetyDecision(null);
    setWeekPlan(null);
    setError(null);
    setStatus('ready');
  }, []);

  const bootstrapRoute = useMemo(
    () => resolveBootstrapRoute(profile, safetyDecision),
    [profile, safetyDecision],
  );

  const value = useMemo<WorkoutStoreValue>(
    () => ({
      status,
      error,
      profile,
      safetyDecision,
      weekPlan,
      bootstrapRoute,
      completeOnboarding,
      recordSafetyDecision,
      reopenSafetyScreen,
      acknowledgeClinicianClearance,
      resetAllData,
      refresh: loadFromStorage,
    }),
    [
      acknowledgeClinicianClearance,
      bootstrapRoute,
      completeOnboarding,
      error,
      loadFromStorage,
      profile,
      recordSafetyDecision,
      reopenSafetyScreen,
      resetAllData,
      safetyDecision,
      status,
      weekPlan,
    ],
  );

  return <WorkoutStoreContext.Provider value={value}>{children}</WorkoutStoreContext.Provider>;
}

export function useWorkoutStore(): WorkoutStoreValue {
  const ctx = useContext(WorkoutStoreContext);
  if (!ctx) {
    throw new Error('useWorkoutStore must be used inside <WorkoutProvider>.');
  }
  return ctx;
}
