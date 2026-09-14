import React, { useEffect } from "react";
import { Stack, useRouter } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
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
import { installKeepAwakeRejectionGuard } from "@/utils/devKeepAwakeRejectionGuard";
import { installCrashRecorder } from "@/lib/crashRecorder";

// Must run before anything can throw — captures fatal errors for the next launch.
installCrashRecorder();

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

  useEffect(() => {
    if (!loading) {
      if (token) {
        setCaptainApiToken(token);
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
  }, [loading, isAuthenticated]);

  if (loading) return <LoadingScreen />;

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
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
  // Dev-only: silence Expo's internal "Unable to activate keep awake" dev
  // rejection while forwarding all other unhandled rejections untouched.
  // Installed once for the app session and reverted on unmount (no leak).
  useEffect(() => {
    const uninstall = installKeepAwakeRejectionGuard();
    return uninstall;
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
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
        </SafeAreaView>
      </SafeAreaProvider>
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

