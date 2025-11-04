import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useCity } from "../../../context/CityContext";

const { height } = Dimensions.get("window");

const CitySelectionModal = ({ visible, onClose }) => {
  const { selectedCity, selectCity, cities } = useCity();

  const handleCitySelect = (city) => {
    selectCity(city);
    onClose();
  };

  // Debug: Log cities to check if they're available
  React.useEffect(() => {
    if (visible) {
      console.log("CitySelectionModal - Cities:", cities);
      console.log("CitySelectionModal - Cities length:", cities?.length);
    }
  }, [visible, cities]);

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <LinearGradient colors={["#0056B3", "#007BFF"]} style={styles.header}>
            <View style={styles.headerContent}>
              <Text style={styles.headerTitle}>Select Your City</Text>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeButton}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={28} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </LinearGradient>

          {/* City List */}
          <ScrollView
            style={styles.cityList}
            contentContainerStyle={styles.cityListContent}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled={true}
          >
            {cities && cities.length > 0 ? (
              cities.map((city, index) => {
                const isSelected = selectedCity === city;
                const isAllOption = city === "All";
                return (
                  <TouchableOpacity
                    key={city || index}
                    style={[
                      styles.cityItem,
                      isSelected && styles.cityItemSelected,
                      isAllOption && styles.allOptionItem,
                    ]}
                    onPress={() => handleCitySelect(city)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.cityItemContent}>
                      <View style={styles.cityIconContainer}>
                        <Ionicons
                          name={isAllOption ? "globe" : "location"}
                          size={24}
                          color={isSelected ? "#007BFF" : "#6B7280"}
                        />
                      </View>
                      <Text
                        style={[
                          styles.cityName,
                          isSelected && styles.cityNameSelected,
                          isAllOption && styles.allOptionText,
                        ]}
                      >
                        {city}
                      </Text>
                      {isSelected && (
                        <View style={styles.checkContainer}>
                          <Ionicons
                            name="checkmark-circle"
                            size={24}
                            color="#007BFF"
                          />
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })
            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>No cities available</Text>
              </View>
            )}
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              {selectedCity === "All"
                ? "Showing vendors from all cities"
                : "Showing vendors from selected city"}
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    height: height * 0.85,
    overflow: "hidden",
  },
  header: {
    paddingTop: 20,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexShrink: 0,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: 0.5,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  cityList: {
    flex: 1,
    flexGrow: 1,
  },
  cityListContent: {
    padding: 20,
    paddingBottom: 20,
    flexGrow: 1,
  },
  emptyState: {
    padding: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyStateText: {
    fontSize: 16,
    color: "#6B7280",
    fontWeight: "500",
  },
  cityItem: {
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    overflow: "hidden",
  },
  cityItemSelected: {
    backgroundColor: "#EAF3FF",
    borderColor: "#007BFF",
  },
  cityItemContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  cityIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  cityName: {
    flex: 1,
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
  },
  cityNameSelected: {
    color: "#007BFF",
    fontWeight: "700",
  },
  checkContainer: {
    marginLeft: 12,
  },
  footer: {
    padding: 20,
    backgroundColor: "#F8FAFC",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    flexShrink: 0,
  },
  footerText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    fontWeight: "500",
  },
  allOptionItem: {
    borderWidth: 2.5,
  },
  allOptionText: {
    fontWeight: "700",
  },
});

export default CitySelectionModal;
