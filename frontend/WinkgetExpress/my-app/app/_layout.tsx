import React, { useEffect, useRef } from "react";
import { Stack, useRouter } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { NavbarProvider } from "@/context/NavbarContext";
import { StatusBar } from "expo-status-bar";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { DefaultTheme, ThemeProvider as NavigationThemeProvider } from "@react-navigation/native";
import { Colors } from "@/constants/colors";
import { setCaptainApiToken } from "@/lib/api";
import { ThemeProvider as AppThemeProvider, useAppTheme } from "@/context/ThemeContext";
import { InAppNotificationProvider } from "@/components/InAppNotification";
import ErrorBoundary from "@/components/ErrorBoundary";
import { NetworkProvider } from "@/components/NetworkProvider";

function LoadingScreen() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={Colors.primary} />
    </View>
  );
}

function CaptainNavigationHandler() {
  const { isAuthenticated, loading, token } = useAuth();
  const { isDark } = useAppTheme();
  const router = useRouter();
  const hasNavigated = useRef(false);
  const lastAuthState = useRef<boolean | null>(null);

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

  useEffect(() => {
    if (loading) return;
    if (isAuthenticated) {
      router.replace("/(tabs)/home");
    } else {
      router.replace("/(auth)");
    }
  }, [loading, isAuthenticated, router]);

  if (loading) return <LoadingScreen />;

  // Stack-based navigation
  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen
          name="modal"
          options={{ presentation: "modal", title: "Modal" }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary>
        <NetworkProvider>
          <InAppNotificationProvider>
            <AppThemeProvider>
              <AuthProvider>
                <NavbarProvider>
                  <NavigationThemeProvider value={DefaultTheme}>
                    <CaptainNavigationHandler />
                  </NavigationThemeProvider>
                </NavbarProvider>
              </AuthProvider>
            </AppThemeProvider>
          </InAppNotificationProvider>
        </NetworkProvider>
      </ErrorBoundary>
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

