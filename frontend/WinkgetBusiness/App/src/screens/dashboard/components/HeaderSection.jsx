import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import SearchBar from "./SearchBar";

const HeaderSection = ({
  searchValue,
  onSearchChange,
  onSearchPress,
  onFilterPress,
  onNotificationPress,
}) => {
  return (
    <LinearGradient
      colors={["#0056B3", "#66B2FF"]} // darker blue to lighter blue
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.headerGradient}
    >
      <View style={styles.headerContent}>
        {/* Top Row: Brand (left), Location selector (center), Icons (right) */}
        <View style={styles.topRowNew}>
          <Text style={styles.brandTitleSmall}>Winkget</Text>

          <TouchableOpacity style={styles.locationBox} activeOpacity={0.85}>
            <Ionicons name="location-outline" size={18} color="#065F46" />
            <Text style={styles.locationText}>Select your location</Text>
          </TouchableOpacity>
        </View>

        <SearchBar
          value={searchValue}
          onChangeText={onSearchChange}
          onSearchPress={onSearchPress}
        />
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  headerGradient: {
    paddingTop: 60,
    paddingBottom: 28,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    elevation: 8,
  },
  headerContent: {
    alignItems: "center",
  },
  topRowNew: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 12,
  },
  brandTitleSmall: {
    fontSize: 25,
    fontWeight: "800",
    color: "#fff",
    letterSpacing: 0.8,
  },
  locationBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    minWidth: 200,
    justifyContent: "space-between",
    gap: 8,
  },
  locationText: {
    color: "#065F46",
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.9)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  brandTitle: {
    fontSize: 25,
    fontWeight: "800",
    color: "#fff",
    fontFamily: "Inter",
    textShadowColor: "rgba(0, 0, 0, 0.25)", // subtle black shadow
    textShadowOffset: { width: 2, height: 3 }, // slight offset for depth
    textShadowRadius: 6, // softens the shadow
    letterSpacing: 1, // improves readability
  },
  rightIcons: {
    flexDirection: "row",
    gap: 12,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.9)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  subtitleNew: {
    fontSize: 16,
    color: "#FFFFFF",
    opacity: 0.95,
    marginTop: 10,
    marginBottom: 12,
    textAlign: "center",
    fontWeight: "500",
    letterSpacing: 0.4,
  },
});

export default HeaderSection;
