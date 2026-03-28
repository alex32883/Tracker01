import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, radii } from "@/constants/theme";
import { loadSessions, type WorkoutSession } from "@/lib/storage";

function formatSavedAt(iso: string) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

export default function HistoryScreen() {
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await loadSessions();
      setSessions(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  const listEmpty = sessions.length === 0 && !loading;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>History</Text>
        <Text style={styles.headerSub}>All logged exercises</Text>
      </View>
      {loading && sessions.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          style={styles.listFlex}
          data={sessions}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={loading && sessions.length > 0}
              onRefresh={refresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          contentContainerStyle={[
            styles.listContent,
            listEmpty && styles.listContentEmpty,
          ]}
          ListEmptyComponent={
            <Text style={styles.empty}>
              No sessions yet. Log a workout from the Workout tab.
            </Text>
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.cardDate}>{formatSavedAt(item.savedAt)}</Text>
              {item.entries.map((e) => (
                <View key={`${item.id}-${e.exerciseLabel}`} style={styles.row}>
                  <Text style={styles.exercise}>{e.exerciseName}</Text>
                  <Text style={styles.sets}>
                    {e.sets} {e.sets === 1 ? "set" : "sets"}
                  </Text>
                </View>
              ))}
            </View>
          )}
          keyboardShouldPersistTaps="handled"
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 20,
  },
  headerTitle: {
    fontFamily: "Lexend_900Black",
    fontSize: 28,
    color: colors.onSurface,
    letterSpacing: -0.5,
  },
  headerSub: {
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 14,
    color: colors.onSurfaceVariant,
    marginTop: 6,
  },
  listFlex: { flex: 1 },
  listContent: {
    paddingHorizontal: 24,
    paddingBottom: 120,
  },
  listContentEmpty: {
    flexGrow: 1,
    justifyContent: "center",
    paddingTop: 24,
  },
  separator: { height: 16 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  empty: {
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 15,
    color: colors.onSurfaceVariant,
    textAlign: "center",
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radii.xxl,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(224,156,150,0.35)",
  },
  cardDate: {
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 13,
    color: colors.primary,
    marginBottom: 14,
    letterSpacing: 0.3,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(224,156,150,0.45)",
  },
  exercise: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 16,
    color: colors.onSurface,
    flex: 1,
  },
  sets: {
    fontFamily: "Lexend_700Bold",
    fontSize: 15,
    color: colors.onSurfaceVariant,
  },
});
