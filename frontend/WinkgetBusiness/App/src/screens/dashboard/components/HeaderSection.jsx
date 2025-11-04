import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import SearchBar from "./SearchBar";
import { useAuth } from "../../../context/AuthContext";
import { useCity } from "../../../context/CityContext";
import CitySelectionModal from "./CitySelectionModal";

const HeaderSection = ({
  searchValue,
  onSearchChange,
  onSearchPress,
  onFilterPress,
  onNotificationPress,
}) => {
  const { user } = useAuth();
  const { selectedCity } = useCity();
  const [modalVisible, setModalVisible] = useState(false);

  const addressText =
    selectedCity === "All"
      ? "All Cities"
      : selectedCity ||
        (user?.address && String(user.address).trim().length > 0
          ? String(user.address)
          : "Select your location");

  return (
    // Use a neutral (white) background instead of the blue gradient
    <View style={[styles.headerGradient, styles.headerPlain]}>
      <View style={styles.headerContent}>
        {/* Top Row: Brand (left), Location selector (center), Icons (right) */}
        <View style={styles.topRowNew}>
          <Text style={styles.brandTitleSmall}>Winkget</Text>

          <TouchableOpacity
            style={styles.locationBox}
            activeOpacity={0.85}
            onPress={() => setModalVisible(true)}
          >
            <Ionicons name="location-outline" size={18} color="#0056B3" />
            <Text style={styles.locationText} numberOfLines={1}>
              {addressText}
            </Text>
            <Ionicons name="chevron-down" size={16} color="#0056B3" />
          </TouchableOpacity>
        </View>

        <SearchBar
          value={searchValue}
          onChangeText={onSearchChange}
          onSearchPress={onSearchPress}
        />
      </View>

      <CitySelectionModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  headerGradient: {
    paddingTop: 40,
    paddingBottom: 18,
    paddingHorizontal: 20,
  },
  headerPlain: {
    backgroundColor: "#FFFFFF",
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
    color: "#0056B3",
    letterSpacing: 0.8,
  },
  locationBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EAF3FF",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    minWidth: 200,
    justifyContent: "space-between",
    gap: 8,
  },
  locationText: {
    color: "#0056B3",
    // fontWeight: "400",
    flex: 1,
    textAlign: "center",
    marginHorizontal: 4,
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
