import { useState } from "react";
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
  ImageBackground,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuth } from "../context/AuthContext";
import { Colors } from "../constants/colors";
import { Ionicons } from "@expo/vector-icons";

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const onSubmit = async () => {
    if (!email || !password)
      return Alert.alert("Missing fields", "Please fill all fields");

    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace("/(tabs)/explore"); // navigate directly to explore page
    } catch (e: any) {
      Alert.alert("Login failed", e?.message || "Please try again");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground 
      source={require('../assets/images/homebg.png')} 
      style={styles.backgroundImage}
      resizeMode="cover"
      imageStyle={styles.backgroundImageStyle}
    >
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.container}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
          {/* winkget_express_banner */}
          <View style={styles.bannerWrap}>
            <Image
              source={require('../assets/images/winkget_express_banner.jpg')}
              style={styles.banner}
              resizeMode="cover"
            />
          </View>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Sign in to continue to Winkget Express</Text>

          <TextInput
            style={styles.input}
            placeholder="Email"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            placeholderTextColor="#94A3B8"
          />
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Password"
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
              placeholderTextColor="#94A3B8"
            />
            <TouchableOpacity
              style={styles.eyeButton}
              onPress={() => setShowPassword(!showPassword)}
            >
              <Ionicons
                name={showPassword ? "eye-off" : "eye"}
                size={20}
                color="#6B7280"
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            disabled={loading}
            onPress={onSubmit}
          >
            <Text style={styles.btnTxt}>
              {loading ? "Please wait…" : "Login"}
            </Text>
          </TouchableOpacity>

          <Text style={styles.switchTxt}>
            {"Don't have an account? "}
            <Text onPress={() => router.push('/signup')} style={styles.link}>
              Sign up
            </Text>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  backgroundImage: { flex: 1 },
  backgroundImageStyle: { opacity: 0.45 },
  safeArea: { flex: 1, backgroundColor: "transparent" },
  container: { 
    flex: 1, 
    backgroundColor: "transparent",
  },
  scrollContent: { 
    flexGrow: 1, 
    padding: 24, 
    justifyContent: "center",
    paddingBottom: 50,
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    color: "#1F2937",
    marginBottom: 8,
    textAlign: "center",
    fontFamily: 'Poppins',
  },
  subtitle: {
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 32,
    textAlign: "center",
    fontFamily: 'Poppins',
  },
  input: { 
    backgroundColor: '#F3F4F6', // Grey input
    borderWidth: 0,             // Remove border
    borderColor: 'transparent',
    borderRadius: 16, 
    padding: 16, 
    marginBottom: 16, 
    fontSize: 16,
    shadowColor: 'transparent', // No shadow
    fontFamily: 'Poppins',
  },
  passwordContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  passwordInput: {
    backgroundColor: '#F3F4F6',
    borderWidth: 0,
    borderColor: 'transparent',
    borderRadius: 16,
    padding: 16,
    paddingRight: 50,
    fontSize: 16,
    shadowColor: 'transparent',
    fontFamily: 'Poppins',
  },
  eyeButton: {
    position: 'absolute',
    right: 16,
    top: '50%',
    transform: [{ translateY: -10 }],
    padding: 4,
  },
  btn: { 
    backgroundColor: Colors.primary, 
    padding: 16, 
    borderRadius: 16, 
    alignItems: "center", 
    marginTop: 12, 
    shadowColor: Colors.primary, 
    shadowOffset: { width: 0, height: 6 }, 
    shadowOpacity: 0.3, 
    shadowRadius: 12, 
    elevation: 6,
  },
  btnDisabled: { opacity: 0.7 },
  btnTxt: { 
    color: "#fff", 
    fontWeight: "700",
    fontSize: 18,
    fontFamily: 'Poppins',
  },
  switchTxt: { 
    marginTop: 24, 
    color: "#6B7280",
    textAlign: "center",
    fontSize: 16,
    fontFamily: 'Poppins',
  },
  link: { 
    color: Colors.primary, 
    fontWeight: "700",
    fontFamily: 'Poppins',
  },
  bannerWrap: {
    width: '100%',
    marginBottom: 12,
  },
  banner: {
    width: '100%',
    height: 120,
    alignSelf: 'stretch',
    borderRadius: 12,
    overflow: 'hidden',
  },
});
