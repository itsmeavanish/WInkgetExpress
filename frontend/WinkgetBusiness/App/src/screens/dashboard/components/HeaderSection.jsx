import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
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
  const [headerImgError, setHeaderImgError] = useState(false);
  const HEADER_ICON_URL =
    "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/my-business.png";
  return (
    <LinearGradient
      colors={["#0056B3", "#66B2FF"]} // darker blue to lighter blue
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.headerGradient}
    >
      <View style={styles.headerContent}>
        {/* Top Row with Brand and Icons */}
        <View style={styles.topRow}>
          <View style={styles.brandContainer}>
            <View style={styles.logoContainer}>
              {!headerImgError ? (
                <Image
                  source={{ uri: HEADER_ICON_URL }}
                  style={styles.headerIcon}
                  onError={() => setHeaderImgError(true)}
                />
              ) : (
                <Ionicons name="business" size={40} color="#FFFFFF" />
              )}
            </View>
            <Text style={styles.brandTitle}>Winkget</Text>
          </View>

          <View style={styles.rightIcons}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={onFilterPress}
              activeOpacity={0.7}
            >
              <Ionicons name="filter" size={20} color="#007BFF" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={onNotificationPress}
              activeOpacity={0.7}
            >
              <Ionicons
                name="notifications-outline"
                size={20}
                color="#007BFF"
              />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.subtitle}>Search across 10 Lakh+ Business</Text>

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
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 16,
  },
  brandContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logoContainer: {
    width: 50,
    height: 50,
    borderRadius: 50,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    backgroundColor: "#FFFFFF", // color: "#",
    // shadowColor: "#000",
    // shadowOffset: { width: 0, height: 4 },
    // shadowOpacity: 0.1,
    // shadowRadius: 8,
    // elevation: 6,
  },
  headerIcon: {
    width: 34,
    height: 34,
    resizeMode: "contain",
    // tintColor: '#FFFFFF',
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
    fontSize: 30,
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
  subtitle: {
    fontSize: 14,
    color: "#FFFFFF",
    opacity: 0.9,
    marginTop: 18, // add some spacing between subtitle and search area
    marginBottom: 18,
    fontSize: 20,
    color: "#FFFFFF", // light gray for subtitle
    textAlign: "center",
    fontFamily: "Inter",
    fontWeight: "500", // slightly lighter than title
    textShadowColor: "rgba(0, 0, 0, 0.2)", // subtle shadow
    textShadowOffset: { width: 2, height: 3 },
    textShadowRadius: 4,
    letterSpacing: 0.5, // improves readability
  },
});

export default HeaderSection;
