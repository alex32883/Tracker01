import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "@workout_sessions_v1";
const GOAL_KEY = "@daily_goal_sets_v1";

const DEFAULT_GOAL = 12;
const MIN_GOAL = 1;
const MAX_GOAL = 999;

export type SessionEntry = {
  exerciseLabel: string;
  exerciseName: string;
  sets: number;
};

export type WorkoutSession = {
  id: string;
  savedAt: string;
  entries: SessionEntry[];
};

export async function loadSessions(): Promise<WorkoutSession[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((session: Record<string, unknown>) => {
      const entries = Array.isArray(session.entries)
        ? session.entries.map((e: Record<string, unknown>) => ({
            exerciseLabel: String(
              e.exerciseLabel ?? e.slotLabel ?? "Exercise"
            ),
            exerciseName: String(e.exerciseName ?? ""),
            sets: Number(e.sets) || 0,
          }))
        : [];
      return {
        id: String(session.id ?? ""),
        savedAt: String(session.savedAt ?? ""),
        entries,
      } as WorkoutSession;
    });
  } catch {
    return [];
  }
}

export async function appendSession(session: WorkoutSession): Promise<void> {
  const all = await loadSessions();
  all.unshift(session);
  await AsyncStorage.setItem(KEY, JSON.stringify(all));
}

export async function loadDailyGoal(): Promise<number> {
  const raw = await AsyncStorage.getItem(GOAL_KEY);
  if (raw == null) return DEFAULT_GOAL;
  const n = parseInt(raw, 10);
  if (!Number.isFinite(n)) return DEFAULT_GOAL;
  return Math.min(MAX_GOAL, Math.max(MIN_GOAL, n));
}

export async function saveDailyGoal(goal: number): Promise<void> {
  const n = Math.min(MAX_GOAL, Math.max(MIN_GOAL, Math.round(goal)));
  await AsyncStorage.setItem(GOAL_KEY, String(n));
}
