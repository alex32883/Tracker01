import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "@/constants/theme";

export default function InsightsScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.center}>
        <Text style={styles.title}>Insights</Text>
        <Text style={styles.body}>Coming soon.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  title: {
    fontFamily: "Lexend_900Black",
    fontSize: 24,
    color: colors.onSurface,
    marginBottom: 8,
  },
  body: {
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 16,
    color: colors.onSurfaceVariant,
  },
});
