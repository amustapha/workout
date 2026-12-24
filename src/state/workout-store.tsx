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
import type {
  ScheduledOccurrence,
  SafetyDecision,
  SessionResult,
  UserProfile,
  WeekPlan,
} from '../domain/types';
import {
  applyPostSessionFeedback,
  compileWeekPlan,
  createUnknownSafetyDecision,
  evaluateSafetyTriage,
  getCurrentWeekStartDate,
  isSafetyBlockedState,
  resolveBootstrapRoute,
  type BootstrapRoute,
  type PostSessionRecommendation,
  type SafetyTriageAnswers,
} from '../engine';
import {
  createWorkoutRepository,
  type WorkoutRepository,
} from '../storage';
import { resetWorkoutData } from './reset-data';

export type StoreStatus = 'loading' | 'ready' | 'error';

export interface WorkoutStateValue {
  status: StoreStatus;
  error: string | null;
  profile: UserProfile | null;
  safetyDecision: SafetyDecision | null;
  weekPlan: WeekPlan | null;
  sessionResults: SessionResult[];
  bootstrapRoute: BootstrapRoute;
}

export interface WorkoutActionsValue {
  updateOccurrence: (occurrence: ScheduledOccurrence) => Promise<void>;
  updateWeekPlan: (nextPlan: WeekPlan) => Promise<void>;
  appendSessionResult: (result: SessionResult) => Promise<PostSessionRecommendation | null>;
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

export interface WorkoutStoreValue extends WorkoutStateValue, WorkoutActionsValue {}

const WorkoutStateContext = createContext<WorkoutStateValue | null>(null);
const WorkoutActionsContext = createContext<WorkoutActionsValue | null>(null);

export interface WorkoutProviderProps {
  children: ReactNode;
  repository?: WorkoutRepository;
}

export function WorkoutProvider({ children, repository }: WorkoutProviderProps) {
  const repoRef = useRef<WorkoutRepository>(repository ?? createWorkoutRepository());
  const [status, setStatus] = useState<StoreStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [safetyDecision, setSafetyDecision] = useState<SafetyDecision | null>(null);
  const [weekPlan, setWeekPlan] = useState<WeekPlan | null>(null);
  const [sessionResults, setSessionResults] = useState<SessionResult[]>([]);
  const profileRef = useRef<UserProfile | null>(null);
  const weekPlanRef = useRef<WeekPlan | null>(null);
  const sessionResultsRef = useRef<SessionResult[]>([]);
  const lastTriageAnswersRef = useRef<SafetyTriageAnswers>({});

  useEffect(() => {
    profileRef.current = profile;
    weekPlanRef.current = weekPlan;
    sessionResultsRef.current = sessionResults;
  }, [profile, weekPlan, sessionResults]);

  const loadFromStorage = useCallback(async () => {
    const repo = repoRef.current;
    try {
      setStatus('loading');
      setError(null);
      await repo.migrateIfNeeded();
      const [loadedProfile, loadedSafety, loadedPlan, loadedResults] = await Promise.all([
        repo.getProfile(),
        repo.getLatestSafetyDecision(),
        repo.getWeekPlan(getCurrentWeekStartDate()),
        repo.listSessionResults(60),
      ]);
      profileRef.current = loadedProfile;
      weekPlanRef.current = loadedPlan;
      sessionResultsRef.current = loadedResults;
      setProfile(loadedProfile);
      setSafetyDecision(loadedSafety);
      setWeekPlan(loadedPlan);
      setSessionResults(loadedResults);
      setStatus('ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load local workout data.');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void loadFromStorage();
  }, [loadFromStorage]);

  const updateOccurrence = useCallback(async (occurrence: ScheduledOccurrence) => {
    const repo = repoRef.current;
    await repo.upsertOccurrence(occurrence);
    const current = weekPlanRef.current;
    if (!current) return;
    const next: WeekPlan = {
      ...current,
      occurrences: current.occurrences.map((o) => (o.id === occurrence.id ? occurrence : o)),
    };
    weekPlanRef.current = next;
    await repo.saveWeekPlan(next);
    setWeekPlan(next);
  }, []);

  const updateWeekPlan = useCallback(async (nextPlan: WeekPlan) => {
    const repo = repoRef.current;
    weekPlanRef.current = nextPlan;
    await repo.saveWeekPlan(nextPlan);
    for (const occ of nextPlan.occurrences) {
      await repo.upsertOccurrence(occ);
    }
    setWeekPlan(nextPlan);
  }, []);

  const appendSessionResult = useCallback(
    async (result: SessionResult): Promise<PostSessionRecommendation | null> => {
      const repo = repoRef.current;
      await repo.appendSessionResult(result);
      // Newest first, matching listSessionResults ordering.
      const history = sessionResultsRef.current;
      sessionResultsRef.current = [result, ...history];
      setSessionResults((prev) => [result, ...prev]);
      const occ = weekPlanRef.current?.occurrences.find((o) => o.id === result.occurrenceId);
      if (occ) {
        const state = result.completionPct >= 90 ? 'completed' : 'partial';
        await updateOccurrence({ ...occ, state });
      }
      const currentProfile = profileRef.current;
      if (!currentProfile) return null;
      // applyPostSessionFeedback expects oldest -> newest history.
      return applyPostSessionFeedback([...history].reverse(), result, currentProfile);
    },
    [updateOccurrence],
  );

  const completeOnboarding = useCallback(
    async (nextProfile: UserProfile, nextSafety: SafetyDecision, nextPlan: WeekPlan) => {
      const repo = repoRef.current;
      await repo.saveProfile(nextProfile);
      await repo.saveSafetyDecision(nextSafety);
      await repo.saveWeekPlan(nextPlan);
      for (const occ of nextPlan.occurrences) {
        await repo.upsertOccurrence(occ);
      }
      profileRef.current = nextProfile;
      weekPlanRef.current = nextPlan;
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
        profileRef.current = updatedProfile;
        setProfile(updatedProfile);
      }
      await repo.saveSafetyDecision(decision);
      setSafetyDecision(decision);
      if (isSafetyBlockedState(decision.state)) {
        weekPlanRef.current = null;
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
    const currentProfile = profileRef.current;
    if (!currentProfile) {
      return null;
    }
    const nextFlags = currentProfile.capabilityFlags.includes('clinician_cleared')
      ? [...currentProfile.capabilityFlags]
      : [...currentProfile.capabilityFlags, 'clinician_cleared' as const];
    const updatedProfile: UserProfile = {
      ...currentProfile,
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
  }, [completeOnboarding]);

  const resetAllData = useCallback(async () => {
    await resetWorkoutData(repoRef.current);
    profileRef.current = null;
    weekPlanRef.current = null;
    sessionResultsRef.current = [];
    lastTriageAnswersRef.current = {};
    setProfile(null);
    setSafetyDecision(null);
    setWeekPlan(null);
    setSessionResults([]);
    setError(null);
    setStatus('ready');
  }, []);

  const bootstrapRoute = useMemo(
    () => resolveBootstrapRoute(profile, safetyDecision),
    [profile, safetyDecision],
  );

  const stateValue = useMemo<WorkoutStateValue>(
    () => ({
      status,
      error,
      profile,
      safetyDecision,
      weekPlan,
      sessionResults,
      bootstrapRoute,
    }),
    [bootstrapRoute, error, profile, safetyDecision, sessionResults, status, weekPlan],
  );

  const actionsValue = useMemo<WorkoutActionsValue>(
    () => ({
      updateOccurrence,
      updateWeekPlan,
      appendSessionResult,
      completeOnboarding,
      recordSafetyDecision,
      reopenSafetyScreen,
      acknowledgeClinicianClearance,
      resetAllData,
      refresh: loadFromStorage,
    }),
    [
      acknowledgeClinicianClearance,
      appendSessionResult,
      completeOnboarding,
      loadFromStorage,
      recordSafetyDecision,
      reopenSafetyScreen,
      resetAllData,
      updateOccurrence,
      updateWeekPlan,
    ],
  );

  return (
    <WorkoutActionsContext.Provider value={actionsValue}>
      <WorkoutStateContext.Provider value={stateValue}>{children}</WorkoutStateContext.Provider>
    </WorkoutActionsContext.Provider>
  );
}

export function useWorkoutState(): WorkoutStateValue {
  const ctx = useContext(WorkoutStateContext);
  if (!ctx) {
    throw new Error('useWorkoutState must be used inside <WorkoutProvider>.');
  }
  return ctx;
}

export function useWorkoutActions(): WorkoutActionsValue {
  const ctx = useContext(WorkoutActionsContext);
  if (!ctx) {
    throw new Error('useWorkoutActions must be used inside <WorkoutProvider>.');
  }
  return ctx;
}

export function useWorkoutStore(): WorkoutStoreValue {
  const state = useContext(WorkoutStateContext);
  const actions = useContext(WorkoutActionsContext);
  if (!state || !actions) {
    throw new Error('useWorkoutStore must be used inside <WorkoutProvider>.');
  }
  return useMemo(() => ({ ...state, ...actions }), [state, actions]);
}
