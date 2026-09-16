import React, { useRef, useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  ActivityIndicator,
  Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuth } from "../context/AuthContext";
import { Colors, Spacing, Radius, Typography } from "../constants/colors";
import { Ionicons } from "@expo/vector-icons";

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const scrollViewRef = useRef<ScrollView>(null);
  const cardY = useRef(0);
  const inputPositions = useRef<{ [key: string]: number }>({});
  const activeInputKey = useRef<string | null>(null);

  const liftInput = (key: string) => {
    activeInputKey.current = key;
    const inputY = inputPositions.current[key];
    if (typeof inputY === "number") {
      const targetY = Math.max(0, cardY.current + inputY - 30);
      scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
      setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
      }, Platform.OS === "android" ? 250 : 100);
    }
  };

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      (e) => {
        setKeyboardVisible(true);
        setKeyboardHeight(e.endCoordinates?.height || 280);
        if (activeInputKey.current) {
          const inputY = inputPositions.current[activeInputKey.current];
          if (typeof inputY === "number") {
            const targetY = Math.max(0, cardY.current + inputY - 30);
            scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
          }
        }
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => {
        setKeyboardVisible(false);
        setKeyboardHeight(0);
        activeInputKey.current = null;
      }
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const onSubmit = async () => {
    if (!email || !password) {
      return Alert.alert("Missing Fields", "Please enter both email and password.");
    }

    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace("/(tabs)/explore");
    } catch (e: any) {
      Alert.alert("Login Failed", e?.message || "Please check your credentials and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.safeArea, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.container}
        keyboardVerticalOffset={Platform.OS === "ios" ? insets.top : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={[
            styles.scrollContent,
            {
              justifyContent: keyboardVisible ? undefined : "center",
              paddingBottom: keyboardVisible
                ? (Platform.OS === "android" ? 340 : keyboardHeight + 80)
                : Spacing.xxl * 2,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={styles.card}
            onLayout={(e) => {
              cardY.current = e.nativeEvent.layout.y;
            }}
          >
            <View style={styles.bannerWrap}>
              <Image
                source={require('../assets/images/winkget_express_banner.jpg')}
                style={styles.banner}
                resizeMode="cover"
              />
            </View>

            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>Sign in to access your logistics dashboard</Text>

            <View style={styles.divider} />

            {/* Email Input */}
            <View
              onLayout={(e) => {
                inputPositions.current["email"] = e.nativeEvent.layout.y;
              }}
            >
              <Text style={styles.inputLabel}>Email</Text>
              <View style={styles.inputContainer}>
                <Ionicons
                  name="mail-outline"
                  size={18}
                  color={Colors.placeholder}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => liftInput("email")}
                  placeholderTextColor={Colors.placeholder}
                  selectionColor={Colors.accentLight}
                  cursorColor={Colors.primary}
                  underlineColorAndroid="transparent"
                />
              </View>
            </View>

            {/* Password Input */}
            <View
              onLayout={(e) => {
                inputPositions.current["password"] = e.nativeEvent.layout.y;
              }}
            >
              <Text style={styles.inputLabel}>Password</Text>
              <View style={styles.inputContainer}>
                <Ionicons
                  name="lock-closed-outline"
                  size={18}
                  color={Colors.placeholder}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Enter your password"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => liftInput("password")}
                  placeholderTextColor={Colors.placeholder}
                  selectionColor={Colors.accentLight}
                  cursorColor={Colors.primary}
                  underlineColorAndroid="transparent"
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={18}
                    color={Colors.mutedText}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={[styles.btn, loading && styles.btnDisabled]}
              disabled={loading}
              onPress={onSubmit}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <View style={styles.btnContent}>
                  <Text style={styles.btnTxt}>Sign In</Text>
                  <Ionicons name="arrow-forward-outline" size={18} color="#fff" style={{ marginLeft: 8 }} />
                </View>
              )}
            </TouchableOpacity>

            {/* Navigation Switch */}
            <View style={styles.switchRow}>
              <Text style={styles.switchTxt}>Don't have an account? </Text>
              <TouchableOpacity onPress={() => router.push('/signup')}>
                <Text style={styles.link}>Sign Up</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xxl,
    paddingBottom: Spacing.xxl * 2,
    justifyContent: "center",
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    // Constrain + center the auth card on tablets / wide windows; full
    // width on phones exactly as before.
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    shadowColor: Colors.shadowDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 3,
  },
  bannerWrap: {
    width: '100%',
    marginBottom: Spacing.lg,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  banner: {
    width: '100%',
    height: 80,
  },
  title: {
    ...(Typography as any).h1,
    color: Colors.text,
    textAlign: "center",
    marginBottom: Spacing.xs,
  },
  subtitle: {
    ...(Typography as any).caption,
    color: Colors.mutedText,
    textAlign: "center",
    marginBottom: Spacing.lg,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginBottom: Spacing.xl,
  },
  inputLabel: {
    ...(Typography as any).label,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
    marginLeft: Spacing.xs,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.inputBg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    height: 52,
  },
  inputIcon: {
    marginRight: Spacing.md,
  },
  input: {
    flex: 1,
    ...(Typography as any).body,
    color: Colors.text,
    height: '100%',
  },
  eyeButton: {
    padding: Spacing.sm,
    marginRight: -Spacing.sm,
  },
  btn: {
    backgroundColor: Colors.primary,
    height: 52,
    borderRadius: Radius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginTop: Spacing.sm,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  btnDisabled: { opacity: 0.6 },
  btnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnTxt: {
    ...(Typography as any).button,
    color: "#fff",
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.xl,
  },
  switchTxt: {
    ...(Typography as any).caption,
    color: Colors.mutedText,
  },
  link: {
    ...(Typography as any).captionMedium,
    color: Colors.primary,
    fontWeight: '600',
  },
});
