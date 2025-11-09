import React, { useEffect, useRef } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { NavbarProvider } from "../context/NavbarContext";
import { StatusBar } from "expo-status-bar";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { DarkTheme, DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { Colors } from "@/constants/colors";
import { setCaptainApiToken } from "@/lib/api";

function LoadingScreen() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={Colors.primary} />
    </View>
  );
}

function CaptainNavigationHandler() {
  const { isAuthenticated, loading,token } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const hasNavigated = useRef(false);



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
  useEffect(() => {
    if (loading) return;

    // Initial load
    if (segments.length === 0) {
      if (!isAuthenticated) {
        router.replace("/(auth)");
      } else {
        router.replace("/(tabs)/home");
      }
      return;
    }

    const inAuth = segments[0] === "/" && segments[1] === "(auth)";
    const inTabs = segments[0] === "/" && segments[1] === "(tabs)";

    if (hasNavigated.current) return;

    if (!isAuthenticated) {
      if (!inAuth) {
        hasNavigated.current = true;
        router.replace("/(auth)");
      }
    } else {
      if (!inTabs && !inAuth) {
        hasNavigated.current = true;
        router.replace("/(tabs)/home");
      }
    }
  }, [loading, isAuthenticated, segments, router]);

  useEffect(() => {
    hasNavigated.current = false;
  }, [isAuthenticated]);

  if (loading) return <LoadingScreen />;

  // Stack-based navigation
  return (
    <Stack 
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="/(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="/(auth)" options={{ headerShown: false }} />
      <Stack.Screen
        name="modal"
        options={{ presentation: "modal", title: "Modal" }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <NavbarProvider>
          <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
            <CaptainNavigationHandler />
            <StatusBar style="auto" />
          </ThemeProvider>
        </NavbarProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.background,
  },
});
