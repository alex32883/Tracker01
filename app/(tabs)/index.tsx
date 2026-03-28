import { MaterialIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WorkoutSlot } from "@/components/WorkoutSlot";
import { colors, radii } from "@/constants/theme";
import { appendSession, loadDailyGoal, saveDailyGoal } from "@/lib/storage";

const AVATAR_URI =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuCvWAd4PGijW6mhh0Y0N7bXNVb8NhtvmqGRQtNAla1hJlFoxuMxF9MMsg5widkW7tti9FwJZMzT8G80qbhl1aHxThPvz8oRUTvPsSaz3Sv4C8l7hJWJ8EvGUpMXuARI83JSjx2ud7EzyLhqq1-5EQHv2RCv6XenbU7OqwyYjVQexD97f6sd0PspUZeGLeumJ41oNB0NvZmgBEvZc_fcpdSlKGqzNURnri_t8gi9Pln_xf2WJ22ljRC2m2P-27uTAT5VvIGln7ceT18";

const OPTIONS = [
  [
    "Running",
    "Cycling",
    "Swimming",
    "Weightlifting",
    "Yoga",
    "Swing",
    "Press",
    "Mudgar",
  ],
  [
    "Pushups",
    "Squats",
    "Pullups",
    "Plank",
    "Burpees",
    "Swing",
    "Press",
    "Mudgar",
  ],
  [
    "Squats",
    "Pushups",
    "Pullups",
    "Lunges",
    "Dips",
    "Swing",
    "Press",
    "Mudgar",
  ],
] as const;

const DEFAULT_SLOTS = [
  { exercise: "Running", count: 8 },
  { exercise: "Pushups", count: 0 },
  { exercise: "Squats", count: 0 },
];

function formatHeroDate(d: Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

export default function WorkoutScreen() {
  const [slots, setSlots] = useState(DEFAULT_SLOTS);
  const [dailyGoal, setDailyGoal] = useState(12);
  const [goalModalVisible, setGoalModalVisible] = useState(false);
  const [goalDraft, setGoalDraft] = useState(12);

  useEffect(() => {
    loadDailyGoal().then(setDailyGoal);
  }, []);

  const totalSets = useMemo(
    () => slots.reduce((acc, s) => acc + s.count, 0),
    [slots]
  );

  const progressPct = useMemo(() => {
    const target = Math.max(1, dailyGoal);
    return Math.min(100, Math.round((totalSets / target) * 100));
  }, [totalSets, dailyGoal]);

  const openGoalModal = useCallback(() => {
    setGoalDraft(dailyGoal);
    setGoalModalVisible(true);
  }, [dailyGoal]);

  const applyGoalDraft = useCallback(async () => {
    const next = Math.max(1, Math.min(999, goalDraft));
    await saveDailyGoal(next);
    setDailyGoal(next);
    setGoalModalVisible(false);
  }, [goalDraft]);

  const updateExercise = useCallback((index: number, name: string) => {
    setSlots((prev) =>
      prev.map((s, i) => (i === index ? { ...s, exercise: name } : s))
    );
  }, []);

  const addSet = useCallback((index: number) => {
    setSlots((prev) =>
      prev.map((s, i) =>
        i === index ? { ...s, count: s.count + 1 } : s
      )
    );
  }, []);

  const startWorkout = useCallback(() => {
    setSlots((prev) => prev.map((s) => ({ ...s, count: 0 })));
  }, []);

  const onSave = useCallback(async () => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const savedAt = new Date().toISOString();
    await appendSession({
      id,
      savedAt,
      entries: slots.map((s, i) => ({
        exerciseLabel: `Exercise ${i + 1}`,
        exerciseName: s.exercise,
        sets: s.count,
      })),
    });
    Alert.alert("Saved", "Your activity was logged to History.");
  }, [slots]);

  const todayLabel = useMemo(() => formatHeroDate(new Date()), []);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable
              hitSlop={12}
              onPress={() => {}}
              style={({ pressed }) => pressed && { opacity: 0.8 }}
            >
              <MaterialIcons name="menu" size={28} color={colors.primary} />
            </Pressable>
            <Text style={styles.title}>MY WORKOUT</Text>
          </View>
          <View style={styles.avatarWrap}>
            <Image
              source={{ uri: AVATAR_URI }}
              style={styles.avatar}
              contentFit="cover"
            />
          </View>
        </View>

        <Pressable
          onPress={startWorkout}
          accessibilityRole="button"
          accessibilityLabel="Start a workout"
          style={({ pressed }) => [
            styles.startWorkoutBtn,
            pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
          ]}
        >
          <MaterialIcons name="play-arrow" size={22} color={colors.primary} />
          <Text style={styles.startWorkoutLabel}>Start a workout</Text>
        </Pressable>

        <View style={styles.hero}>
          <Text style={styles.heroKicker}>Session Log</Text>
          <View style={styles.heroTitleRow}>
            <Text style={[styles.heroHeadline, styles.heroHeadlineInRow]}>
              PUSH YOUR{"\n"}LIMITS
            </Text>
            <Pressable
              onPress={openGoalModal}
              accessibilityRole="button"
              accessibilityLabel="Set a goal"
              style={({ pressed }) => [
                styles.setGoalBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Text style={styles.setGoalBtnText}>Set a goal</Text>
            </Pressable>
          </View>
          <Text style={styles.heroDate}>{todayLabel}</Text>
        </View>

        <Modal
          visible={goalModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setGoalModalVisible(false)}
        >
          <View style={styles.modalRoot}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={StyleSheet.absoluteFill}
              onPress={() => setGoalModalVisible(false)}
            />
            <View style={styles.modalCardWrap}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>Daily target (sets)</Text>
                <View style={styles.goalStepper}>
                  <Pressable
                    onPress={() => setGoalDraft((g) => Math.max(1, g - 1))}
                    style={styles.goalStepBtn}
                    accessibilityLabel="Decrease goal"
                  >
                    <MaterialIcons name="remove" size={22} color={colors.primary} />
                  </Pressable>
                  <Text style={styles.goalStepValue}>{goalDraft}</Text>
                  <Pressable
                    onPress={() => setGoalDraft((g) => Math.min(999, g + 1))}
                    style={styles.goalStepBtn}
                    accessibilityLabel="Increase goal"
                  >
                    <MaterialIcons name="add" size={22} color={colors.primary} />
                  </Pressable>
                </View>
                <View style={styles.modalActions}>
                  <Pressable
                    onPress={() => setGoalModalVisible(false)}
                    style={styles.modalBtnSecondary}
                  >
                    <Text style={styles.modalBtnSecondaryText}>Cancel</Text>
                  </Pressable>
                  <Pressable onPress={applyGoalDraft} style={styles.modalBtnPrimary}>
                    <Text style={styles.modalBtnPrimaryText}>Done</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        </Modal>

        <View style={styles.sequenceCard}>
          <View style={styles.sequenceHead}>
            <MaterialIcons name="reorder" size={22} color={colors.primary} />
            <Text style={styles.sequenceTitle}>Workout Sequence</Text>
          </View>
          {slots.map((slot, index) => (
            <WorkoutSlot
              key={index}
              exerciseLabel={`Exercise ${index + 1}`}
              options={[...OPTIONS[index]]}
              exercise={slot.exercise}
              onExerciseChange={(v) => updateExercise(index, v)}
              count={slot.count}
              onAddSet={() => addSet(index)}
              showDivider={index > 0}
            />
          ))}
        </View>

        <View style={styles.goalCard}>
          <View style={styles.goalTop}>
            <View>
              <Text style={styles.goalTitle}>Goal Progress</Text>
              <Text style={styles.goalSub}>
                Daily target: {dailyGoal} sets
              </Text>
            </View>
            <Text style={styles.goalPct}>{progressPct}%</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.trackFill, { width: `${progressPct}%` }]} />
          </View>
        </View>

        <Pressable onPress={onSave} style={({ pressed }) => [pressed && { transform: [{ scale: 0.98 }] }]}>
          <LinearGradient
            colors={[colors.primary, colors.primaryContainer]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.saveBtn}
          >
            <Text style={styles.saveLabel}>Save Activity</Text>
          </LinearGradient>
        </Pressable>

        <View style={{ height: 120 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: {
    paddingHorizontal: 24,
    paddingBottom: 24,
    maxWidth: 520,
    width: "100%",
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 16 },
  title: {
    fontFamily: "Lexend_900Black",
    fontSize: 22,
    letterSpacing: 4,
    color: colors.primary,
    textTransform: "uppercase",
  },
  avatarWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: colors.primaryContainer,
  },
  avatar: { width: "100%", height: "100%" },
  startWorkoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 20,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: radii.xxl,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  startWorkoutLabel: {
    fontFamily: "Lexend_700Bold",
    fontSize: 15,
    letterSpacing: 0.8,
    color: colors.primary,
  },
  hero: { marginTop: 0, marginBottom: 32 },
  heroTitleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 8,
  },
  setGoalBtn: {
    marginTop: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: "rgba(167,51,0,0.35)",
  },
  setGoalBtnText: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 11,
    letterSpacing: 0.5,
    color: colors.primary,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: "rgba(78,33,30,0.45)",
    justifyContent: "center",
  },
  modalCardWrap: {
    paddingHorizontal: 28,
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },
  modalCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderRadius: radii.xxl,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(224,156,150,0.4)",
  },
  modalTitle: {
    fontFamily: "Lexend_700Bold",
    fontSize: 18,
    color: colors.onSurface,
    marginBottom: 20,
    textAlign: "center",
  },
  goalStepper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    marginBottom: 24,
  },
  goalStepBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceContainer,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  goalStepValue: {
    fontFamily: "Lexend_900Black",
    fontSize: 36,
    minWidth: 72,
    textAlign: "center",
    color: colors.primary,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
  },
  modalBtnSecondary: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  modalBtnSecondaryText: {
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 16,
    color: colors.onSurfaceVariant,
  },
  modalBtnPrimary: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: colors.primary,
    borderRadius: radii.xl,
  },
  modalBtnPrimaryText: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 16,
    color: "#ffffff",
  },
  heroKicker: {
    fontFamily: "PlusJakartaSans_800ExtraBold",
    fontSize: 12,
    letterSpacing: 3,
    textTransform: "uppercase",
    color: colors.primary,
  },
  heroHeadline: {
    fontFamily: "Lexend_900Black",
    fontSize: 36,
    lineHeight: 40,
    color: colors.onSurface,
    marginTop: 8,
  },
  heroHeadlineInRow: {
    marginTop: 0,
    flex: 1,
    minWidth: 0,
  },
  heroDate: {
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 16,
    color: colors.onSurfaceVariant,
    marginTop: 8,
  },
  sequenceCard: {
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: 40,
    padding: 24,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: "rgba(224,156,150,0.35)",
    shadowColor: "#4e211e",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.06,
    shadowRadius: 40,
    elevation: 4,
  },
  sequenceHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 28,
    paddingHorizontal: 8,
  },
  sequenceTitle: {
    fontFamily: "PlusJakartaSans_800ExtraBold",
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.primary,
  },
  goalCard: {
    backgroundColor: colors.surfaceContainerHighest,
    borderRadius: 32,
    padding: 28,
    marginBottom: 24,
  },
  goalTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 16,
  },
  goalTitle: {
    fontFamily: "Lexend_700Bold",
    fontSize: 20,
    color: colors.onSurface,
  },
  goalSub: {
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 12,
    color: colors.onSurfaceVariant,
    marginTop: 4,
  },
  goalPct: {
    fontFamily: "Lexend_900Black",
    fontSize: 26,
    color: colors.secondary,
  },
  track: {
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHighest,
    overflow: "hidden",
  },
  trackFill: {
    height: "100%",
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
  },
  saveBtn: {
    paddingVertical: 22,
    borderRadius: 28,
    alignItems: "center",
    shadowColor: "#4e211e",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 8,
  },
  saveLabel: {
    fontFamily: "Lexend_900Black",
    fontSize: 18,
    letterSpacing: 3,
    color: "#ffffff",
    textTransform: "uppercase",
  },
});
