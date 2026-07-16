import React, { useEffect } from "react";
import { Tabs } from "expo-router";
import { View, StyleSheet, Animated, Platform, TouchableOpacity, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors } from "@/constants/colors";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useNavbar } from "@/context/NavbarContext";
import { setCaptainApiToken } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useAppTheme } from "@/context/ThemeContext";
import { useThemeStyles } from "@/hooks/use-theme-styles";
import * as Haptics from "expo-haptics";

// Lucide Icons
import {
  Home,
  Wallet,
  ListChecks,
  LifeBuoy,
  User,
} from "lucide-react-native";

export default function TabLayout() {
  const { isVisible } = useNavbar();
  const translateY = React.useRef(new Animated.Value(0)).current;
  const { token, loading } = useAuth();
  const { theme } = useAppTheme();
  const isDark = theme === "dark";
  const insets = useSafeAreaInsets();
  const styles = useThemeStyles(getStyles);

  useEffect(() => {
    if (!loading) {
      if (token) {
        // // console.log('[AUTH] Token restored and applied ✅');
        setCaptainApiToken(token);
      } else {
        // // console.log('[AUTH] No token found ❌');
      }
    }
  }, [token, loading]);

  // Update animation when visibility changes
  useEffect(() => {
    if (isVisible) {
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 50,
        friction: 7,
      }).start();
    } else {
      Animated.timing(translateY, {
        toValue: 200,
        duration: 250,
        useNativeDriver: true,
      }).start();
    }
  }, [isVisible]);

  function CustomTabBar({ state, descriptors, navigation }: any) {
    const activeRouteName = state.routes[state.index].name;

    const handlePress = (routeName: string) => {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (e) {}
      navigation.navigate(routeName);
    };

    const tabs = [
      { name: "home", label: "Home", Icon: Home },
      { name: "earnings", label: "Earnings", Icon: Wallet },
      { name: "trips", label: "Trips", Icon: ListChecks },
      { name: "help", label: "Support", Icon: LifeBuoy },
      { name: "profile", label: "Profile", Icon: User },
    ];

    return (
      <Animated.View
        style={[styles.tabBarContainer, { bottom: 4, transform: [{ translateY }] }]}
        pointerEvents={isVisible ? 'auto' : 'none'}
      >
        {tabs.map((tab) => {
          const isActive = activeRouteName === tab.name;
          const { Icon, label, name } = tab;

          return (
            <TouchableOpacity
              key={name}
              style={styles.tabItem}
              onPress={() => handlePress(name)}
              activeOpacity={0.8}
            >
              <View style={isActive ? styles.activeCircle : styles.inactiveContainer}>
                <Icon
                  color={isActive ? "#FFFFFF" : (isDark ? "#94A3B8" : "#64748B")}
                  size={isActive ? 20 : 22}
                  strokeWidth={isActive ? 2.5 : 2}
                />
                <Text style={isActive ? styles.activeLabel : styles.inactiveLabel}>
                  {label}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </Animated.View>
    );
  }

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="earnings" />
      <Tabs.Screen name="trips" />
      <Tabs.Screen name="help" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const getStyles = (theme: "light" | "dark") => {
  const isDark = theme === "dark";

  return StyleSheet.create({
    tabBarContainer: {
      position: "absolute",
      left: 12,
      right: 12,
      backgroundColor: isDark ? "#0D1321" : "#FFFFFF", // Premium dark or light theme color for tabs bar
      borderRadius: 40,
      height: 80,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
      borderWidth: 1,
      borderColor: isDark ? "#1E293B" : "#E2E8F0",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: isDark ? 0.3 : 0.08,
      shadowRadius: 16,
      elevation: 8,
      paddingHorizontal: 4,
      zIndex: 99,
    },
    tabItem: {
      alignItems: "center",
      justifyContent: "center",
      flex: 1,
      height: "100%",
    },
    activeCircle: {
      backgroundColor: "#2563EB",
      width: 68,
      height: 68,
      borderRadius: 34,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#2563EB",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 5,
    },
    inactiveContainer: {
      justifyContent: "center",
      alignItems: "center",
    },
    activeLabel: {
      fontSize: 9,
      fontWeight: "700",
      color: "#FFFFFF",
      marginTop: 2,
    },
    inactiveLabel: {
      fontSize: 9,
      fontWeight: "500",
      color: isDark ? "#94A3B8" : "#64748B",
      marginTop: 4,
    },
  });
};

