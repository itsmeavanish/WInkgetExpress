'use client'
import React, { JSX } from "react";

import { useState } from "react"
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
  ImageBackground,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { useAuth } from "../context/AuthContext"
import { Colors } from "../constants/colors"
import { Ionicons } from "@expo/vector-icons"

export default function SignupScreen(): JSX.Element {
  const router = useRouter()
  const { register } = useAuth()

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Validation
  const validate = () => {
    if (!name || !email || !phone || !password || !confirmPassword) {
      Alert.alert("Missing fields", "Please fill all required fields")
      return false
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      Alert.alert("Invalid email", "Please enter a valid email")
      return false
    }
    if (password !== confirmPassword) {
      Alert.alert("Password mismatch", "Passwords do not match")
      return false
    }
    if (!/^\d{10,15}$/.test(phone)) {
      Alert.alert("Invalid phone", "Please enter a valid phone number")
      return false
    }
    return true
  }

  // Submit handler
  const onSubmit = async () => {
    if (!validate()) return
    setLoading(true)
    try {
      await register(name, email.trim(), password)
      router.replace("/(tabs)/explore") // navigate directly to explore page
    } catch (e: any) {
      Alert.alert("Signup failed", e?.response?.data?.message || e?.message || "Please try again")
    } finally {
      setLoading(false)
    }
  }

  return (
    <ImageBackground 
      source={require('../assets/images/homebg.png')} 
      style={styles.backgroundImage}
      resizeMode="cover"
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
          <View style={styles.formWrapper}>
            <Text style={styles.title}>Create account</Text>
            <Text style={styles.subtitle}>Join Winkget and start your journey</Text>

            {/* User fields */}
            <TextInput style={styles.input} placeholder="Full Name" value={name} onChangeText={setName} />
            <TextInput
              style={styles.input}
              placeholder="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <TextInput
              style={styles.input}
              placeholder="Phone"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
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
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Confirm Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirmPassword}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                <Ionicons
                  name={showConfirmPassword ? "eye-off" : "eye"}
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
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.btnTxt}>Sign up</Text>
              )}
            </TouchableOpacity>

            <Text style={styles.switchTxt}>
              Already have an account?{" "}
              <Text onPress={() => router.push('/login')} style={styles.link}>
                Login
              </Text>
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      </SafeAreaView>
    </ImageBackground>
  )
}

const styles = StyleSheet.create({
  backgroundImage: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: "transparent" },
  container: { 
    flex: 1, 
    backgroundColor: "transparent",
  },
  scrollContent: { 
    flexGrow: 1, 
    padding: 24, 
    paddingTop: 20,
    paddingBottom: 50,
  },
  formWrapper: { flex: 1 },
  title: { 
    fontSize: 32, 
    fontWeight: "800", 
    color: "#1F2937", 
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 32,
    textAlign: "center",
  },
  input: {
    backgroundColor: '#F3F4F6', // Grey inputs
    borderWidth: 0,              // No border
    borderColor: 'transparent',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    fontSize: 16,
    shadowColor: 'transparent', // Remove any shadow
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
    marginTop: 20,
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
  },
  switchTxt: { 
    marginTop: 24, 
    color: "#6B7280",
    textAlign: "center",
    fontSize: 16,
  },
  link: { 
    color: Colors.primary, 
    fontWeight: "700",
  },
});
