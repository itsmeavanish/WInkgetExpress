import React, { useState } from "react";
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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as SecureStore from "../../lib/secureStore";
import { Bike, Car, Truck, Eye, EyeOff, User, MapPin, CreditCard, Hash, Phone, Key } from "lucide-react-native";

// ✅ Real imports — make sure paths are correct for your project
import { useAuth } from "@/context/AuthContext";
import { captainAuthApi, setCaptainApiToken } from "../../lib/api";
import { connectSocket } from "../../lib/socket";
import { Colors, Spacing, Radius } from "../../constants/colors";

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

// Truck vehicle types matching ServiceFlowDrawer
const TRUCK_VEHICLES = [
  { id: "e_loader", name: "E Loader" },
  { id: "tempo_loader", name: "Tempo Loader" },
  { id: "tata_ace", name: "Tata Ace" },
  { id: "bolero_pickup", name: "Bolero Pickup" },
];

// Cab types matching ServiceFlowDrawer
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

const getVehicleSubTypeName = (vehicleType: VehicleType, subTypeId: string): string => {
  return subTypeId;
};

interface PremiumInputProps {
  icon: React.ReactNode;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  keyboardType?: any;
  secureTextEntry?: boolean;
  autoCapitalize?: any;
  rightElement?: React.ReactNode;
}

const PremiumInput: React.FC<PremiumInputProps> = ({
  icon,
  placeholder,
  value,
  onChangeText,
  keyboardType = "default",
  secureTextEntry = false,
  autoCapitalize = "none",
  rightElement,
}) => {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View
      style={[
        styles.inputContainer,
        isFocused && styles.inputContainerActive,
      ]}
    >
      {React.cloneElement(icon as React.ReactElement<any>, {
        color: isFocused ? Colors.primary : Colors.mutedText,
      })}
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={Colors.mutedText}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
      />
      {rightElement}
    </View>
  );
};

export default function CaptainAuthScreen() {
  const router = useRouter();
  const { login } = useAuth();

  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Common fields
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Signup fields
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("bike");
  const [vehicleSubType, setVehicleSubType] = useState<string>("");
  const [servicesOffered, setServicesOffered] = useState<ServiceType[]>([]);

  const handleServiceToggle = (service: ServiceType) => {
    setServicesOffered((prev) =>
      prev.includes(service) ? prev.filter((s) => s !== service) : [...prev, service]
    );
  };

  const handleLogin = async () => {
    if (!phone || !password) {
      setError("Please enter phone and password");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await captainAuthApi.loginPassword({ phone, password });
      const token = response.data.token;
      console.log("Login response data:", response.data);
      const captainData = response.data.captain;

      await SecureStore.setItemAsync("captainToken", token);
      setCaptainApiToken(token);

      const captain = {
        id: captainData.id,
        name: captainData.name,
        email: captainData.phone || phone,
        token: token,
      };
      await login(captain);

      await connectSocket(token);

      setSuccess("Login successful! Redirecting...");
      setTimeout(() => router.replace("/(tabs)/home"), 1000);
    } catch (e: any) {
      console.error("Login error:", e);
      setError(e.response?.data?.message || e.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async () => {
    if (
      !name ||
      !phone ||
      !password ||
      !city ||
      !licenseNumber ||
      !vehicleNumber ||
      !vehicleSubType ||
      !servicesOffered.length
    ) {
      setError("Please fill all required fields");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await captainAuthApi.signup({
        fullName: name,
        phone,
        password,
        city,
        licenseNumber,
        vehicleNumber,
        vehicleType,
        vehicleSubType,
        servicesOffered,
      });

      const token = response.data.token;
      const captainData = response.data.captain;

      await SecureStore.setItemAsync("captainToken", token);
      setCaptainApiToken(token);

      const captain = {
        id: captainData.id,
        name: captainData.name,
        email: captainData.phone || phone,
        token: token,
      };
      await login(captain);

      await connectSocket(token);

      setSuccess("Signup successful! Redirecting...");
      setTimeout(() => router.replace("/(tabs)/home"), 1000);
    } catch (e: any) {
      console.error("Signup error:", e);
      setError(e.response?.data?.message || e.message || "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async () => {
    if (!phone) {
      Alert.alert("Error", "Please enter phone number");
      return;
    }

    setLoading(true);
    try {
      await captainAuthApi.requestOtp({ phone });
      Alert.alert("Success", "OTP sent to your phone", [
        { text: "OK", onPress: () => router.push("/(auth)/verify-otp") },
      ]);
    } catch (error: any) {
      Alert.alert("Error", error.response?.data?.message || "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  };

  const toggleForm = (login: boolean) => {
    setIsLogin(login);
    setError("");
    setSuccess("");
    setPhone("");
    setPassword("");
    setName("");
    setCity("");
    setLicenseNumber("");
    setVehicleNumber("");
    setVehicleType("bike");
    setVehicleSubType("");
    setServicesOffered([]);
  };

  const renderVehicleIcon = (type: VehicleType, isSelected: boolean) => {
    const size = 26;
    const color = isSelected ? Colors.white : Colors.mutedText;
    switch (type) {
      case "bike":
        return <Bike size={size} color={color} />;
      case "cab":
        return <Car size={size} color={color} />;
      case "truck":
        return <Truck size={size} color={color} />;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.container}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
        >
          <View style={styles.card}>
            {/* Header Brand */}
            <View style={styles.brandContainer}>
              <View style={styles.logoBadge}>
                <Truck size={36} color={Colors.white} />
              </View>
              <Text style={styles.title}>Winkget Express</Text>
              <Text style={styles.subtitle}>
                {isLogin ? "Captain Sign In" : "Partner Registration"}
              </Text>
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

            {/* Premium Slidable-like Pill Toggle */}
            <View style={styles.toggleContainer}>
              <TouchableOpacity
                style={[styles.toggleBtn, isLogin && styles.activeBtn]}
                onPress={() => toggleForm(true)}
                activeOpacity={0.8}
              >
                <Text style={[styles.toggleText, isLogin && styles.activeText]}>Sign In</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, !isLogin && styles.activeBtn]}
                onPress={() => toggleForm(false)}
                activeOpacity={0.8}
              >
                <Text style={[styles.toggleText, !isLogin && styles.activeText]}>Register</Text>
              </TouchableOpacity>
            </View>

            {isLogin ? (
              <>
                {/* Phone Input */}
                <PremiumInput
                  key="login-phone"
                  icon={<Phone size={20} />}
                  placeholder="Phone Number"
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                />

                {/* Password Input */}
                <PremiumInput
                  key="login-password"
                  icon={<Key size={20} />}
                  placeholder="Password"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                  rightElement={
                    <TouchableOpacity
                      style={styles.eyeButton}
                      onPress={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff size={20} color={Colors.mutedText} />
                      ) : (
                        <Eye size={20} color={Colors.mutedText} />
                      )}
                    </TouchableOpacity>
                  }
                />

                {/* Action Buttons */}
                <TouchableOpacity
                  style={styles.btnSecondary}
                  disabled={loading}
                  onPress={handleRequestOtp}
                  activeOpacity={0.7}
                >
                  <Text style={styles.btnSecondaryText}>Login with OTP</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.btnPrimary}
                  onPress={handleLogin}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <ActivityIndicator color={Colors.white} />
                  ) : (
                    <Text style={styles.btnText}>Sign In as Captain</Text>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              <>
                {/* Signup Phone */}
                <PremiumInput
                  key="signup-phone"
                  icon={<Phone size={20} />}
                  placeholder="Phone Number"
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                />

                {/* Full Name */}
                <PremiumInput
                  key="signup-name"
                  icon={<User size={20} />}
                  placeholder="Full Name"
                  value={name}
                  onChangeText={setName}
                />

                {/* City */}
                <PremiumInput
                  key="signup-city"
                  icon={<MapPin size={20} />}
                  placeholder="Operating City"
                  value={city}
                  onChangeText={setCity}
                />

                {/* License Number */}
                <PremiumInput
                  key="signup-license"
                  icon={<CreditCard size={20} />}
                  placeholder="Driving License Number"
                  value={licenseNumber}
                  onChangeText={setLicenseNumber}
                  autoCapitalize="characters"
                />

                {/* Vehicle Number */}
                <PremiumInput
                  key="signup-vehicle"
                  icon={<Hash size={20} />}
                  placeholder="Vehicle Plate Number (e.g. KA-01-EF-1234)"
                  value={vehicleNumber}
                  onChangeText={setVehicleNumber}
                  autoCapitalize="characters"
                />

                {/* Vehicle Type Card Selector */}
                <Text style={styles.label}>Choose Vehicle Segment</Text>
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
                        onPress={() => {
                          setVehicleType(type);
                          setServicesOffered([]);
                          setVehicleSubType("");
                        }}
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

                {/* Vehicle Subtype Option Row */}
                <Text style={styles.label}>Vehicle Model Subtype</Text>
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
                        <Text
                          style={
                            isSelected ? styles.pillOptionTextActive : styles.pillOptionText
                          }
                        >
                          {getVehicleSubTypeName(vehicleType, sub)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Services Offered Selectors */}
                <Text style={styles.label}>Select Services to Deliver</Text>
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
                        <Text
                          style={
                            isSelected ? styles.pillOptionTextActive : styles.pillOptionText
                          }
                        >
                          {service}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Password Input */}
                <PremiumInput
                  key="signup-password"
                  icon={<Key size={20} />}
                  placeholder="Create Password"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                  rightElement={
                    <TouchableOpacity
                      style={styles.eyeButton}
                      onPress={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff size={20} color={Colors.mutedText} />
                      ) : (
                        <Eye size={20} color={Colors.mutedText} />
                      )}
                    </TouchableOpacity>
                  }
                />

                <TouchableOpacity
                  style={styles.btnPrimary}
                  onPress={handleSignup}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <ActivityIndicator color={Colors.white} />
                  ) : (
                    <Text style={styles.btnText}>Register Partner Account</Text>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: Spacing.md,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    marginVertical: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  brandContainer: {
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: Spacing.sm,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: Colors.text,
    textAlign: "center",
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 15,
    color: Colors.mutedText,
    textAlign: "center",
    marginTop: 4,
    fontWeight: "500",
  },
  errorBanner: {
    backgroundColor: "rgba(239, 68, 68, 0.15)",
    borderColor: Colors.danger,
    borderWidth: 1,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  errorText: {
    color: Colors.danger,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "600",
  },
  successBanner: {
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    borderColor: Colors.success,
    borderWidth: 1,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  successText: {
    color: Colors.success,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "600",
  },
  toggleContainer: {
    flexDirection: "row",
    marginBottom: Spacing.xl,
    borderRadius: Radius.md,
    backgroundColor: Colors.background,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderRadius: Radius.sm,
  },
  toggleText: {
    color: Colors.mutedText,
    fontWeight: "600",
    fontSize: 14,
  },
  activeBtn: {
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  activeText: {
    color: Colors.white,
    fontWeight: "700",
    fontSize: 14,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.md,
    height: 58,
  },
  inputContainerActive: {
    borderColor: Colors.primary,
  },
  input: {
    flex: 1,
    marginLeft: Spacing.sm,
    fontSize: 15,
    color: Colors.text,
    height: "100%",
  },
  passwordInput: {
    flex: 1,
    marginLeft: Spacing.sm,
    fontSize: 15,
    color: Colors.text,
    height: "100%",
  },
  eyeButton: {
    padding: Spacing.xs,
    justifyContent: "center",
    alignItems: "center",
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: Colors.mutedText,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  vehicleGrid: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  vehicleCard: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingVertical: Spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  vehicleCardActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  vehicleCardText: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.mutedText,
    marginTop: Spacing.xs,
  },
  vehicleCardTextActive: {
    color: Colors.white,
    fontWeight: "700",
  },
  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  pillOption: {
    backgroundColor: Colors.background,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.xl,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  pillOptionActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  pillOptionText: {
    color: Colors.mutedText,
    fontSize: 13,
    fontWeight: "600",
  },
  pillOptionTextActive: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: "700",
  },
  btnPrimary: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    marginTop: Spacing.md,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  btnText: {
    color: Colors.white,
    fontWeight: "700",
    fontSize: 16,
  },
  btnSecondary: {
    backgroundColor: "transparent",
    borderRadius: Radius.md,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: Spacing.xs,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  btnSecondaryText: {
    color: Colors.primary,
    fontWeight: "700",
    fontSize: 15,
  },
});
