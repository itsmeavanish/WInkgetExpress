import React from "react";
import { Tabs } from "expo-router";
import { View, StyleSheet } from "react-native";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { HapticTab } from "@/components/haptic-tab";

// Lucide Icons
import { Home, Wallet, HelpCircle, User } from "lucide-react-native";

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const themeColors = Colors[colorScheme ?? "light"];

  return (
    <Tabs
      screenOptions={{
        headerShown: false, // ✅ Disable all headers globally
        tabBarShowLabel: true,
        tabBarActiveTintColor: themeColors.tint,
        tabBarInactiveTintColor: themeColors.tabIconDefault,
        tabBarButton: HapticTab,
        tabBarStyle: [
          styles.tabBarBase,
          {
            backgroundColor: themeColors.background,
            borderTopColor: "transparent",
            shadowColor: themeColors.tint,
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
    bottom: 16,
    left: 16,
    right: 16,
    elevation: 10,
    borderRadius: 20,
    height: 70,
    paddingBottom: 6,
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
  },
  iconContainer: {
    justifyContent: "center",
    alignItems: "center",
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  activeTab: {
    backgroundColor: "#7F56D9", // your primary tint color (purple gradient tone)
    shadowColor: "#7F56D9",
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
});
