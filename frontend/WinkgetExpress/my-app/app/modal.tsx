import React from "react";
import { StyleSheet, View, TouchableOpacity } from "react-native";
import { Link } from "expo-router";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";

export default function CaptainModal() {
  return (
    <ThemedView style={styles.container}>
      <View style={styles.card}>
        <ThemedText type="title" style={styles.title}>
          Captain Portal 🚀
        </ThemedText>
        <ThemedText style={styles.message}>
          Welcome to your control center. From here you can quickly access any part of your dashboard.
        </ThemedText>

        <Link href="/(tabs)/home" asChild>
          <TouchableOpacity style={styles.button}>
            <ThemedText type="link" style={styles.buttonText}>
              Go to Home
            </ThemedText>
          </TouchableOpacity>
        </Link>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.4)", // subtle dim background
  },
  card: {
    backgroundColor: "#fff",
    width: "85%",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 6,
  },
  title: {
    marginBottom: 10,
  },
  message: {
    textAlign: "center",
    color: "#555",
    marginBottom: 20,
    fontSize: 15,
  },
  button: {
    backgroundColor: "#7F56D9",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10,
  },
  buttonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16,
  },
});
