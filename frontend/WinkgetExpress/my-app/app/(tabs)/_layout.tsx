import React, { useEffect } from "react";
import { Tabs } from "expo-router";
import { View, StyleSheet, Animated } from "react-native";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { HapticTab } from "@/components/haptic-tab";
import { useNavbar } from "@/context/NavbarContext";

// Lucide Icons
import { Home, Wallet, HelpCircle, User } from "lucide-react-native";
import { setCaptainApiToken } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const themeColors = Colors[colorScheme ?? "light"];
  const { isVisible } = useNavbar();
  const translateY = React.useRef(new Animated.Value(0)).current;

  const { token, loading } = useAuth();

  useEffect(() => {
    if (!loading) {
      if (token) {
        console.log('[AUTH] Token restored and applied ✅');
        setCaptainApiToken(token);
      } else {
        console.log('[AUTH] No token found ❌');
      }
    }
  }, [token, loading]);
  // Update animation when visibility changes
  useEffect(() => {
    Animated.spring(translateY, {
      toValue: isVisible ? 0 : 100,
      useNativeDriver: true,
      tension: 50,
      friction: 7,
    }).start();
  }, [isVisible]);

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
          marginTop: 6,
          marginBottom: 0,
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
    bottom: 0,
    left: 0,
    right: 0,
    elevation: 10,
    borderRadius: 0,
    height: 70,
    paddingBottom: 8,
    paddingTop: 8,
    paddingHorizontal: 12,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 },
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  iconContainer: {
    justifyContent: "center",
    alignItems: "center",
    width: 40,
    height: 40,
    borderRadius: 20,
    marginBottom: 2,
  },
  activeTab: {
    backgroundColor: "#007AFF",
    shadowColor: "#007AFF",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
});
