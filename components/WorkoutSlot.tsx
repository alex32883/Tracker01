import { MaterialIcons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radii } from "@/constants/theme";

type Props = {
  exerciseLabel: string;
  options: string[];
  exercise: string;
  onExerciseChange: (name: string) => void;
  count: number;
  onAddSet: () => void;
  showDivider?: boolean;
};

export function WorkoutSlot({
  exerciseLabel,
  options,
  exercise,
  onExerciseChange,
  count,
  onAddSet,
  showDivider,
}: Props) {
  const hasSets = count > 0;

  return (
    <View style={[styles.wrap, showDivider && styles.divider]}>
      <Text style={styles.exerciseLabel}>{exerciseLabel}</Text>
      <View style={styles.pickerWrap}>
        <Picker
          selectedValue={exercise}
          onValueChange={onExerciseChange}
          style={styles.picker}
          itemStyle={styles.pickerItem}
        >
          {options.map((o) => (
            <Picker.Item key={o} label={o} value={o} color={colors.onSurface} />
          ))}
        </Picker>
        <View style={styles.pickerChevron} pointerEvents="none">
          <MaterialIcons name="expand-more" size={28} color={colors.primary} />
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.repsCard}>
          <Text style={styles.repsLabel}>Reps completed</Text>
          <View style={styles.repsRow}>
            <Text style={styles.repsValue}>{String(count).padStart(2, "0")}</Text>
            <Text style={styles.repsUnit}>REPS</Text>
          </View>
        </View>
        <Pressable
          onPress={onAddSet}
          style={({ pressed }) => [
            styles.addBtn,
            hasSets ? styles.addBtnActive : styles.addBtnIdle,
            pressed && { transform: [{ scale: 0.92 }] },
          ]}
        >
          <MaterialIcons
            name="add"
            size={36}
            color={hasSets ? colors.onPrimaryContainer : colors.onSurfaceVariant}
            style={{ fontWeight: "700" }}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 0 },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(224,156,150,0.35)",
    paddingTop: 24,
    marginTop: 8,
  },
  exerciseLabel: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 10,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
    marginBottom: 12,
    paddingHorizontal: 8,
  },
  pickerWrap: {
    position: "relative",
    marginBottom: 16,
  },
  picker: {
    backgroundColor: colors.surfaceContainerLowest,
    borderRadius: radii.xl,
    color: colors.onSurface,
  },
  pickerItem: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 17,
  },
  pickerChevron: {
    position: "absolute",
    right: 12,
    top: "50%",
    marginTop: -14,
  },
  row: {
    flexDirection: "row",
    gap: 12,
    alignItems: "stretch",
  },
  repsCard: {
    flex: 3,
    backgroundColor: colors.surfaceContainer,
    borderRadius: radii.xl,
    paddingVertical: 16,
    paddingHorizontal: 20,
    justifyContent: "center",
  },
  repsLabel: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 9,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
    marginBottom: 6,
  },
  repsRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  repsValue: {
    fontFamily: "Lexend_900Black",
    fontSize: 40,
    color: colors.primary,
    lineHeight: 44,
  },
  repsUnit: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 10,
    color: colors.onSurfaceVariant,
  },
  addBtn: {
    flex: 2,
    borderRadius: radii.xl,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 88,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  addBtnActive: {
    backgroundColor: colors.primaryContainer,
  },
  addBtnIdle: {
    backgroundColor: colors.surfaceContainerHighest,
  },
});
