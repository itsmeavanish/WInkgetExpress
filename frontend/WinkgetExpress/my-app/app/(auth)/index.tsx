import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle as SvgCircle, Path, Line } from "react-native-svg";
import {
  Bike,
  Car,
  Truck as TruckIcon,
  Eye,
  EyeOff,
  User,
  MapPin,
  CreditCard,
  Hash,
  Phone,
  Key,
  Check,
  Sun,
  Moon,
  Fingerprint
} from "lucide-react-native";

import * as SecureStore from "../../lib/secureStore";
import { useAuth } from "@/context/AuthContext";
import { useAppTheme } from "@/context/ThemeContext";
import { useThemeStyles } from "@/hooks/use-theme-styles";
import { captainAuthApi, setCaptainApiToken } from "../../lib/api";
import { connectSocket } from "../../lib/socket";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

type VehicleType = "bike" | "truck" | "cab";
type ServiceType =
  | "Local Parcel"
  | "Truck Booking"
  | "All India Parcel"
  | "Cab Booking"
  | "Bike Ride"
  | "Packers Movers";

const VALID_SERVICES: Record<VehicleType, ServiceType[]> = {
  bike: ["Local Parcel", "Bike Ride"],
  truck: ["Truck Booking", "All India Parcel", "Packers Movers"],
  cab: ["Cab Booking"],
};

const TRUCK_VEHICLES = [
  { id: "e_loader", name: "E Loader" },
  { id: "tempo_loader", name: "Tempo Loader" },
  { id: "tata_ace", name: "Tata Ace" },
  { id: "bolero_pickup", name: "Bolero Pickup" },
];

const CAB_TYPES = [
  { id: "mini_cab", name: "Mini" },
  { id: "sedan", name: "Sedan" },
  { id: "suv", name: "SUV" },
  { id: "premium", name: "Premium" },
];

const getVehicleSubTypes = (vehicleType: VehicleType): string[] => {
  switch (vehicleType) {
    case "bike":
      return ["Bike Standard"];
    case "cab":
      return CAB_TYPES.map((cab) => cab.name === "Mini" ? "Mini Cab" : cab.name);
    case "truck":
      return TRUCK_VEHICLES.map((truck) => truck.name);
    default:
      return [];
  }
};

const SteeringWheelIcon = ({ color = "#fff", size = 26 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <SvgCircle cx="12" cy="12" r="10" />
    <SvgCircle cx="12" cy="12" r="3" />
    <Line x1="12" y1="2" x2="12" y2="9" stroke={color} />
    <Line x1="4.05" y1="17.05" x2="9.88" y2="13.7" stroke={color} />
    <Line x1="19.95" y1="17.05" x2="14.12" y2="13.7" stroke={color} />
  </Svg>
);

const GoogleIcon = ({ size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      fill="#4285F4"
    />
    <Path
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      fill="#34A853"
    />
    <Path
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22c-.87-2.6-2.86-4.53-6.16-4.53z"
      fill="#FBBC05"
    />
    <Path
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      fill="#EA4335"
    />
  </Svg>
);

export default function CaptainAuthScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const { theme, toggleTheme } = useAppTheme();
  const isDark = theme === "dark";
  const styles = useThemeStyles(getStyles);

  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Login Options
  const [isOtpMode, setIsOtpMode] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Common fields
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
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

  // Signup fields
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("bike");
  const [vehicleSubType, setVehicleSubType] = useState<string>("Bike Standard");
  const [servicesOffered, setServicesOffered] = useState<ServiceType[]>(["Local Parcel", "Bike Ride"]);

  const handleVehicleTypeChange = (type: VehicleType) => {
    setVehicleType(type);
    const subTypes = getVehicleSubTypes(type);
    setVehicleSubType(subTypes[0] || "");
    setServicesOffered(VALID_SERVICES[type] || []);
  };

  const handleServiceToggle = (service: ServiceType) => {
    setServicesOffered((prev) =>
      prev.includes(service) ? prev.filter((s) => s !== service) : [...prev, service]
    );
  };

  const handleLogin = async () => {
    const cleanPhone = phone.trim();
    if (!cleanPhone || !password) {
      setError("Please enter phone and password");
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      setError("Phone number must be exactly 10 digits");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await captainAuthApi.loginPassword({ phone: cleanPhone, password });
      const token = response.data.token;
      const captainData = response.data.captain;

      await SecureStore.setItemAsync("captainToken", token);
      await SecureStore.setItemAsync("captainProfile", JSON.stringify(captainData));
      setCaptainApiToken(token);

      const captain = {
        id: captainData.id || captainData._id,
        name: captainData.name || "Captain",
        email: captainData.phone || cleanPhone,
        token: token,
      };
      await login(captain);

      try {
        await connectSocket(token);
      } catch (sockErr) {
        // Socket connection non-fatal
      }

      setSuccess("Login successful! Redirecting...");
      setTimeout(() => {
        router.replace("/(tabs)/home");
      }, 300);
    } catch (e: any) {
      setError(e.response?.data?.message || e.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async () => {
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanCity = city.trim();
    const cleanLicense = licenseNumber.trim().toUpperCase();
    const cleanVehicle = vehicleNumber.trim().toUpperCase();

    if (!cleanName) {
      setError("Please enter your full name");
      return;
    }
    if (!cleanPhone) {
      setError("Please enter your phone number");
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      setError("Phone number must be exactly 10 digits");
      return;
    }
    if (!cleanCity) {
      setError("Please enter your operating city");
      return;
    }
    if (!cleanLicense) {
      setError("Driving license number is required");
      return;
    }
    if (!cleanVehicle) {
      setError("Vehicle plate number is required");
      return;
    }
    if (!vehicleSubType) {
      setError("Please select a vehicle model subtype");
      return;
    }
    if (!servicesOffered.length) {
      setError("Please select at least one service to deliver");
      return;
    }
    if (!password) {
      setError("Please create a password");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await captainAuthApi.signup({
        fullName: cleanName,
        phone: cleanPhone,
        password,
        city: cleanCity,
        licenseNumber: cleanLicense,
        vehicleNumber: cleanVehicle,
        vehicleType,
        vehicleSubType,
        servicesOffered,
      });

      const token = response.data.token;
      const captainData = response.data.captain;

      await SecureStore.setItemAsync("captainToken", token);
      await SecureStore.setItemAsync("captainProfile", JSON.stringify(captainData));
      setCaptainApiToken(token);

      const captain = {
        id: captainData.id || captainData._id,
        name: captainData.name || cleanName,
        email: captainData.phone || cleanPhone,
        token: token,
      };
      await login(captain);

      try {
        await connectSocket(token);
      } catch (sockErr) {
        // Socket connection non-fatal
      }

      setSuccess("Signup successful! Redirecting...");
      setTimeout(() => {
        router.replace("/(tabs)/home");
      }, 300);
    } catch (e: any) {
      setError(e.response?.data?.message || e.message || "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async () => {
    const cleanPhone = phone.trim();
    if (!cleanPhone) {
      Alert.alert("Error", "Please enter phone number");
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      Alert.alert("Error", "Phone number must be exactly 10 digits");
      return;
    }

    setLoading(true);
    setError("");
    try {
      await captainAuthApi.requestOtp({ phone: cleanPhone });
      Alert.alert("Success", "OTP sent to your phone", [
        { 
          text: "OK", 
          onPress: () => router.push({
            pathname: "/(auth)/verify-otp",
            params: { phone: cleanPhone }
          })
        },
      ]);
    } catch (error: any) {
      Alert.alert("Error", error.response?.data?.message || "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  };

  const toggleForm = (loginState: boolean) => {
    setIsLogin(loginState);
    setError("");
    setSuccess("");
    setPhone("");
    setPassword("");
    setName("");
    setCity("");
    setLicenseNumber("");
    setVehicleNumber("");
    setVehicleType("bike");
    setVehicleSubType("Bike Standard");
    setServicesOffered(["Local Parcel", "Bike Ride"]);
  };

  const renderVehicleIcon = (type: VehicleType, isSelected: boolean) => {
    const size = 24;
    const color = isSelected
      ? "#FFFFFF"
      : (isDark ? "#8C9AB5" : "#6B7280");
    switch (type) {
      case "bike":
        return <Bike size={size} color={color} />;
      case "cab":
        return <Car size={size} color={color} />;
      case "truck":
        return <TruckIcon size={size} color={color} />;
    }
  };

  return (
    <View style={styles.outerContainer}>
      <LinearGradient
        colors={isDark ? ["#0A1931", "#15305B", "#1D447F"] : ["#3B82F6", "#60A5FA", "#93C5FD"]}
        style={styles.gradientHeader}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <SafeAreaView style={styles.headerSafeArea} edges={["top", "left", "right"]}>
          <View style={styles.headerTopBar}>
            <View style={styles.logoBadgeContainer}>
              <SteeringWheelIcon color="#FFFFFF" size={24} />
            </View>
            <TouchableOpacity
              style={styles.themeToggleBtn}
              onPress={toggleTheme}
              activeOpacity={0.7}
            >
              {isDark ? (
                <Sun color="#FFFFFF" size={20} strokeWidth={2} />
              ) : (
                <Moon color="#FFFFFF" size={20} strokeWidth={2} />
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.headerTextContainer}>
            <Text style={styles.welcomeTitle}>Welcome back, Captain</Text>
            <Text style={styles.welcomeSub}>Sign in to start earning today.</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.keyboardContainer}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingBottom: keyboardVisible
                ? (Platform.OS === "android" ? 380 : keyboardHeight + 80)
                : 48,
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          keyboardDismissMode="interactive"
        >
          <View
            style={styles.card}
            onLayout={(e) => {
              cardY.current = e.nativeEvent.layout.y;
            }}
          >
            {/* Custom Tab Switcher */}
            <View style={styles.tabContainer}>
              <TouchableOpacity
                style={[styles.tabBtn, isLogin && styles.activeTabBtn]}
                onPress={() => toggleForm(true)}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabText, isLogin && styles.activeTabText]}>Sign In</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tabBtn, !isLogin && styles.activeTabBtn]}
                onPress={() => toggleForm(false)}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabText, !isLogin && styles.activeTabText]}>Register</Text>
              </TouchableOpacity>
            </View>

            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
            {success ? (
              <View style={styles.successBanner}>
                <Text style={styles.successText}>{success}</Text>
              </View>
            ) : null}

            {isLogin ? (
              <>
                {/* Phone Number Input */}
                <View
                  onLayout={(e) => {
                    inputPositions.current["login_phone"] = e.nativeEvent.layout.y;
                  }}
                >
                  <Text style={styles.inputLabel}>Phone number</Text>
                  <View style={styles.phoneInputContainer}>
                    <View style={styles.countryCodeBadge}>
                      <Text style={styles.flagEmoji}>🇮🇳</Text>
                      <Text style={styles.countryCodeText}>+91</Text>
                      <Text style={styles.chevronDown}>▾</Text>
                    </View>
                    <TextInput
                      style={styles.phoneInput}
                      placeholder="9876543210"
                      placeholderTextColor={isDark ? "#627597" : "#9CA3AF"}
                      keyboardType="phone-pad"
                      value={phone}
                      onChangeText={setPhone}
                      onFocus={() => liftInput("login_phone")}
                    />
                  </View>
                </View>

                {/* Password Input (Hidden if OTP Mode is active) */}
                {!isOtpMode && (
                  <View
                    onLayout={(e) => {
                      inputPositions.current["login_password"] = e.nativeEvent.layout.y;
                    }}
                  >
                    <Text style={styles.inputLabel}>Password</Text>
                    <View style={styles.inputContainer}>
                      <TextInput
                        style={styles.input}
                        placeholder="••••••••"
                        placeholderTextColor={isDark ? "#627597" : "#9CA3AF"}
                        secureTextEntry={!showPassword}
                        value={password}
                        onChangeText={setPassword}
                        onFocus={() => liftInput("login_password")}
                      />
                      <TouchableOpacity
                        style={styles.eyeButton}
                        onPress={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? (
                          <EyeOff size={20} color={isDark ? "#627597" : "#9CA3AF"} />
                        ) : (
                          <Eye size={20} color={isDark ? "#627597" : "#9CA3AF"} />
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {/* Remember Me & OTP Toggle Options */}
                <View style={styles.optionsRow}>
                  <TouchableOpacity
                    style={styles.checkboxContainer}
                    onPress={() => setRememberMe(!rememberMe)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                      {rememberMe && <Check size={12} color="#FFF" strokeWidth={3} />}
                    </View>
                    <Text style={styles.checkboxLabel}>Remember me</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setIsOtpMode(!isOtpMode)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.otpLinkText}>
                      {isOtpMode ? "Use Password instead" : "Use OTP instead"}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Main Blue Sign In / OTP Action Button */}
                <TouchableOpacity
                  style={styles.mainActionButton}
                  onPress={isOtpMode ? handleRequestOtp : handleLogin}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.mainActionText}>
                      {isOtpMode ? "Send OTP" : "Sign In"}
                    </Text>
                  )}
                </TouchableOpacity>

                {/* Or Continue With Divider */}
                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>OR CONTINUE WITH</Text>
                  <View style={styles.dividerLine} />
                </View>

                {/* Social logins */}
                <View style={styles.socialRow}>
                  <TouchableOpacity style={styles.socialBtn} activeOpacity={0.7}>
                    <GoogleIcon size={18} />
                    <Text style={styles.socialBtnText}>Google</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.socialBtn} activeOpacity={0.7}>
                    <Fingerprint size={18} color={isDark ? "#E2E8F0" : "#1F2937"} />
                    <Text style={styles.socialBtnText}>Face ID</Text>
                  </TouchableOpacity>
                </View>

                {/* Terms Footer */}
                <Text style={styles.termsFooterText}>
                  By continuing you agree to our{" "}
                  <Text style={styles.linkUnderline}>Terms</Text> &{" "}
                  <Text style={styles.linkUnderline}>Privacy Policy</Text>
                </Text>
              </>
            ) : (
              <>
                {/* Signup Fields */}
                <View
                  onLayout={(e) => {
                    inputPositions.current["reg_name"] = e.nativeEvent.layout.y;
                  }}
                >
                  <Text style={styles.inputLabel}>Full Name</Text>
                  <View style={styles.inputContainer}>
                    <User size={20} color={isDark ? "#627597" : "#9CA3AF"} style={styles.fieldIcon} />
                    <TextInput
                      style={styles.fieldInput}
                      placeholder="John Doe"
                      placeholderTextColor={isDark ? "#627597" : "#9CA3AF"}
                      value={name}
                      onChangeText={setName}
                      onFocus={() => liftInput("reg_name")}
                    />
                  </View>
                </View>

                <View
                  onLayout={(e) => {
                    inputPositions.current["reg_phone"] = e.nativeEvent.layout.y;
                  }}
                >
                  <Text style={styles.inputLabel}>Phone Number</Text>
                  <View style={styles.phoneInputContainer}>
                    <View style={styles.countryCodeBadge}>
                      <Text style={styles.flagEmoji}>🇮🇳</Text>
                      <Text style={styles.countryCodeText}>+91</Text>
                      <Text style={styles.chevronDown}>▾</Text>
                    </View>
                    <TextInput
                      style={styles.phoneInput}
                      placeholder="9876543210"
                      placeholderTextColor={isDark ? "#627597" : "#9CA3AF"}
                      keyboardType="phone-pad"
                      value={phone}
                      onChangeText={setPhone}
                      onFocus={() => liftInput("reg_phone")}
                    />
                  </View>
                </View>

                <View
                  onLayout={(e) => {
                    inputPositions.current["reg_city"] = e.nativeEvent.layout.y;
                  }}
                >
                  <Text style={styles.inputLabel}>Operating City</Text>
                  <View style={styles.inputContainer}>
                    <MapPin size={20} color={isDark ? "#627597" : "#9CA3AF"} style={styles.fieldIcon} />
                    <TextInput
                      style={styles.fieldInput}
                      placeholder="Bengaluru"
                      placeholderTextColor={isDark ? "#627597" : "#9CA3AF"}
                      value={city}
                      onChangeText={setCity}
                      onFocus={() => liftInput("reg_city")}
                    />
                  </View>
                </View>

                <View
                  onLayout={(e) => {
                    inputPositions.current["reg_license"] = e.nativeEvent.layout.y;
                  }}
                >
                  <Text style={styles.inputLabel}>Driving License Number</Text>
                  <View style={styles.inputContainer}>
                    <CreditCard size={20} color={isDark ? "#627597" : "#9CA3AF"} style={styles.fieldIcon} />
                    <TextInput
                      style={styles.fieldInput}
                      placeholder="KA0120230005678"
                      placeholderTextColor={isDark ? "#627597" : "#9CA3AF"}
                      value={licenseNumber}
                      onChangeText={setLicenseNumber}
                      autoCapitalize="characters"
                      onFocus={() => liftInput("reg_license")}
                    />
                  </View>
                </View>

                <View
                  onLayout={(e) => {
                    inputPositions.current["reg_plate"] = e.nativeEvent.layout.y;
                  }}
                >
                  <Text style={styles.inputLabel}>Vehicle Plate Number</Text>
                  <View style={styles.inputContainer}>
                    <Hash size={20} color={isDark ? "#627597" : "#9CA3AF"} style={styles.fieldIcon} />
                    <TextInput
                      style={styles.fieldInput}
                      placeholder="KA-01-EF-1234"
                      placeholderTextColor={isDark ? "#627597" : "#9CA3AF"}
                      value={vehicleNumber}
                      onChangeText={setVehicleNumber}
                      autoCapitalize="characters"
                      onFocus={() => liftInput("reg_plate")}
                    />
                  </View>
                </View>

                {/* Choose Vehicle Segment */}
                <Text style={styles.subLabel}>Choose Vehicle Segment</Text>
                <View style={styles.vehicleGrid}>
                  {(["bike", "cab", "truck"] as VehicleType[]).map((type) => {
                    const isSelected = vehicleType === type;
                    return (
                      <TouchableOpacity
                        key={type}
                        style={[
                          styles.vehicleCard,
                          isSelected && styles.vehicleCardActive,
                        ]}
                        onPress={() => handleVehicleTypeChange(type)}
                        activeOpacity={0.8}
                      >
                        {renderVehicleIcon(type, isSelected)}
                        <Text
                          style={[
                            styles.vehicleCardText,
                            isSelected && styles.vehicleCardTextActive,
                          ]}
                        >
                          {type === "bike" ? "2-Wheeler" : type === "cab" ? "Cab / Car" : "Freight Truck"}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Vehicle Subtype options */}
                <Text style={styles.subLabel}>Vehicle Model Subtype</Text>
                <View style={styles.optionRow}>
                  {getVehicleSubTypes(vehicleType).map((sub) => {
                    const isSelected = vehicleSubType === sub;
                    return (
                      <TouchableOpacity
                        key={sub}
                        style={[styles.pillOption, isSelected && styles.pillOptionActive]}
                        onPress={() => setVehicleSubType(sub)}
                        activeOpacity={0.8}
                      >
                        <Text style={isSelected ? styles.pillOptionTextActive : styles.pillOptionText}>
                          {sub}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Services offered selector */}
                <Text style={styles.subLabel}>Select Services to Deliver</Text>
                <View style={styles.optionRow}>
                  {VALID_SERVICES[vehicleType].map((service) => {
                    const isSelected = servicesOffered.includes(service);
                    return (
                      <TouchableOpacity
                        key={service}
                        style={[
                          styles.pillOption,
                          isSelected && styles.pillOptionActive,
                        ]}
                        onPress={() => handleServiceToggle(service)}
                        activeOpacity={0.8}
                      >
                        <Text style={isSelected ? styles.pillOptionTextActive : styles.pillOptionText}>
                          {service}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Password Input */}
                <View
                  onLayout={(e) => {
                    inputPositions.current["reg_password"] = e.nativeEvent.layout.y;
                  }}
                >
                  <Text style={styles.inputLabel}>Create Password</Text>
                  <View style={styles.inputContainer}>
                    <Key size={20} color={isDark ? "#627597" : "#9CA3AF"} style={styles.fieldIcon} />
                    <TextInput
                      style={styles.fieldInput}
                      placeholder="••••••••"
                      placeholderTextColor={isDark ? "#627597" : "#9CA3AF"}
                      secureTextEntry={!showPassword}
                      value={password}
                      onChangeText={setPassword}
                      onFocus={() => liftInput("reg_password")}
                    />
                    <TouchableOpacity
                      style={styles.eyeButton}
                      onPress={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff size={20} color={isDark ? "#627597" : "#9CA3AF"} />
                      ) : (
                        <Eye size={20} color={isDark ? "#627597" : "#9CA3AF"} />
                      )}
                    </TouchableOpacity>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.mainActionButton}
                  onPress={handleSignup}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.mainActionText}>Register Partner Account</Text>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const getStyles = (theme: "light" | "dark") => {
  const isDark = theme === "dark";

  return StyleSheet.create({
    outerContainer: {
      flex: 1,
      backgroundColor: isDark ? "#0B0F19" : "#F3F4F6",
    },
    gradientHeader: {
      width: "100%",
      paddingBottom: 40,
    },
    headerSafeArea: {
      paddingHorizontal: 24,
    },
    headerTopBar: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 12,
    },
    logoBadgeContainer: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: "rgba(255, 255, 255, 0.15)",
      borderWidth: 1,
      borderColor: "rgba(255, 255, 255, 0.25)",
      justifyContent: "center",
      alignItems: "center",
    },
    themeToggleBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: "rgba(255, 255, 255, 0.15)",
      borderWidth: 1,
      borderColor: "rgba(255, 255, 255, 0.25)",
      borderStyle: "dashed",
      justifyContent: "center",
      alignItems: "center",
    },
    headerTextContainer: {
      marginTop: 32,
      marginBottom: 16,
    },
    welcomeTitle: {
      fontSize: 30,
      fontWeight: "800",
      color: "#FFFFFF",
      letterSpacing: -0.5,
    },
    welcomeSub: {
      fontSize: 15,
      color: "rgba(255, 255, 255, 0.8)",
      marginTop: 6,
      fontWeight: "500",
    },
    keyboardContainer: {
      flex: 1,
      marginTop: -30,
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
    },
    card: {
      backgroundColor: isDark ? "#0E1424" : "#FFFFFF",
      borderTopLeftRadius: 36,
      borderTopRightRadius: 36,
      paddingHorizontal: 24,
      paddingTop: 32,
      paddingBottom: 48,
      minHeight: SCREEN_HEIGHT * 0.7,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.1,
      shadowRadius: 10,
      elevation: 5,
    },
    tabContainer: {
      flexDirection: "row",
      backgroundColor: isDark ? "#151E33" : "#F3F4F6",
      borderRadius: 28,
      padding: 6,
      marginBottom: 28,
    },
    tabBtn: {
      flex: 1,
      paddingVertical: 14,
      alignItems: "center",
      borderRadius: 22,
    },
    activeTabBtn: {
      backgroundColor: isDark ? "#1C263F" : "#FFFFFF",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 2,
    },
    tabText: {
      fontSize: 14,
      fontWeight: "600",
      color: isDark ? "#8C9AB5" : "#6B7280",
    },
    activeTabText: {
      color: isDark ? "#FFFFFF" : "#1F2937",
      fontWeight: "700",
    },
    inputLabel: {
      fontSize: 13,
      fontWeight: "600",
      color: isDark ? "#8C9AB5" : "#4B5563",
      marginBottom: 10,
      marginLeft: 4,
    },
    subLabel: {
      fontSize: 13,
      fontWeight: "600",
      color: isDark ? "#8C9AB5" : "#4B5563",
      marginTop: 20,
      marginBottom: 12,
      marginLeft: 4,
    },
    phoneInputContainer: {
      flexDirection: "row",
      backgroundColor: isDark ? "#151E33" : "#F3F4F6",
      borderRadius: 24,
      borderWidth: 1,
      borderColor: isDark ? "#1F2E4D" : "#E5E7EB",
      alignItems: "center",
      height: 58,
      paddingLeft: 16,
      marginBottom: 20,
    },
    countryCodeBadge: {
      flexDirection: "row",
      alignItems: "center",
      marginRight: 12,
    },
    flagEmoji: {
      fontSize: 18,
      marginRight: 4,
    },
    countryCodeText: {
      fontSize: 15,
      fontWeight: "700",
      color: isDark ? "#FFFFFF" : "#1F2937",
      marginRight: 4,
    },
    chevronDown: {
      fontSize: 12,
      color: isDark ? "#8C9AB5" : "#6B7280",
      top: -1,
    },
    phoneInput: {
      flex: 1,
      height: "100%",
      fontSize: 16,
      color: isDark ? "#FFFFFF" : "#1F2937",
      fontWeight: "500",
    },
    inputContainer: {
      flexDirection: "row",
      backgroundColor: isDark ? "#151E33" : "#F3F4F6",
      borderRadius: 24,
      borderWidth: 1,
      borderColor: isDark ? "#1F2E4D" : "#E5E7EB",
      alignItems: "center",
      height: 58,
      paddingHorizontal: 16,
      marginBottom: 20,
    },
    fieldIcon: {
      marginRight: 12,
    },
    fieldInput: {
      flex: 1,
      height: "100%",
      fontSize: 15,
      color: isDark ? "#FFFFFF" : "#1F2937",
      fontWeight: "500",
    },
    input: {
      flex: 1,
      height: "100%",
      fontSize: 16,
      color: isDark ? "#FFFFFF" : "#1F2937",
      fontWeight: "500",
    },
    eyeButton: {
      padding: 6,
    },
    optionsRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 28,
      paddingHorizontal: 4,
    },
    checkboxContainer: {
      flexDirection: "row",
      alignItems: "center",
    },
    checkbox: {
      width: 20,
      height: 20,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: isDark ? "#1F2E4D" : "#D1D5DB",
      justifyContent: "center",
      alignItems: "center",
      marginRight: 8,
    },
    checkboxChecked: {
      backgroundColor: "#2563EB",
      borderColor: "#2563EB",
    },
    checkboxLabel: {
      fontSize: 13,
      fontWeight: "500",
      color: isDark ? "#8C9AB5" : "#4B5563",
    },
    otpLinkText: {
      fontSize: 13,
      fontWeight: "600",
      color: "#2563EB",
    },
    mainActionButton: {
      width: "100%",
      height: 58,
      borderRadius: 29,
      backgroundColor: "#2563EB",
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#2563EB",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 4,
      marginBottom: 28,
    },
    mainActionText: {
      color: "#FFFFFF",
      fontSize: 16,
      fontWeight: "700",
    },
    dividerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 24,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: isDark ? "#1F2E4D" : "#E5E7EB",
    },
    dividerText: {
      fontSize: 11,
      fontWeight: "700",
      color: isDark ? "#627597" : "#9CA3AF",
      paddingHorizontal: 12,
      letterSpacing: 0.8,
    },
    socialRow: {
      flexDirection: "row",
      gap: 12,
      marginBottom: 32,
    },
    socialBtn: {
      flex: 1,
      flexDirection: "row",
      height: 54,
      backgroundColor: isDark ? "#151E33" : "#FFFFFF",
      borderWidth: 1,
      borderColor: isDark ? "#1F2E4D" : "#E5E7EB",
      borderRadius: 27,
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    },
    socialBtnText: {
      fontSize: 14,
      fontWeight: "600",
      color: isDark ? "#E2E8F0" : "#1F2937",
    },
    termsFooterText: {
      textAlign: "center",
      fontSize: 12,
      color: isDark ? "#627597" : "#9CA3AF",
      lineHeight: 18,
    },
    linkUnderline: {
      color: "#2563EB",
      textDecorationLine: "underline",
    },
    errorBanner: {
      backgroundColor: "rgba(239, 68, 68, 0.15)",
      borderColor: "#EF4444",
      borderWidth: 1,
      borderRadius: 12,
      padding: 12,
      marginBottom: 20,
    },
    errorText: {
      color: "#EF4444",
      fontSize: 13,
      fontWeight: "600",
    },
    successBanner: {
      backgroundColor: "rgba(34, 197, 94, 0.15)",
      borderColor: "#22C55E",
      borderWidth: 1,
      borderRadius: 12,
      padding: 12,
      marginBottom: 20,
    },
    successText: {
      color: "#22C55E",
      fontSize: 13,
      fontWeight: "600",
    },
    vehicleGrid: {
      flexDirection: "row",
      gap: 10,
      marginBottom: 16,
    },
    vehicleCard: {
      flex: 1,
      backgroundColor: isDark ? "#151E33" : "#FFFFFF",
      borderWidth: 1.5,
      borderColor: isDark ? "#1F2E4D" : "#E5E7EB",
      borderRadius: 16,
      paddingVertical: 14,
      alignItems: "center",
      gap: 6,
    },
    vehicleCardActive: {
      borderColor: "#2563EB",
      backgroundColor: isDark ? "#1C263F" : "rgba(37, 99, 235, 0.05)",
    },
    vehicleCardText: {
      fontSize: 11,
      fontWeight: "600",
      color: isDark ? "#8C9AB5" : "#6B7280",
    },
    vehicleCardTextActive: {
      color: "#2563EB",
      fontWeight: "700",
    },
    optionRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: 16,
    },
    pillOption: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 16,
      backgroundColor: isDark ? "#151E33" : "#FFFFFF",
      borderWidth: 1.5,
      borderColor: isDark ? "#1F2E4D" : "#E5E7EB",
    },
    pillOptionActive: {
      backgroundColor: "#2563EB",
      borderColor: "#2563EB",
    },
    pillOptionText: {
      fontSize: 12,
      color: isDark ? "#8C9AB5" : "#6B7280",
      fontWeight: "600",
    },
    pillOptionTextActive: {
      fontSize: 12,
      color: "#FFFFFF",
      fontWeight: "700",
    },
  });
};
