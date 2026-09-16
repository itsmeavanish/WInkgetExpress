import React, { useState, useRef, useEffect } from "react";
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
  ActivityIndicator,
  Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuth } from "../context/AuthContext";
import { Colors, Spacing, Radius, Typography } from "../constants/colors";
import { Ionicons } from "@expo/vector-icons";

export default function SignupScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const insets = useSafeAreaInsets();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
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

  const validate = () => {
    if (!name.trim() || !email.trim() || !phone.trim() || !password || !confirmPassword) {
      Alert.alert("Missing Fields", "Please fill all the required fields.");
      return false;
    }
    if (!/\S+@\S+\.\S+/.test(email.trim())) {
      Alert.alert("Invalid Email", "Please enter a valid email address.");
      return false;
    }
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      Alert.alert("Invalid Phone", "Please enter a valid phone number (10 to 15 digits).");
      return false;
    }
    if (password !== confirmPassword) {
      Alert.alert("Password Mismatch", "Passwords do not match.");
      return false;
    }
    if (password.length < 6) {
      Alert.alert("Weak Password", "Password must be at least 6 characters long.");
      return false;
    }
    if (!acceptedTerms) {
      Alert.alert("Terms & Conditions", "You must accept the Terms & Conditions to proceed.");
      return false;
    }
    return true;
  };

  const onSubmit = async () => {
    if (!validate()) return;
    setLoading(true);
    const cleanPhone = phone.replace(/\D/g, "");
    try {
      await register(name.trim(), email.trim().toLowerCase(), password, cleanPhone);
      router.replace("/(tabs)/explore");
    } catch (e: any) {
      Alert.alert("Signup Failed", e?.response?.data?.message || e?.message || "Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const renderInput = (
    key: string,
    icon: string,
    placeholder: string,
    value: string,
    onChangeText: (text: string) => void,
    options: {
      label: string;
      secure?: boolean;
      showToggle?: boolean;
      showPassword?: boolean;
      onToggle?: () => void;
      keyboardType?: any;
      autoCapitalize?: any;
    }
  ) => (
    <View
      onLayout={(e) => {
        inputPositions.current[key] = e.nativeEvent.layout.y;
      }}
    >
      <Text style={styles.inputLabel}>{options.label}</Text>
      <View style={styles.inputContainer}>
        <Ionicons
          name={icon as any}
          size={18}
          color={Colors.placeholder}
          style={styles.inputIcon}
        />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => liftInput(key)}
          secureTextEntry={options.secure && !options.showPassword}
          keyboardType={options.keyboardType || "default"}
          autoCapitalize={options.autoCapitalize || "sentences"}
          placeholderTextColor={Colors.placeholder}
          selectionColor={Colors.accentLight}
          cursorColor={Colors.primary}
          underlineColorAndroid="transparent"
        />
        {options.showToggle && (
          <TouchableOpacity
            style={styles.eyeButton}
            onPress={options.onToggle}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons
              name={options.showPassword ? "eye-off-outline" : "eye-outline"}
              size={18}
              color={Colors.mutedText}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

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
                ? (Platform.OS === "android" ? 380 : keyboardHeight + 80)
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
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Sign up to start booking rides and parcels</Text>

            <View style={styles.divider} />

            {renderInput("name", "person-outline", "John Doe", name, setName, {
              label: "Full Name",
            })}

            {renderInput("email", "mail-outline", "you@example.com", email, setEmail, {
              label: "Email",
              keyboardType: "email-address",
              autoCapitalize: "none",
            })}

            {renderInput("phone", "call-outline", "9876543210", phone, setPhone, {
              label: "Phone Number",
              keyboardType: "phone-pad",
            })}

            {renderInput("password", "lock-closed-outline", "Min. 6 characters", password, setPassword, {
              label: "Password",
              secure: true,
              showToggle: true,
              showPassword,
              onToggle: () => setShowPassword(!showPassword),
            })}

            {renderInput("confirmPassword", "lock-closed-outline", "Re-enter password", confirmPassword, setConfirmPassword, {
              label: "Confirm Password",
              secure: true,
              showToggle: true,
              showPassword: showConfirmPassword,
              onToggle: () => setShowConfirmPassword(!showConfirmPassword),
            })}

            {/* Terms and Conditions */}
            <TouchableOpacity
              style={styles.termsContainer}
              onPress={() => setAcceptedTerms(!acceptedTerms)}
              activeOpacity={0.7}
            >
              <View style={[styles.checkbox, acceptedTerms && styles.checkboxActive]}>
                {acceptedTerms && <Ionicons name="checkmark" size={13} color="#fff" />}
              </View>
              <Text style={styles.termsText}>
                I agree to the{" "}
                <Text style={styles.termsLink}>Terms & Conditions</Text>
              </Text>
            </TouchableOpacity>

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
                  <Text style={styles.btnTxt}>Create Account</Text>
                  <Ionicons name="arrow-forward-outline" size={18} color="#fff" style={{ marginLeft: 8 }} />
                </View>
              )}
            </TouchableOpacity>

            {/* Navigation Switch */}
            <View style={styles.switchRow}>
              <Text style={styles.switchTxt}>Already have an account? </Text>
              <TouchableOpacity onPress={() => router.push('/login')}>
                <Text style={styles.link}>Login</Text>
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
  termsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.xs,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: Radius.xs,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
    backgroundColor: Colors.card,
  },
  checkboxActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  termsText: {
    ...(Typography as any).caption,
    color: Colors.mutedText,
  },
  termsLink: {
    color: Colors.primary,
    fontWeight: '600',
  },
  btn: {
    backgroundColor: Colors.primary,
    height: 52,
    borderRadius: Radius.sm,
    alignItems: "center",
    justifyContent: "center",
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
