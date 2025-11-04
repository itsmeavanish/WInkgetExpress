import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Dimensions,
  Image,
} from "react-native";
import { Card, Title, Paragraph, Button } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../context/AuthContext";
import { rawCategories } from "../../utils/categories";
import api, { API_ENDPOINTS } from "../../config/api";
import { testAPIConnection, testVendorAPI } from "../../utils/networkTest";
import HeaderSection from "./components/HeaderSection";
import PromotionalBanner from "./components/PromotionalBanner";
import CategoryGrid from "./components/CategoryGrid";
import { FadeInView, FadeInUpView } from "./components/animations";
import FeaturedBusinesses from "./components/FeaturedBusinesses";
import JustdialBanner from "./components/JustdialBanner";
import ServiceIcons from "./components/ServiceIcons";
import FestivalBanner from "./components/FestivalBanner";
import QuickLinksSection from "./components/QuickLinksSection";
import TrendingServicesSection from "./components/TrendingServicesSection";
import DealsSection from "./components/DealsSection";
import AdvertiseSection from "./components/AdvertiseSection";
import HomeServicesSection from "./components/HomeServicesSection";
import TrendingSearchesSection from "./components/TrendingSearchesSection";
import PremiumServicesSection from "./components/PremiumServicesSection";

const { width, height } = Dimensions.get("window");

const DashboardScreen = ({ navigation }) => {
  const { user, isAuthenticated } = useAuth();
  const [categories, setCategories] = useState([]);
  const [searchValue, setSearchValue] = useState("");
  const [headerImgError, setHeaderImgError] = useState(false);

  const HEADER_ICON_URL =
    "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/application.png";

  useEffect(() => {
    loadCategories();
    runAPITests();
  }, []);

  const runAPITests = async () => {
    console.log("🧪 Running API connection tests...");
    const healthResult = await testAPIConnection();
    const vendorResult = await testVendorAPI("Electronics");
    console.log("📊 Test Results:", {
      health: healthResult.success,
      vendor: vendorResult.success,
    });
  };

  const loadCategories = async () => {
    try {
      // Fetch business categories from backend
      const response = await api.get(API_ENDPOINTS.CATEGORIES.PUBLIC, {
        params: { type: "business" },
      });
      
      if (response.data && response.data.categories) {
        // Map backend categories to frontend format
        const backendCategories = response.data.categories.map((cat) => ({
          _id: cat._id,
          name: cat.name,
          slug: cat.slug,
          icon: cat.icon, // This is the Cloudinary URL from backend
          iconUrl: cat.icon, // For CategoryGrid compatibility
          color: cat.color || "",
          type: cat.type,
        }));
        
        setCategories(backendCategories);
      }
    } catch (error) {
      console.error("Failed to load categories from API:", error);
      // Fallback to hardcoded categories if API fails
      const previousCategories = [
        { name: "Electronics", icon: "mobile-alt" },
        { name: "Fashion", icon: "tshirt" },
        { name: "Home & Furniture", icon: "home" },
        { name: "Beauty & Personal Care", icon: "spa" },
        { name: "Grocery & Essentials", icon: "shopping-basket" },
      ];

      const additionalCategories = [
        { name: "Contractor", icon: "tools" },
        { name: "Placement Service", icon: "user-tie" },
        { name: "Event Organisers", icon: "calendar-alt" },
        { name: "Restaurants", icon: "utensils" },
        { name: "Real Estate", icon: "home" },
        { name: "Home Decor", icon: "couch" },
        { name: "Automobile", icon: "car" },
        { name: "Software & Website", icon: "laptop-code" },
        { name: "Tour & Travels", icon: "suitcase-rolling" },
        { name: "Hotel", icon: "hotel" },
        { name: "Packers & Movers", icon: "truck-moving" },
        { name: "Electricians", icon: "bolt" },
        { name: "Plumbers", icon: "water" },
        { name: "Education & Training", icon: "chalkboard-teacher" },
        { name: "Beauty & Wellness", icon: "spa" },
        { name: "Medical & Healthcare", icon: "stethoscope" },
        { name: "Pet Services", icon: "paw" },
        { name: "Photography", icon: "camera-retro" },
      ];

      const enhancedCategories = [...previousCategories, ...additionalCategories];
      setCategories(enhancedCategories);
    }
  };

  const handleCategoryPress = (category) => {
    navigation.navigate("CategoryBusinessList", { category: category.name });
  };

  const handleSearchChange = (text) => setSearchValue(text);

  const handleSearchPress = (query) => {
    const q = (query || "").trim().toLowerCase();
    if (!q) {
      navigation.navigate("CategoryPage");
      return;
    }

    const exact = categories.find((c) => c.name.toLowerCase() === q);
    if (exact) {
      navigation.navigate("CategoryBusinessList", { category: exact.name });
      return;
    }

    const partial = categories.find((c) => c.name.toLowerCase().includes(q));
    if (partial) {
      navigation.navigate("CategoryBusinessList", { category: partial.name });
      return;
    }

    navigation.navigate("CategoryPage");
  };

  const handleFilterPress = () => console.log("Filter pressed");
  const handleNotificationPress = () => console.log("Notifications pressed");
  const handleBannerPress = (banner) => console.log("Banner pressed:", banner);

  const handleQuickLinkPress = (link) => {
    console.log("Quick link pressed:", link);
    navigation.navigate("SearchResults", {
      query: link.name,
      category: link.name,
    });
  };

  const handleTrendingServicePress = (service) => {
    console.log("Trending service pressed:", service);
    navigation.navigate("VendorStore", {
      vendorId: service.id,
      vendorName: service.name,
      vendor: service,
    });
  };

  const handleTrendingViewAllPress = () =>
    navigation.navigate("TrendingServices");

  const handleDealPress = (deal) => {
    console.log("Deal pressed:", deal);
    navigation.navigate("DealDetails", { dealId: deal.id, deal });
  };

  const handleDealsViewAllPress = () => navigation.navigate("AllDeals");
  const handleAdvertisePress = () =>
    navigation.navigate("BusinessRegistration");

  const handleHomeServicePress = (service) => {
    console.log("Home service pressed:", service);
    navigation.navigate("CategoryBusinessList", {
      category: service.name,
    });
  };

  const handleTrendingSearchPress = (search) => {
    console.log("Trending search pressed:", search);
    navigation.navigate("SearchResults", {
      query: search.name,
      category: search.name,
    });
  };

  const handlePremiumServicePress = (service) => {
    console.log("Premium service pressed:", service);
    navigation.navigate("CategoryBusinessList", {
      category: service.name,
    });
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 20 }}
    >
      <FadeInView>
        <HeaderSection
          searchValue={searchValue}
          onSearchChange={handleSearchChange}
          onSearchPress={handleSearchPress}
          onFilterPress={handleFilterPress}
          onNotificationPress={handleNotificationPress}
        />
      </FadeInView>

      <View style={styles.content}>
        <FadeInUpView delay={80}>
          <PromotionalBanner onBannerPress={handleBannerPress} />
        </FadeInUpView>

        <FadeInUpView delay={140}>
          <View style={styles.categoriesSection}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <View style={styles.logoContainer}>
                  {!headerImgError ? (
                    <Image
                      source={{ uri: HEADER_ICON_URL }}
                      style={styles.headerIcon}
                      onError={() => setHeaderImgError(true)}
                    />
                  ) : (
                    <Ionicons name="business" size={40} color="#FFFFFF" />
                  )}
                </View>
                <Text style={styles.sectionTitle}>Business Categories</Text>
              </View>
            </View>
            <CategoryGrid
              categories={categories}
              onPressCategory={handleCategoryPress}
            />
          </View>
        </FadeInUpView>

        {/* Justdial Banner */}

        {/* Featured Businesses (Marketplace) - render only when authenticated to avoid 401 */}
        {isAuthenticated ? (
          <FadeInUpView delay={180}>
            <FeaturedBusinesses
              onPressViewAll={() => navigation.navigate("CategoryPage")}
              onPressItem={(vendor) =>
                navigation.navigate("VendorStore", {
                  vendorId: vendor.id,
                  vendorName: vendor.shopName || vendor.storeName || vendor.name,
                  vendor,
                })
              }
            />
          </FadeInUpView>
        ) : null}

        {/* Service Icons */}
        {/* <FadeInUpView delay={200}>
          <ServiceIcons
            onServicePress={(service) =>
              console.log("Service pressed:", service)
            }
          />
        </FadeInUpView> */}

        {/* Festival Banner */}
        <FadeInUpView delay={220}>
          <FestivalBanner
            onPress={() =>
              navigation.navigate("CategoryBusinessList", {
                category: "Event Organisers",
              })
            }
          />
        </FadeInUpView>

        {/* Our Premium Services Section */}
        <FadeInUpView delay={240}>
          <PremiumServicesSection onPressService={handlePremiumServicePress} />
        </FadeInUpView>

        {/* Quick Links */}
        <FadeInUpView delay={260}>
          <QuickLinksSection onPressLink={handleQuickLinkPress} />
        </FadeInUpView>

        {/* Justdial Banner - Business Listing */}
        <FadeInUpView delay={280}>
          <JustdialBanner
            onPress={() => {
              handleAdvertisePress();
            }}
          />
        </FadeInUpView>

        {/* HOME SERVICES Section */}
        <FadeInUpView delay={300}>
          <HomeServicesSection onPressService={handleHomeServicePress} />
        </FadeInUpView>

        {/* Trending Searches Near You Section */}
        <FadeInUpView delay={320}>
          <TrendingSearchesSection onPressSearch={handleTrendingSearchPress} />
        </FadeInUpView>

        {/* Trending Services */}
        {/* <FadeInUpView delay={260}>
          <TrendingServicesSection
            onPressService={handleTrendingServicePress}
            onPressViewAll={handleTrendingViewAllPress}
          />
        </FadeInUpView> */}

        {/* Deals Section */}
        {/* <FadeInUpView delay={280}>
          <DealsSection
            onPressDeal={handleDealPress}
            onPressViewAll={handleDealsViewAllPress}
          />
        </FadeInUpView> */}

        {/* Advertise Section */}
        {/* <FadeInUpView delay={300}>
          <AdvertiseSection onPressAdvertise={handleAdvertisePress} />
        </FadeInUpView> */}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { padding: 15 },
  categoriesSection: { marginBottom: 8 },
  sectionHeader: { marginBottom:4, paddingHorizontal: 4 },
  sectionTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 2,
  },
  logoContainer: {
    width: 35,
    height: 35,
    borderRadius: 50,
    backgroundColor: "#E5E7EB",
    justifyContent: "center",
    alignItems: "center",
  },
  headerIcon: {
    width: 24,
    height: 24,
    resizeMode: "contain",
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#1F2937",
    marginLeft: 12,
    fontFamily: "Inter",
    textShadowColor: "rgba(0, 0, 0, 0.25)",
    textShadowOffset: { width: 2, height: 3 },
    textShadowRadius: 6,
    letterSpacing: 1,
  },
});

export default DashboardScreen;
