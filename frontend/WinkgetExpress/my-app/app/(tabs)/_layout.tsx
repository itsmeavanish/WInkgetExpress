import React, { useState, useEffect } from "react";
import { Tabs } from "expo-router";
import { View, StyleSheet, Animated } from "react-native";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { HapticTab } from "@/components/haptic-tab";

// Lucide Icons
import { Home, Wallet, HelpCircle, User } from "lucide-react-native";

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const themeColors = Colors[colorScheme ?? "light"];
  const [isVisible, setIsVisible] = useState(true);
  const translateY = React.useRef(new Animated.Value(0)).current;

  // Listen to scroll events from context if available
  useEffect(() => {
    // This will be controlled by scroll position in each tab
  }, []);

  const updateVisibility = (visible: boolean) => {
    setIsVisible(visible);
    Animated.spring(translateY, {
      toValue: visible ? 0 : 100,
      useNativeDriver: true,
      tension: 50,
      friction: 7,
    }).start();
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: "#007AFF",
        tabBarInactiveTintColor: "#6B7280",
        tabBarButton: HapticTab,
        tabBarStyle: [
          styles.tabBarBase,
          {
            backgroundColor: "#FFFFFF",
            borderTopColor: "transparent",
            shadowColor: "#000",
            transform: [{ translateY: translateY }],
          },
        ],
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "600",
          marginBottom: 4,
        },
      }}
    >
      {/* 🏠 Home Tab */}
      <Tabs.Screen
        name="home"
        options={{
          headerShown: false, // ✅ Disable header for Home
          title: "Home",
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconContainer, focused && styles.activeTab]}>
              <Home color={focused ? "#fff" : color} size={22} />
            </View>
          ),
        }}
      />

      {/* 💰 Earnings Tab */}
      <Tabs.Screen
        name="earnings"
        options={{
          headerShown: false, // ✅ Disable header for Earnings
          title: "Earnings",
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconContainer, focused && styles.activeTab]}>
              <Wallet color={focused ? "#fff" : color} size={22} />
            </View>
          ),
        }}
      />

      {/* 🆘 Help Tab */}
      <Tabs.Screen
        name="help"
        options={{
          headerShown: false, // ✅ Disable header for Help
          title: "Help",
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconContainer, focused && styles.activeTab]}>
              <HelpCircle color={focused ? "#fff" : color} size={22} />
            </View>
          ),
        }}
      />

      {/* 👤 Profile Tab */}
      <Tabs.Screen
        name="profile"
        options={{
          headerShown: false, // ✅ Disable header for Profile
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconContainer, focused && styles.activeTab]}>
              <User color={focused ? "#fff" : color} size={22} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBarBase: {
    position: "absolute",
    bottom: 20,
    left: 20,
    right: 20,
    elevation: 10,
    borderRadius: 24,
    height: 72,
    paddingBottom: 8,
    paddingTop: 8,
    paddingHorizontal: 8,
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  iconContainer: {
    justifyContent: "center",
    alignItems: "center",
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  activeTab: {
    backgroundColor: "#007AFF",
    shadowColor: "#007AFF",
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
});
