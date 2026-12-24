import { cancelSnackReminders } from '../platform/notifications';
import { cancelPendingAlarms } from '../services/notifications';
import type { WorkoutRepository } from '../storage/repository';

export interface ResetWorkoutDataDeps {
  cancelAlarms?: () => Promise<void>;
  cancelSnacks?: () => Promise<void>;
}

/**
 * Cancels all scheduled urgent alarms and snack reminders (native + web),
 * clears all persisted workout storage, and re-runs schema migration.
 */
export async function resetWorkoutData(
  repo: WorkoutRepository,
  deps: ResetWorkoutDataDeps = {},
): Promise<void> {
  const cancelAlarms = deps.cancelAlarms ?? (() => cancelPendingAlarms());
  const cancelSnacks = deps.cancelSnacks ?? (() => cancelSnackReminders());

  await Promise.allSettled([cancelAlarms(), cancelSnacks()]);
  await repo.clearAll();
  await repo.migrateIfNeeded();
}
