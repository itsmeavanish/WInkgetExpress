import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Icon from "react-native-vector-icons/FontAwesome5";
import { FadeInView, FadeInUpView } from "./components/animations";
import api, { API_ENDPOINTS } from "../../config/api";

const CategoryPage = ({ navigation }) => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [imgError, setImgError] = useState({});
  const [headerImgError, setHeaderImgError] = useState(false);

  // Fallback categories if API fails
  const previousCategories = [
    {
      name: "Electronics",
      icon: "mobile-alt",
      // example dynamic icon URL (can be overridden per category)
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/001-gadgets.png",
      color: "#06B6D4",
      description: "Smartphones, laptops, gadgets and more",
      count: 36,
    },
    {
      name: "Fashion",
      icon: "tshirt",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/002-brand.png",
      color: "#EC4899",
      description: "Clothing, accessories, and style items",
      count: 28,
    },
    {
      name: "Home & Furniture",
      icon: "home",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/003-sofa.png",
      color: "#10B981",
      description: "Furniture, decor, and home essentials",
      count: 31,
    },
    {
      name: "Beauty & Personal Care",
      icon: "spa",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/004-nail.png",
      color: "#F59E0B",
      description: "Skincare, makeup, and personal care",
      count: 25,
    },
    {
      name: "Grocery & Essentials",
      icon: "shopping-basket",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/005-grocery.png",
      color: "#10B981",
      description: "Food, groceries, and daily essentials",
      count: 42,
    },
  ];

  const additionalCategories = [
    {
      name: "Contractor",
      icon: "tools",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/006-workers.png",
      color: "#3B82F6",
      description: "Construction, renovation, and repair services",
      count: 24,
    },
    {
      name: "Placement Service",
      icon: "user-tie",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/007-hiring.png",
      color: "#8B5CF6",
      description: "Job placement and recruitment services",
      count: 18,
    },
    {
      name: "Event Organisers",
      icon: "calendar-alt",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/008-organizer.png",
      color: "#F59E0B",
      description: "Wedding, party, and event planning services",
      count: 32,
    },
    {
      name: "Restaurants",
      icon: "utensils",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/009-cafe.png",
      color: "#EF4444",
      description: "Food delivery, dining, and catering services",
      count: 45,
    },
    {
      name: "Real Estate",
      icon: "home",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/010-real-state.png",
      color: "#10B981",
      description: "Property buying, selling, and rental services",
      count: 28,
    },
    {
      name: "Home Decor",
      icon: "couch",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/011-house-decoration.png",
      color: "#F97316",
      description: "Interior design and home decoration services",
      count: 21,
    },
    {
      name: "Automobile",
      icon: "car",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/012-electric-car.png",
      color: "#6366F1",
      description: "Car sales, service, and maintenance",
      count: 35,
    },
    {
      name: "Software & Website",
      icon: "laptop-code",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/010-real-state.png",
      color: "#06B6D4",
      description: "Web development and software solutions",
      count: 29,
    },
    {
      name: "Tour & Travels",
      icon: "suitcase-rolling",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/021-travel-and-tourism.png",
      color: "#84CC16",
      description: "Travel planning and tour services",
      count: 16,
    },
    {
      name: "Hotel",
      icon: "hotel",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/022-hotel.png",
      color: "#EC4899",
      description: "Accommodation and hospitality services",
      count: 22,
    },
    {
      name: "Packers & Movers",
      icon: "truck-moving",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/023-delivery.png",
      color: "#6B7280",
      description: "Moving and relocation services",
      count: 19,
    },
    {
      name: "Electricians",
      icon: "bolt",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/020-electrician.png",
      color: "#F59E0B",
      description: "Electrical installation and repair services",
      count: 31,
    },
    {
      name: "Plumbers",
      icon: "water",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/019-plumber.png",
      color: "#3B82F6",
      description: "Plumbing installation and repair services",
      count: 26,
    },
    {
      name: "Education & Training",
      icon: "chalkboard-teacher",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/018-training.png",
      color: "#8B5CF6",
      description: "Educational courses and training programs",
      count: 33,
    },
    {
      name: "Beauty & Wellness",
      icon: "spa",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/017-natural-product.png",
      color: "#EC4899",
      description: "Spa, salon, and wellness services",
      count: 27,
    },
    {
      name: "Medical & Healthcare",
      icon: "stethoscope",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/016-healthcare.png",
      color: "#EF4444",
      description: "Healthcare and medical services",
      count: 38,
    },
    {
      name: "Pet Services",
      icon: "paw",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/015-sitting.png",
      color: "#F59E0B",
      description: "Pet care, grooming, and veterinary services",
      count: 14,
    },
    {
      name: "Photography",
      icon: "camera-retro",
      iconUrl:
        "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/014-photography.png",
      color: "#6366F1",
      description: "Photography and videography services",
      count: 20,
    },
  ];

  const fallbackCategories = [...previousCategories, ...additionalCategories];

  const ICON_CDN_BASE =
    "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/";

  // Header icon (category heading icon) - falls back to Ionicons if image fails
  const HEADER_ICON_URL =
    "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/market-segment.png";

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      setLoading(true);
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
          icon: cat.icon, // Cloudinary URL from backend
          iconUrl: cat.icon, // For compatibility
          color: cat.color || getCategoryColor(cat.name),
          type: cat.type,
          description: cat.description || `${cat.name} services and businesses`,
          count: cat.count || 0,
        }));

        setCategories(backendCategories);
      }
    } catch (error) {
      console.error("Failed to load categories from API:", error);
      // Fallback to hardcoded categories if API fails
      setCategories(fallbackCategories);
    } finally {
      setLoading(false);
    }
  };

  const getCategoryColor = (categoryName) => {
    const colorMap = {
      Electronics: "#06B6D4",
      Fashion: "#EC4899",
      "Home & Furniture": "#10B981",
      "Beauty & Personal Care": "#F59E0B",
      "Grocery & Essentials": "#10B981",
      Contractor: "#3B82F6",
      "Placement Service": "#8B5CF6",
      "Event Organisers": "#F59E0B",
      Restaurants: "#EF4444",
      "Real Estate": "#10B981",
      "Home Decor": "#F97316",
      Automobile: "#6366F1",
      "Software & Website": "#06B6D4",
      "Tour & Travels": "#84CC16",
      Hotel: "#EC4899",
      "Packers & Movers": "#6B7280",
      Electricians: "#F59E0B",
      Plumbers: "#3B82F6",
      "Education & Training": "#8B5CF6",
      "Beauty & Wellness": "#EC4899",
      "Medical & Healthcare": "#EF4444",
      "Pet Services": "#F59E0B",
      Photography: "#6366F1",
    };
    return colorMap[categoryName] || "#3B82F6";
  };

  const getIconUrl = (category) => {
    // First check if category has an icon URL from backend (Cloudinary)
    if (
      category.icon &&
      (category.icon.startsWith("http://") ||
        category.icon.startsWith("https://"))
    ) {
      return category.icon;
    }
    if (category.iconUrl) return category.iconUrl;
    // fallback: try to build a filename-safe slug from name
    const slug = category.name
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    return `${ICON_CDN_BASE}${slug}.png`;
  };

  const handleCategoryPress = (category) => {
    navigation.navigate("CategoryBusinessList", { category: category.name });
  };

  const renderCategoryCard = (category, index) => (
    <FadeInUpView delay={index * 100} key={category.name}>
      <TouchableOpacity
        style={styles.categoryCard}
        onPress={() => handleCategoryPress(category)}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={["#FFFFFF", "#F8FAFF"]}
          style={styles.cardGradient}
        >
          <View style={styles.cardContent}>
            <View
              style={[
                styles.iconContainer,
                { backgroundColor: `${category.color}20` },
              ]}
            >
              {!imgError[category.name] ? (
                <Image
                  source={{ uri: getIconUrl(category) }}
                  style={styles.iconImage}
                  onError={() =>
                    setImgError((p) => ({ ...p, [category.name]: true }))
                  }
                />
              ) : (
                <Icon name={category.icon} size={24} color={category.color} />
              )}
            </View>
            <View style={styles.textContainer}>
              <Text style={styles.categoryName}>{category.name}</Text>
              <Text style={styles.categoryDescription}>
                {category.description}
              </Text>
            </View>
            <Icon name="chevron-right" size={16} color="#6B7280" />
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </FadeInUpView>
  );

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={["#0056B3", "#66B2FF"]} // darker blue to lighter blue
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <View style={styles.headerContent}>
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
          <Text style={styles.headerTitle}>Categories</Text>
          <Text style={styles.headerSubtitle}>
            Explore all {loading ? "..." : categories.length} business
            categories
          </Text>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        <FadeInView>
          <Text style={styles.sectionTitle}>Browse by Category</Text>
        </FadeInView>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#0056B3" />
            <Text style={styles.loadingText}>Loading categories...</Text>
          </View>
        ) : (
          <View style={styles.categoriesList}>
            {categories.map((category, index) =>
              renderCategoryCard(category, index)
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFF",
  },
  headerGradient: {
    paddingTop: 60,
    paddingBottom: 30,
    paddingHorizontal: 20,
  },
  headerContent: {
    alignItems: "center",
  },
  logoContainer: {
    width: 60,
    height: 60,
    borderRadius: 50,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    shadowColor: "#000",
    backgroundColor: "#FFFFFF", // color: "#",
    // shadowColor: "#000",
    // shadowOffset: { width: 0, height: 4 },
    // shadowOpacity: 0.1,
    // shadowRadius: 8,
    // elevation: 6,
  },
  headerIcon: {
    width: 54,
    height: 54,
    resizeMode: "contain",
    // tintColor: '#FFFFFF',
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: 8,
    fontFamily: "Inter",
    textAlign: "center", // optional — center aligns the title
    textShadowColor: "rgba(0, 0, 0, 0.25)", // subtle black shadow
    textShadowOffset: { width: 2, height: 3 }, // slight offset for depth
    textShadowRadius: 6, // softens the shadow
    letterSpacing: 1, // improves readability
  },
  headerSubtitle: {
    fontSize: 16,
    color: "#FFFFFF", // light gray for subtitle
    textAlign: "center",
    fontFamily: "Inter",
    fontWeight: "500", // slightly lighter than title
    textShadowColor: "rgba(0, 0, 0, 0.2)", // subtle shadow
    textShadowOffset: { width: 1, height: 2 },
    textShadowRadius: 4,
    letterSpacing: 0.5, // improves readability
  },

  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 100,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 20,
    fontFamily: "Inter",
  },
  categoriesList: {
    gap: 16,
  },
  categoryCard: {
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  cardGradient: {
    padding: 20,
  },
  cardContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  iconImage: {
    width: 35,
    height: 35,
    resizeMode: "contain",
  },
  textContainer: {
    flex: 1,
  },
  categoryName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
    fontFamily: "Inter",
  },
  categoryDescription: {
    fontSize: 14,
    color: "#6B7280",
    fontFamily: "Inter",
    marginBottom: 4,
  },
  businessCount: {
    fontSize: 12,
    color: "#3B82F6",
    fontWeight: "600",
    fontFamily: "Inter",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: "#6B7280",
    fontWeight: "500",
  },
});

export default CategoryPage;
