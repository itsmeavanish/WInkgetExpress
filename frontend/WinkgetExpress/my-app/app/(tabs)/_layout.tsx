import React, { useEffect } from "react";
import { Tabs } from "expo-router";
import { View, StyleSheet, Animated, Platform, TouchableOpacity, Text } from "react-native";
import { Colors } from "@/constants/colors";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useNavbar } from "@/context/NavbarContext";
import { setCaptainApiToken } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import * as Haptics from "expo-haptics";

// Lucide Icons
import {
  Home,
  TrendingUp,
  Briefcase,
  User,
  Clipboard,
  Wallet,
  BarChart2,
} from "lucide-react-native";
import Svg, { Circle as SvgCircle, Line } from "react-native-svg";

const SteeringWheelIcon = ({ color = "#fff", size = 24 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <SvgCircle cx="12" cy="12" r="10" />
    <SvgCircle cx="12" cy="12" r="3" />
    <Line x1="12" y1="2" x2="12" y2="9" stroke={color} />
    <Line x1="4.05" y1="17.05" x2="9.88" y2="13.7" stroke={color} />
    <Line x1="19.95" y1="17.05" x2="14.12" y2="13.7" stroke={color} />
  </Svg>
);

export default function TabLayout() {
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
      toValue: isVisible ? 0 : 120,
      useNativeDriver: true,
      tension: 50,
      friction: 7,
    }).start();
  }, [isVisible]);

  function CustomTabBar({ state, descriptors, navigation }: any) {
    const activeRouteName = state.routes[state.index].name;

    const handlePress = (routeName: string) => {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (e) {}
      navigation.navigate(routeName);
    };

    return (
      <Animated.View style={[styles.tabBarContainer, { transform: [{ translateY }] }]}>
        {/* Slot 1: Dashboard */}
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => handlePress('home')}
          activeOpacity={0.7}
        >
          <Home 
            color={activeRouteName === 'home' ? Colors.primary : Colors.mutedText} 
            size={22} 
            strokeWidth={activeRouteName === 'home' ? 2.5 : 2}
          />
          <Text style={[
            styles.tabLabel, 
            activeRouteName === 'home' ? styles.tabLabelActive : styles.tabLabelInactive
          ]}>Dashboard</Text>
        </TouchableOpacity>

        {/* Slot 2: Earnings */}
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => handlePress('earnings')}
          activeOpacity={0.7}
        >
          <TrendingUp 
            color={activeRouteName === 'earnings' ? Colors.successGreen : Colors.mutedText} 
            size={22} 
            strokeWidth={activeRouteName === 'earnings' ? 2.5 : 2}
          />
          <Text style={[
            styles.tabLabel, 
            activeRouteName === 'earnings' ? [styles.tabLabelActive, { color: Colors.successGreen }] : styles.tabLabelInactive
          ]}>Earnings</Text>
        </TouchableOpacity>

        {/* Slot 3: Profile */}
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => handlePress('profile')}
          activeOpacity={0.7}
        >
          <User 
            color={activeRouteName === 'profile' ? Colors.primary : Colors.mutedText} 
            size={22} 
            strokeWidth={activeRouteName === 'profile' ? 2.5 : 2}
          />
          <Text style={[
            styles.tabLabel, 
            activeRouteName === 'profile' ? styles.tabLabelActive : styles.tabLabelInactive
          ]}>Profile</Text>
        </TouchableOpacity>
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
      <Tabs.Screen name="help" options={{ href: null }} />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBarContainer: {
    position: "absolute",
    bottom: Platform.OS === "ios" ? 28 : 16,
    left: 16,
    right: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    height: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    borderWidth: 1,
    borderColor: "#EAEAEA",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
    paddingHorizontal: 8,
    zIndex: 9999,
  },
  tabItem: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    height: "100%",
  },
  tabLabel: {
    fontSize: 10,
    marginTop: 4,
  },
  tabLabelActive: {
    fontWeight: "700",
    color: Colors.primary,
  },
  tabLabelInactive: {
    fontWeight: "500",
    color: Colors.mutedText,
  },
  steeringWheelContainer: {
    width: 68,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  steeringWheelButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#27AE60",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#27AE60",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
    top: -12,
  },
});
