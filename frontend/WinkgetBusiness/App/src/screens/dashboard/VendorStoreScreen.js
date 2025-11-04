import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  Linking,
  FlatList,
  Dimensions,
  Modal,
  Pressable,
  Share,
  Platform,
} from "react-native";
import { Card, Title, Paragraph, Button } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import api, { API_ENDPOINTS } from "../../config/api";
import { useFocusEffect } from "@react-navigation/native";

const VendorStoreScreen = ({ route, navigation }) => {
  const {
    vendorId,
    vendorName,
    vendor: initialVendor,
    activeTab: initialActiveTab,
  } = route.params || {};
  const [vendor, setVendor] = useState(initialVendor);
  const [loading, setLoading] = useState(!initialVendor);
  const [products, setProducts] = useState([]);
  const [activeTab, setActiveTab] = useState(initialActiveTab || "Posts");
  const [activeSubTab, setActiveSubTab] = useState("About");
  const [selectedPost, setSelectedPost] = useState(null);

  useEffect(() => {
    if (!initialVendor) {
      loadVendorDetails();
    }
    loadVendorProducts();
  }, [vendorId]);

  // Reset to Posts tab and refresh vendor data whenever this screen gains focus
  useFocusEffect(
    React.useCallback(() => {
      setActiveTab("Posts");
      // Refresh vendor data to get latest business posts
      if (vendorId) {
        loadVendorDetails();
      }
    }, [vendorId])
  );

  const loadVendorDetails = async () => {
    try {
      setLoading(true);
      console.log("🏪 Loading vendor details for:", vendorId);

      const response = await api.get(
        `${API_ENDPOINTS.VENDORS.DETAILS}/${vendorId}`
      );

      // Support multiple response shapes from API layers
      // Axios wraps response in .data property
      let vendorData = null;

      // Handle axios response structure
      if (response?.data) {
        // Check if response.data is the vendor object directly
        if (
          response.data._id ||
          response.data.shopName ||
          response.data.storeName
        ) {
          vendorData = response.data;
        }
        // Check if response.data has a vendor property
        else if (response.data.vendor) {
          vendorData = response.data.vendor;
        }
        // Check if response.data has success and vendor
        else if (response.data.success && response.data.vendor) {
          vendorData = response.data.vendor;
        }
      }

      // Fallback: check if response itself is the vendor
      if (
        !vendorData &&
        (response?._id || response?.shopName || response?.storeName)
      ) {
        vendorData = response;
      }

      if (vendorData) {
        console.log("✅ Vendor data loaded successfully");
        console.log(
          "📸 Business Posts count:",
          vendorData.businessPosts?.length || 0
        );
        console.log("📸 Business Posts:", vendorData.businessPosts);

        // Ensure businessPosts is always an array
        if (!Array.isArray(vendorData.businessPosts)) {
          vendorData.businessPosts = [];
        }

        // Sort posts by createdAt (newest first)
        vendorData.businessPosts.sort((a, b) => {
          const dateA = a.createdAt ? new Date(a.createdAt) : new Date(0);
          const dateB = b.createdAt ? new Date(b.createdAt) : new Date(0);
          return dateB - dateA;
        });

        setVendor(vendorData);
      } else {
        console.error("❌ No vendor data found in response");
        Alert.alert("Error", "Failed to load vendor details");
      }
    } catch (error) {
      console.error("❌ Error loading vendor details:", error);
      console.error("❌ Error response:", error.response?.data);
      Alert.alert("Error", "Failed to load vendor details");
    } finally {
      setLoading(false);
    }
  };

  const loadVendorProducts = async () => {
    try {
      console.log("📦 Loading vendor products...");
      // This would be a separate API endpoint for vendor products
      // For now, we'll use sample data
      const sampleProducts = [
        {
          id: "1",
          name: "Sample Product 1",
          price: 299,
          image: null,
          description: "High quality product from this vendor",
        },
        {
          id: "2",
          name: "Sample Product 2",
          price: 499,
          image: null,
          description: "Another great product",
        },
      ];
      setProducts(sampleProducts);
    } catch (error) {
      console.error("❌ Error loading products:", error);
    }
  };

  const getCategoryIcon = (category) => {
    const iconMap = {
      Electronics: "phone-portrait",
      Fashion: "shirt",
      "Home & Furniture": "home",
      "Beauty & Personal Care": "sparkles",
      "Grocery & Essentials": "basket",
    };
    return iconMap[category] || "business";
  };

  const getCategoryColor = (category) => {
    const colorMap = {
      Electronics: "#007BFF",
      Fashion: "#E91E63",
      "Home & Furniture": "#4CAF50",
      "Beauty & Personal Care": "#FF9800",
      "Grocery & Essentials": "#9C27B0",
    };
    return colorMap[category] || "#007BFF";
  };

  const handleCallVendor = () => {
    if (vendor?.businessContact) {
      Alert.alert(
        "Call Vendor",
        `Call ${vendor.shopName || vendorName} at ${vendor.businessContact}?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Call",
            onPress: () => {
              Linking.openURL(`tel:${vendor.businessContact}`);
            },
          },
        ]
      );
    } else {
      Alert.alert(
        "No Contact",
        "Contact information not available for this vendor."
      );
    }
  };

  const handleEmailVendor = () => {
    if (vendor?.businessEmail) {
      Linking.openURL(`mailto:${vendor.businessEmail}`);
    } else {
      Alert.alert(
        "No Email",
        "Email information not available for this vendor."
      );
    }
  };

  const handleOpenLocation = () => {
    if (vendor?.businessAddress) {
      const address =
        vendor.businessAddress.street && vendor.businessAddress.city
          ? `${vendor.businessAddress.street}, ${vendor.businessAddress.city}`
          : vendor.businessAddress.city || "Deoria";

      const mapsUrl = `https://maps.google.com/?q=${encodeURIComponent(
        address
      )}`;
      Linking.openURL(mapsUrl).catch(() => {
        Alert.alert("Error", "Could not open maps application");
      });
    } else {
      Alert.alert(
        "No Address",
        "Address information not available for this vendor."
      );
    }
  };

  const handleOpenWebsite = () => {
    if (vendor?.website) {
      Linking.openURL(vendor.website);
    } else {
      Alert.alert("No Website", "Website not available for this vendor.");
    }
  };

  const handleViewReviews = () => {
    Alert.alert("Reviews", "Reviews feature will be implemented here");
  };

  const handleOpenQueries = () => {
    Alert.alert("Queries", "Queries feature will be implemented here");
  };

  const handleShareVendor = async () => {
    try {
      const vendorName = getVendorDisplayName();
      const vendorCategory = getVendorCategory();
      const address = formatAddress();
      const website = vendor?.website || "";

      // Create share message
      let shareMessage = `Check out ${vendorName}!\n\n`;
      shareMessage += `Category: ${vendorCategory}\n`;

      if (address && address !== "No address provided") {
        shareMessage += `Location: ${address}\n`;
      }

      if (vendor?.businessContact) {
        shareMessage += `Contact: ${vendor.businessContact}\n`;
      }

      if (website) {
        shareMessage += `Website: ${website}\n`;
      }

      shareMessage += `\nDiscover amazing products and services from ${vendorName}!`;

      // Optional: Add a deep link if available
      const url = vendor?.website || `winkget://vendor/${vendorId}`;

      // Configure share options based on platform
      const shareOptions = Platform.select({
        ios: {
          message: shareMessage,
          url: url,
        },
        android: {
          message: shareMessage + (url ? `\n${url}` : ""),
          title: `Share ${vendorName}`,
          subject: `Check out ${vendorName}`,
        },
      });

      const result = await Share.share(shareOptions);

      if (result.action === Share.sharedAction) {
        if (result.activityType) {
          // Shared with activity type of result.activityType
          console.log("Shared with activity type:", result.activityType);
        } else {
          // Shared
          console.log("Successfully shared vendor");
        }
      } else if (result.action === Share.dismissedAction) {
        // Dismissed
        console.log("Share dialog dismissed");
      }
    } catch (error) {
      console.error("Error sharing vendor:", error);
      Alert.alert(
        "Share Error",
        "Unable to share vendor information. Please try again."
      );
    }
  };

  const handleTabPress = (tabName) => {
    setActiveTab(tabName);
    if (tabName === "Posts") {
      // Posts tab content will be rendered by renderVendorPosts()
    } else if (tabName === "Marketplace") {
      // Navigate to MyStore screen for this vendor
      console.log("🏪 Navigating to MyStore with vendorId:", vendorId);
      console.log("🏪 Vendor name:", getVendorDisplayName());
      console.log("🏪 Vendor data:", vendor);

      navigation.navigate("MyStore", {
        vendorId: vendorId,
        vendorName: getVendorDisplayName(),
        businessName: getVendorDisplayName(), // Also pass as businessName for compatibility
        vendor: vendor,
      });
    } else if (tabName === "Website") {
      // Handle website redirection
      handleOpenWebsite();
    } else if (tabName === "Reviews") {
      // This will be handled by the reviews component
    }
  };

  const handleSocialMedia = (platform) => {
    const socialUrls = {
      whatsapp: `https://wa.me/${vendor?.businessContact || "1234567890"}`,
      facebook: `https://facebook.com/${vendor?.socialMedia?.facebook || ""}`,
      instagram: `https://instagram.com/${
        vendor?.socialMedia?.instagram || ""
      }`,
      linkedin: `https://linkedin.com/in/${
        vendor?.socialMedia?.linkedin || ""
      }`,
    };

    if (socialUrls[platform]) {
      Linking.openURL(socialUrls[platform]).catch(() => {
        Alert.alert("Error", `Could not open ${platform}`);
      });
    } else {
      Alert.alert(
        "Not Available",
        `${platform} link not available for this vendor`
      );
    }
  };

  const getVendorDisplayName = () => {
    const name =
      vendor?.shopName ||
      vendor?.storeName ||
      vendor?.name ||
      vendorName ||
      "Vendor Store";
    return name;
  };

  const getVendorDisplayNameShort = () => {
    const name =
      vendor?.shopName ||
      vendor?.storeName ||
      vendor?.name ||
      vendorName ||
      "Vendor Store";
    // Truncate very long names for header display
    return name.length > 20 ? name.substring(0, 20) + "..." : name;
  };

  const getVendorCategory = () => {
    return vendor?.businessCategory || "Business";
  };

  const getVendorRating = () => {
    // Return actual rating or generate a random one for demo
    if (vendor?.averageRating) {
      return vendor.averageRating.toFixed(1);
    }
    // Generate random rating between 3.5 and 5.0 for demo
    return (Math.random() * 1.5 + 3.5).toFixed(1);
  };

  const getVendorBannerImage = () => {
    // Prefer vendor's uploaded banner if present, otherwise use demo images based on category
    if (vendor && (vendor.profileBanner || vendor.profileBannerUrl)) {
      return vendor.profileBanner || vendor.profileBannerUrl;
    }

    // Different banner images based on business category
    const bannerImages = {
      Electronics:
        "https://images.unsplash.com/photo-1557804506-669a67965ba0?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      Fashion:
        "https://images.unsplash.com/photo-1441986300917-64674bd600d8?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      Restaurants:
        "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      "Beauty & Personal Care":
        "https://images.unsplash.com/photo-1560066984-138dadb4c035?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      "Home & Furniture":
        "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      "Grocery & Essentials":
        "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      Automobile:
        "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      "Medical & Healthcare":
        "https://images.unsplash.com/photo-1576091160399-112ba8d25d1f?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      "Education & Training":
        "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      "Real Estate":
        "https://images.unsplash.com/photo-1560518883-ce09059eeffa?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      "Sports & Fitness":
        "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      "Travel & Tourism":
        "https://images.unsplash.com/photo-1488646953014-85cb44e25828?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      Entertainment:
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      Technology:
        "https://images.unsplash.com/photo-1518709268805-4e9042af2176?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      "Finance & Banking":
        "https://images.unsplash.com/photo-1554224155-6726b3ff858f?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      "Legal Services":
        "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      Construction:
        "https://images.unsplash.com/photo-1504307651254-35680f356dfd?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      Agriculture:
        "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      "Pet Care":
        "https://images.unsplash.com/photo-1601758228041-f3b2795255f1?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      Photography:
        "https://images.unsplash.com/photo-1606983340126-99ab4feaa64a?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
    };
    return (
      bannerImages[getVendorCategory()] ||
      "https://images.unsplash.com/photo-1557804506-669a67965ba0?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80"
    );
  };

  const getVendorProfileImage = () => {
    // Prefer vendor uploaded ownerPic or businessProfilePic if available
    if (
      vendor &&
      (vendor.ownerPic || vendor.businessProfilePic || vendor.ownerPicUrl)
    ) {
      return vendor.ownerPic || vendor.businessProfilePic || vendor.ownerPicUrl;
    }

    // Different profile images based on business category
    const profileImages = {
      Electronics:
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      Fashion:
        "https://images.unsplash.com/photo-1494790108755-2616b612b786?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      Restaurants:
        "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      "Beauty & Personal Care":
        "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      "Home & Furniture":
        "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      "Grocery & Essentials":
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      Automobile:
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      "Medical & Healthcare":
        "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      "Education & Training":
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      "Real Estate":
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
    };
    return (
      profileImages[getVendorCategory()] ||
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80"
    );
  };

  const formatAddress = () => {
    if (!vendor?.businessAddress) {
      return "No address provided";
    }

    const { street, city, state, pincode } = vendor.businessAddress;
    const addressParts = [];

    if (street) addressParts.push(street);
    if (city) addressParts.push(city);
    if (state) addressParts.push(state);
    if (pincode) addressParts.push(pincode);

    return addressParts.join(", ") || "No address provided";
  };

  const getDemoPosts = () => {
    // Demo posts based on business category - easily editable for real posts
    const category = getVendorCategory();
    const vendorName = getVendorDisplayName();

    const demoPostsByCategory = {
      Electronics: [
        {
          id: 1,
          image:
            "https://images.unsplash.com/photo-1593640408182-31c70c8268f5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          title: "Latest Smartphone Collection",
          description:
            "Check out our newest smartphone models with amazing features!",
          date: "2024-01-20",
          likes: 24,
          comments: 8,
        },
        {
          id: 2,
          image:
            "https://images.unsplash.com/photo-1498049794561-7780e7231661?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          title: "Gaming Laptops Sale",
          description: "High-performance gaming laptops at unbeatable prices!",
          date: "2024-01-18",
          likes: 45,
          comments: 12,
        },
        {
          id: 3,
          image:
            "https://images.unsplash.com/photo-1542291026-7eec264c27ff?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          title: "Audio Equipment Showcase",
          description: "Premium headphones and speakers for music lovers.",
          date: "2024-01-15",
          likes: 32,
          comments: 6,
        },
      ],
      Fashion: [
        {
          id: 1,
          image:
            "https://images.unsplash.com/photo-1441986300917-64674bd600d8?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          title: "New Spring Collection",
          description:
            "Fresh styles for the new season! Shop our latest arrivals.",
          date: "2024-01-20",
          likes: 67,
          comments: 15,
        },
        {
          id: 2,
          image:
            "https://images.unsplash.com/photo-1469334031218-e382a71b716b?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          title: "Weekend Sale",
          description: "Up to 50% off on selected items. Limited time offer!",
          date: "2024-01-18",
          likes: 89,
          comments: 23,
        },
      ],
      Restaurants: [
        {
          id: 1,
          image:
            "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          title: "Chef's Special Today",
          description:
            "Try our signature dish - perfectly crafted with fresh ingredients.",
          date: "2024-01-20",
          likes: 56,
          comments: 18,
        },
        {
          id: 2,
          image:
            "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          title: "Weekend Brunch Menu",
          description:
            "Join us for a delightful brunch experience every weekend.",
          date: "2024-01-19",
          likes: 43,
          comments: 11,
        },
      ],
      "Beauty & Personal Care": [
        {
          id: 1,
          image:
            "https://images.unsplash.com/photo-1560066984-138dadb4c035?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          title: "Skincare Routine Tips",
          description:
            "Expert tips for healthy, glowing skin. Book your consultation!",
          date: "2024-01-20",
          likes: 78,
          comments: 19,
        },
        {
          id: 2,
          image:
            "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          title: "New Product Launch",
          description: "Introducing our latest beauty products. Available now!",
          date: "2024-01-18",
          likes: 65,
          comments: 14,
        },
      ],
      "Home & Furniture": [
        {
          id: 1,
          image:
            "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          title: "Modern Living Room Sets",
          description:
            "Transform your space with our contemporary furniture collection.",
          date: "2024-01-20",
          likes: 34,
          comments: 7,
        },
        {
          id: 2,
          image:
            "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          title: "Bedroom Makeover Ideas",
          description: "Create your dream bedroom with our design inspiration.",
          date: "2024-01-17",
          likes: 52,
          comments: 12,
        },
      ],
    };

    // Return demo posts for the category, or default posts if category not found
    return (
      demoPostsByCategory[category] || [
        {
          id: 1,
          image:
            "https://images.unsplash.com/photo-1557804506-669a67965ba0?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          title: "Welcome to Our Business",
          description:
            "Thank you for choosing us! We're here to serve you better.",
          date: "2024-01-20",
          likes: 15,
          comments: 3,
        },
        {
          id: 2,
          image:
            "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          title: "Quality Service Promise",
          description:
            "We are committed to providing the best service to our customers.",
          date: "2024-01-18",
          likes: 28,
          comments: 5,
        },
      ]
    );
  };

  const renderAboutSection = () => {
    const aboutText = vendor?.aboutBusiness || getDemoAboutText();

    return (
      <View style={styles.aboutContainer}>
        <View style={styles.aboutHeader}>
          <View style={styles.sectionIconContainer}>
            <Ionicons name="information-circle" size={20} color="#8B5CF6" />
          </View>
          <Text style={styles.aboutTitle}>About {getVendorDisplayName()}</Text>
        </View>
        <View style={styles.aboutContent}>
          <Text style={styles.aboutText}>{aboutText}</Text>
          <View style={styles.aboutFeatures}>
            <View style={styles.aboutFeature}>
              <Ionicons name="checkmark-circle" size={16} color="#10B981" />
              <Text style={styles.aboutFeatureText}>Verified Business</Text>
            </View>
            <View style={styles.aboutFeature}>
              <Ionicons name="time" size={16} color="#10B981" />
              <Text style={styles.aboutFeatureText}>24/7 Available</Text>
            </View>
            <View style={styles.aboutFeature}>
              <Ionicons name="star" size={16} color="#10B981" />
              <Text style={styles.aboutFeatureText}>High Quality Service</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderServicesSection = () => {
    const services = getDemoServices();

    return (
      <View style={styles.servicesContainer}>
        <View style={styles.servicesHeader}>
          <View style={styles.sectionIconContainer}>
            <Ionicons name="construct" size={20} color="#8B5CF6" />
          </View>
          <Text style={styles.servicesTitle}>Our Services</Text>
        </View>
        <View style={styles.servicesContent}>
          {services.map((service, index) => (
            <View key={index} style={styles.serviceItem}>
              <View style={styles.serviceBulletContainer}>
                <Text style={styles.serviceBulletNumber}>{index + 1}</Text>
              </View>
              <View style={styles.serviceDetails}>
                <Text style={styles.serviceName}>{service.name}</Text>
                <Text style={styles.serviceDescription}>
                  {service.description}
                </Text>
                <Text style={styles.servicePrice}>{service.price}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderReviewsSection = () => {
    return renderDemoReviews();
  };

  const getDemoAboutText = () => {
    const category = getVendorCategory();
    const vendorName = getVendorDisplayName();

    const aboutTextsByCategory = {
      Electronics: `Welcome to ${vendorName}, your trusted electronics partner! We specialize in providing high-quality electronic devices, gadgets, and accessories. With years of experience in the industry, we offer the latest technology products at competitive prices. Our team is dedicated to helping you find the perfect electronic solutions for your needs.`,
      Fashion: `At ${vendorName}, we believe fashion is a form of self-expression. We offer trendy, stylish clothing and accessories for every occasion. Our carefully curated collection features the latest fashion trends while maintaining quality and affordability. We're committed to helping you look and feel your best.`,
      Restaurants: `${vendorName} is more than just a restaurant - it's a culinary experience. We serve delicious, authentic dishes made with fresh, locally-sourced ingredients. Our chefs bring years of expertise to create memorable dining experiences. Whether you're dining in or ordering takeout, we promise exceptional taste and service.`,
      "Beauty & Personal Care": `${vendorName} is your destination for beauty and wellness. We offer premium beauty products, skincare solutions, and personal care items. Our knowledgeable staff provides expert advice to help you achieve your beauty goals. We believe everyone deserves to feel confident and beautiful.`,
      "Home & Furniture": `Transform your living space with ${vendorName}'s exquisite furniture collection. We offer modern, stylish furniture for every room in your home. Our pieces combine functionality with aesthetic appeal, creating comfortable and beautiful living environments. Quality craftsmanship and customer satisfaction are our top priorities.`,
      "Grocery & Essentials": `${vendorName} is your neighborhood grocery store, providing fresh produce, daily essentials, and household items. We source the finest products to ensure quality and freshness. Our friendly staff and convenient location make shopping a pleasant experience. We're committed to serving our community with excellence.`,
    };

    return (
      aboutTextsByCategory[category] ||
      `Welcome to ${vendorName}! We are a dedicated business committed to providing excellent products and services to our valued customers. With a focus on quality, customer satisfaction, and innovation, we strive to exceed expectations in everything we do. Thank you for choosing us!`
    );
  };

  const getDemoServices = () => {
    const category = getVendorCategory();

    const servicesByCategory = {
      Electronics: [
        {
          name: "Device Repair",
          description:
            "Professional repair services for smartphones, laptops, and tablets",
          price: "Starting from ₹500",
          icon: "build",
        },
        {
          name: "Technical Support",
          description: "Expert technical assistance and troubleshooting",
          price: "₹200/hour",
          icon: "headset",
        },
        {
          name: "Product Installation",
          description: "Professional installation of electronic devices",
          price: "₹300/service",
          icon: "settings",
        },
        {
          name: "Warranty Service",
          description: "Comprehensive warranty and after-sales support",
          price: "Free",
          icon: "shield-checkmark",
        },
      ],
      Fashion: [
        {
          name: "Personal Styling",
          description: "Professional styling consultation and wardrobe advice",
          price: "₹1000/session",
          icon: "person",
        },
        {
          name: "Custom Tailoring",
          description: "Bespoke clothing tailored to your measurements",
          price: "Starting from ₹2000",
          icon: "cut",
        },
        {
          name: "Fashion Consultation",
          description: "Expert advice on trends and styling",
          price: "₹500/session",
          icon: "chatbubble",
        },
        {
          name: "Alteration Services",
          description: "Professional clothing alterations and adjustments",
          price: "Starting from ₹200",
          icon: "construct",
        },
      ],
      Restaurants: [
        {
          name: "Dine-in Service",
          description: "Comfortable dining experience with full service",
          price: "Menu prices",
          icon: "restaurant",
        },
        {
          name: "Takeaway Orders",
          description: "Quick and convenient takeaway service",
          price: "Menu prices",
          icon: "bag",
        },
        {
          name: "Catering Services",
          description: "Professional catering for events and parties",
          price: "₹500/person",
          icon: "people",
        },
        {
          name: "Home Delivery",
          description: "Fast and reliable home delivery service",
          price: "₹50 delivery charge",
          icon: "car",
        },
      ],
      "Beauty & Personal Care": [
        {
          name: "Skincare Consultation",
          description: "Personalized skincare advice and treatment plans",
          price: "₹800/session",
          icon: "flower",
        },
        {
          name: "Beauty Treatments",
          description: "Professional beauty and wellness treatments",
          price: "Starting from ₹1000",
          icon: "sparkles",
        },
        {
          name: "Product Recommendations",
          description: "Expert product recommendations for your needs",
          price: "Free consultation",
          icon: "thumbs-up",
        },
        {
          name: "Home Services",
          description: "Beauty services at your convenience",
          price: "₹200 extra",
          icon: "home",
        },
      ],
      "Home & Furniture": [
        {
          name: "Interior Design",
          description: "Professional interior design consultation",
          price: "₹2000/room",
          icon: "color-palette",
        },
        {
          name: "Furniture Assembly",
          description: "Professional furniture assembly and setup",
          price: "₹500/item",
          icon: "construct",
        },
        {
          name: "Home Delivery",
          description: "Safe and secure furniture delivery",
          price: "₹300 delivery",
          icon: "car",
        },
        {
          name: "Maintenance Service",
          description: "Furniture repair and maintenance services",
          price: "Starting from ₹400",
          icon: "build",
        },
      ],
      "Grocery & Essentials": [
        {
          name: "Home Delivery",
          description: "Fresh groceries delivered to your doorstep",
          price: "₹50 delivery charge",
          icon: "car",
        },
        {
          name: "Bulk Orders",
          description: "Special pricing for bulk and wholesale orders",
          price: "Contact for pricing",
          icon: "cube",
        },
        {
          name: "Fresh Produce",
          description: "Daily fresh fruits and vegetables",
          price: "Market rates",
          icon: "leaf",
        },
        {
          name: "Special Orders",
          description: "Custom orders for specific items",
          price: "As per availability",
          icon: "list",
        },
      ],
    };

    return (
      servicesByCategory[category] || [
        {
          name: "Consultation",
          description: "Professional consultation and advice",
          price: "₹500/session",
          icon: "chatbubble",
        },
        {
          name: "Custom Service",
          description: "Tailored solutions for your specific needs",
          price: "Contact for pricing",
          icon: "construct",
        },
        {
          name: "Support",
          description: "Ongoing customer support and assistance",
          price: "Free",
          icon: "headset",
        },
        {
          name: "Quality Assurance",
          description: "Quality guarantee on all our services",
          price: "Included",
          icon: "shield-checkmark",
        },
      ]
    );
  };

  const renderVendorPosts = () => {
    // Use real posts from backend if available, otherwise show demo posts
    const realPosts = vendor?.businessPosts || [];

    console.log("📸 Rendering posts. Total posts:", realPosts.length);
    console.log("📸 Posts data:", realPosts);

    // Transform backend posts to match the expected format
    const formattedRealPosts = realPosts
      .filter(
        (post) => post && (post.image || (typeof post === "string" && post))
      )
      .map((post) => {
        // Handle both new format (object with title, description, image) and old format (string)
        if (typeof post === "string") {
          return {
            id: `post-${Math.random()}`,
            image: post,
            title: "Business Post",
            description: "",
            date: "Recent",
            likes: 0,
            comments: 0,
          };
        }
        // New format: { title, description, image, createdAt, _id }
        return {
          id: post._id || `post-${Math.random()}`,
          image: post.image || "",
          title: post.title || "Business Post",
          description: post.description || "",
          date: post.createdAt
            ? new Date(post.createdAt).toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })
            : "Recent",
          likes: post.likes || 0,
          comments: post.comments || 0,
        };
      });

    const demoPosts = getDemoPosts();
    const postsToShow =
      formattedRealPosts.length > 0 ? formattedRealPosts : demoPosts;
    const isDemoMode = formattedRealPosts.length === 0;

    // Calculate square card size based on screen width
    const screenWidth = Dimensions.get("window").width;
    const containerPadding = 16;
    const gap = 12;
    const cardSize = Math.floor((screenWidth - containerPadding * 2 - gap) / 2);

    const renderPostCard = ({ item: post, index }) => {
      const postTitle = post.title || `Post ${index + 1}`;
      const postImage = post.image || "";
      const postDescription = post.description || "";
      const postDate = post.date || "Recent";
      const postLikes = post.likes || 0;
      const postComments = post.comments || 0;

      return (
        <TouchableOpacity
          style={[styles.postCard, { width: cardSize, height: cardSize }]}
          activeOpacity={0.8}
          onPress={() => {
            setSelectedPost({
              ...post,
              title: postTitle,
              image: postImage,
              description: postDescription,
              date: postDate,
              likes: postLikes,
              comments: postComments,
            });
          }}
        >
          <Image
            source={{ uri: postImage }}
            style={styles.postCardImage}
            resizeMode="cover"
            onError={() => {
              console.log("Error loading post image:", post);
            }}
          />
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.7)"]}
            style={styles.postCardGradient}
          >
            <View style={styles.postCardOverlay}>
              <Text style={styles.postCardTitle} numberOfLines={2}>
                {postTitle}
              </Text>
              <View style={styles.postCardFooter}>
                <View style={styles.postCardStats}>
                  <View style={styles.postStat}>
                    <Ionicons name="heart" size={12} color="#FFFFFF" />
                    <Text style={styles.postStatTextWhite}>{postLikes}</Text>
                  </View>
                  <View style={styles.postStat}>
                    <Ionicons name="chatbubble" size={12} color="#FFFFFF" />
                    <Text style={styles.postStatTextWhite}>{postComments}</Text>
                  </View>
                </View>
                <Text style={styles.postCardDate} numberOfLines={1}>
                  {postDate}
                </Text>
              </View>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      );
    };

    return (
      <View style={styles.postsContainer}>
        <View style={styles.postsHeader}>
          <View style={styles.sectionIconContainer}>
            <Ionicons name="images" size={20} color="#8B5CF6" />
          </View>
          <Text style={styles.postsTitle}>Business Posts</Text>
          <Text style={styles.postsCount}>({postsToShow.length})</Text>
          {isDemoMode && (
            <View style={styles.demoBadge}>
              <Text style={styles.demoBadgeText}>Demo</Text>
            </View>
          )}
        </View>

        {postsToShow.length > 0 ? (
          <FlatList
            data={postsToShow}
            renderItem={renderPostCard}
            keyExtractor={(item, index) => `post-${item.id || index}`}
            numColumns={2}
            scrollEnabled={false}
            contentContainerStyle={styles.postsGrid}
            columnWrapperStyle={styles.postsRow}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <View style={styles.noPostsContainer}>
            <Ionicons name="images-outline" size={48} color="#D1D5DB" />
            <Text style={styles.noPostsText}>
              No business posts available yet
            </Text>
            <Text style={styles.noPostsSubtext}>
              Check back later for updates from this vendor
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderPostModal = () => {
    if (!selectedPost) return null;

    const vendorName = getVendorDisplayName();
    const vendorProfilePic = getVendorProfileImage();

    return (
      <Modal
        visible={selectedPost !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedPost(null)}
      >
        <View style={styles.instagramModalOverlay}>
          <Pressable
            style={styles.instagramModalBackdrop}
            onPress={() => setSelectedPost(null)}
          />
          <View style={styles.instagramModalContent}>
            {/* Close Button */}
            <TouchableOpacity
              style={styles.instagramCloseButton}
              onPress={() => setSelectedPost(null)}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </TouchableOpacity>

            <ScrollView
              style={styles.instagramScrollView}
              showsVerticalScrollIndicator={false}
            >
              {/* Header - Profile Section */}
              <View style={styles.instagramHeader}>
                <View style={styles.instagramProfileSection}>
                  <Image
                    source={{ uri: vendorProfilePic }}
                    style={styles.instagramProfilePic}
                  />
                  <Text style={styles.instagramUsername}>{vendorName}</Text>
                </View>
                <TouchableOpacity>
                  <Ionicons
                    name="ellipsis-horizontal"
                    size={24}
                    color="#000000"
                  />
                </TouchableOpacity>
              </View>

              {/* Post Image */}
              <View style={styles.instagramImageContainer}>
                <Image
                  source={{ uri: selectedPost.image }}
                  style={styles.instagramImage}
                  resizeMode="cover"
                  onError={() => {
                    console.log("Error loading post image");
                  }}
                />
              </View>

              {/* Action Buttons */}
              <View style={styles.instagramActions}>
                <View style={styles.instagramActionLeft}>
                  <TouchableOpacity style={styles.instagramActionButton}>
                    <Ionicons name="heart-outline" size={28} color="#000000" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.instagramActionButton}>
                    <Ionicons
                      name="chatbubble-outline"
                      size={28}
                      color="#000000"
                    />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.instagramActionButton}>
                    <Ionicons
                      name="paper-plane-outline"
                      size={28}
                      color="#000000"
                    />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity>
                  <Ionicons name="bookmark-outline" size={28} color="#000000" />
                </TouchableOpacity>
              </View>

              {/* Likes Count */}
              <View style={styles.instagramLikesSection}>
                <Text style={styles.instagramLikesText}>
                  {selectedPost.likes || 0} likes
                </Text>
              </View>

              {/* Caption */}
              <View style={styles.instagramCaptionSection}>
                <Text style={styles.instagramCaption}>
                  <Text style={styles.instagramCaptionUsername}>
                    {vendorName}
                  </Text>{" "}
                  {selectedPost.description || selectedPost.title}
                </Text>
              </View>

              {/* Comments Count */}
              {selectedPost.comments > 0 && (
                <TouchableOpacity style={styles.instagramCommentsSection}>
                  <Text style={styles.instagramCommentsText}>
                    View all {selectedPost.comments} comments
                  </Text>
                </TouchableOpacity>
              )}

              {/* Date */}
              <View style={styles.instagramDateSection}>
                <Text style={styles.instagramDateText}>
                  {selectedPost.date || "Recent"}
                </Text>
              </View>
            </ScrollView>

            {/* Add Comment Input - Fixed at bottom */}
            <View style={styles.instagramCommentInputSection}>
              <View style={styles.instagramCommentInputContainer}>
                <Image
                  source={{ uri: vendorProfilePic }}
                  style={styles.instagramCommentInputAvatar}
                />
                <Text style={styles.instagramCommentInputPlaceholder}>
                  Add a comment...
                </Text>
              </View>
              <TouchableOpacity>
                <Text style={styles.instagramPostButton}>Post</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const renderDemoReviews = () => {
    const demoReviews = [
      {
        id: 1,
        customerName: "John Doe",
        rating: 5,
        date: "2024-01-15",
        comment:
          "Excellent service! Very professional and delivered on time. Highly recommended.",
        avatar: "JD",
      },
      {
        id: 2,
        customerName: "Sarah Wilson",
        rating: 4,
        date: "2024-01-10",
        comment:
          "Good quality products and fast delivery. Will definitely order again.",
        avatar: "SW",
      },
      {
        id: 3,
        customerName: "Mike Johnson",
        rating: 5,
        date: "2024-01-08",
        comment:
          "Outstanding customer service and great products. Very satisfied!",
        avatar: "MJ",
      },
      {
        id: 4,
        customerName: "Emily Brown",
        rating: 4,
        date: "2024-01-05",
        comment: "Good experience overall. Products were as described.",
        avatar: "EB",
      },
    ];

    return (
      <View style={styles.reviewsContainer}>
        <View style={styles.reviewsHeader}>
          <View style={styles.sectionIconContainer}>
            <Ionicons name="star" size={20} color="#8B5CF6" />
          </View>
          <Text style={styles.reviewsTitle}>Customer Reviews</Text>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          {demoReviews.map((review) => (
            <View key={review.id} style={styles.reviewItem}>
              <View style={styles.reviewHeader}>
                <View style={styles.reviewAvatar}>
                  <Text style={styles.reviewAvatarText}>{review.avatar}</Text>
                </View>
                <View style={styles.reviewInfo}>
                  <Text style={styles.reviewCustomerName}>
                    {review.customerName}
                  </Text>
                  <View style={styles.reviewRating}>
                    {[...Array(5)].map((_, index) => (
                      <Ionicons
                        key={index}
                        name={index < review.rating ? "star" : "star-outline"}
                        size={14}
                        color="#F59E0B"
                      />
                    ))}
                  </View>
                </View>
                <Text style={styles.reviewDate}>{review.date}</Text>
              </View>
              <Text style={styles.reviewComment}>{review.comment}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderWebsiteContent = () => {
    const websiteUrl = vendor?.website;

    return (
      <View style={styles.websiteContainer}>
        <View style={styles.websiteHeader}>
          <View style={styles.sectionIconContainer}>
            <Ionicons name="globe" size={20} color="#8B5CF6" />
          </View>
          <Text style={styles.websiteTitle}>Visit Our Website</Text>
        </View>

        {websiteUrl ? (
          <View style={styles.websiteContent}>
            <View style={styles.websiteCard}>
              <View style={styles.websiteIconContainer}>
                <Ionicons name="globe-outline" size={48} color="#8B5CF6" />
              </View>
              <Text style={styles.websiteName}>{getVendorDisplayName()}</Text>
              <Text style={styles.websiteUrl}>{websiteUrl}</Text>
              <Text style={styles.websiteDescription}>
                Visit our official website to explore more products, services,
                and information about our business.
              </Text>
              <TouchableOpacity
                style={styles.websiteButton}
                onPress={handleOpenWebsite}
                activeOpacity={0.8}
              >
                <Ionicons name="open-outline" size={20} color="#FFFFFF" />
                <Text style={styles.websiteButtonText}>Open Website</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.noWebsiteContainer}>
            <Ionicons name="globe-outline" size={64} color="#D1D5DB" />
            <Text style={styles.noWebsiteTitle}>No Website Available</Text>
            <Text style={styles.noWebsiteText}>
              This vendor hasn't provided a website link yet. Please contact
              them directly for more information.
            </Text>
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007BFF" />
        <Text style={styles.loadingText}>Loading vendor store...</Text>
      </View>
    );
  }

  if (!vendor) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle" size={64} color="#EF4444" />
        <Text style={styles.errorTitle}>Vendor Not Found</Text>
        <Text style={styles.errorText}>
          The vendor you're looking for doesn't exist.
        </Text>
        <Button mode="contained" onPress={() => navigation.goBack()}>
          Go Back
        </Button>
      </View>
    );
  }

  console.log("🎯 VendorStoreScreen rendering with vendor:", vendor);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollableContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Premium Header Design */}
        <View style={styles.headerContainer}>
          {/* Status Bar Spacer */}
          <View style={styles.statusBarSpacer} />

          {/* Top Navigation Bar */}
          <View style={styles.topNavigationBar}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={24} color="#8B5CF6" />
            </TouchableOpacity>

            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.headerActionButton}
                onPress={handleShareVendor}
                activeOpacity={0.7}
              >
                <Ionicons name="share-outline" size={20} color="#8B5CF6" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerActionButton}
                onPress={() => Alert.alert("More", "More options coming soon")}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="ellipsis-horizontal"
                  size={20}
                  color="#8B5CF6"
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Vendor Banner */}
          <View style={styles.vendorBannerContainer}>
            <Image
              source={{ uri: getVendorBannerImage() }}
              style={styles.vendorBanner}
              resizeMode="cover"
            />
            <View style={styles.bannerOverlay} />
          </View>

          {/* Main Header Content */}
          <View style={styles.mainHeaderContent}>
            <View style={styles.vendorProfileSection}>
              <View style={styles.vendorLogoContainer}>
                {vendor?.businessProfilePic ? (
                  <Image
                    source={{ uri: vendor.businessProfilePic }}
                    style={styles.vendorLogo}
                  />
                ) : (
                  // Demo profile image per vendor (varies by category for now)
                  <Image
                    source={{ uri: getVendorProfileImage() }}
                    style={styles.vendorLogo}
                  />
                )}
                <View style={styles.onlineIndicator} />
              </View>

              <View style={styles.vendorDetails}>
                <Text style={styles.vendorTitle} numberOfLines={3}>
                  {getVendorDisplayName()}
                </Text>

                <View style={styles.ratingAndStatusContainer}>
                  <View style={styles.ratingContainer}>
                    <Ionicons name="star" size={14} color="#F59E0B" />
                    <Text style={styles.ratingText}>
                      Rating : {getVendorRating()}
                    </Text>
                  </View>
                  <View style={styles.statusBadge}>
                    <Text style={styles.statusText}>Active</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* Location and Quick Info */}
          <View style={styles.locationAndInfoContainer}>
            <View style={styles.locationContainer}>
              <Ionicons name="location" size={16} color="#6B7280" />
              <Text style={styles.locationText} numberOfLines={2}>
                {formatAddress()}
              </Text>
            </View>

            <View style={styles.quickInfoContainer}>
              <View style={styles.quickInfoItem}>
                <Ionicons name="time" size={14} color="#6B7280" />
                <Text style={styles.quickInfoText}>24/7</Text>
              </View>
              <View style={styles.quickInfoItem}>
                <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                <Text style={styles.quickInfoText}>Verified</Text>
              </View>
            </View>
          </View>
        </View>
        {/* Visual Separator */}
        <View style={styles.headerSeparator} />

        {/* Enhanced Contact Action Bar */}
        <View style={styles.contactActionsContainer}>
          <TouchableOpacity
            style={styles.contactActionButton}
            onPress={handleCallVendor}
            activeOpacity={0.7}
          >
            <View style={styles.contactActionIconContainer}>
              <Ionicons name="call" size={20} color="#8B5CF6" />
            </View>
            <Text style={styles.contactActionLabel}>Call</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.contactActionButton}
            onPress={() => handleSocialMedia("whatsapp")}
            activeOpacity={0.7}
          >
            <View style={styles.contactActionIconContainer}>
              <Ionicons name="logo-whatsapp" size={20} color="#8B5CF6" />
            </View>
            <Text style={styles.contactActionLabel}>Whatsapp</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.contactActionButton}
            onPress={handleOpenLocation}
            activeOpacity={0.7}
          >
            <View style={styles.contactActionIconContainer}>
              <Ionicons name="location" size={20} color="#8B5CF6" />
            </View>
            <Text style={styles.contactActionLabel}>Location</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.contactActionButton}
            onPress={handleShareVendor}
            activeOpacity={0.7}
          >
            <View style={styles.contactActionIconContainer}>
              <Ionicons name="share-outline" size={20} color="#8B5CF6" />
            </View>
            <Text style={styles.contactActionLabel}>Share</Text>
          </TouchableOpacity>
        </View>

        {/* Visual Separator */}
        <View style={styles.sectionSeparator} />

        {/* Enhanced Navigation Tabs */}
        <View style={styles.navigationTabs}>
          <TouchableOpacity
            style={[
              styles.navTab,
              activeTab === "Posts" && styles.activeNavTab,
            ]}
            activeOpacity={0.7}
            onPress={() => handleTabPress("Posts")}
          >
            <Text
              style={[
                styles.navTabText,
                activeTab === "Posts" && styles.activeNavTabText,
              ]}
            >
              Posts
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.navTab,
              activeTab === "Marketplace" && styles.activeNavTab,
            ]}
            activeOpacity={0.7}
            onPress={() => handleTabPress("Marketplace")}
          >
            <Text
              style={[
                styles.navTabText,
                activeTab === "Marketplace" && styles.activeNavTabText,
              ]}
            >
              Marketplace
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.navTab,
              activeTab === "Website" && styles.activeNavTab,
            ]}
            activeOpacity={0.7}
            onPress={() => handleTabPress("Website")}
          >
            <Text
              style={[
                styles.navTabText,
                activeTab === "Website" && styles.activeNavTabText,
              ]}
            >
              Website
            </Text>
          </TouchableOpacity>
        </View>

        {/* Posts/Marketplace/Website Content - Show directly below tabs */}
        {activeTab === "Posts" && renderVendorPosts()}
        {activeTab === "Marketplace" && (
          <View style={styles.marketplaceContainer}>
            <View style={styles.emptyStateContainer}>
              <Ionicons name="storefront-outline" size={64} color="#D1D5DB" />
              <Text style={styles.emptyStateTitle}>
                Marketplace Coming Soon
              </Text>
              <Text style={styles.emptyStateText}>
                The marketplace feature will be available soon. You'll be able
                to browse and purchase products directly from vendors.
              </Text>
            </View>
          </View>
        )}
        {activeTab === "Website" && renderWebsiteContent()}

        {/* Visual Separator */}
        <View style={styles.sectionSeparator} />

        {/* About/Services Section */}
        <View style={styles.aboutServicesContainer}>
          <TouchableOpacity
            style={[
              styles.aboutServiceTab,
              activeSubTab === "About" && styles.activeAboutServiceTab,
            ]}
            activeOpacity={0.7}
            onPress={() => setActiveSubTab("About")}
          >
            <Text
              style={[
                styles.aboutServiceTabText,
                activeSubTab === "About" && styles.activeAboutServiceTabText,
              ]}
            >
              About
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.aboutServiceTab,
              activeSubTab === "Services" && styles.activeAboutServiceTab,
            ]}
            activeOpacity={0.7}
            onPress={() => setActiveSubTab("Services")}
          >
            <Text
              style={[
                styles.aboutServiceTabText,
                activeSubTab === "Services" && styles.activeAboutServiceTabText,
              ]}
            >
              Services
            </Text>
          </TouchableOpacity>
        </View>

        {/* About/Services Content - Show directly below tabs */}
        {activeSubTab === "About" && renderAboutSection()}
        {activeSubTab === "Services" && renderServicesSection()}

        {/* Visual Separator */}
        <View style={styles.contentSeparator} />

        {/* Reviews Section - Always visible after About/Services */}
        {renderReviewsSection()}
      </ScrollView>

      {/* Post Modal - Enlarged View */}
      {renderPostModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F9FC",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F9FC",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#6B7280",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 20,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#EF4444",
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 20,
  },
  // Premium Header Styles
  headerContainer: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  // Vendor Banner Styles
  vendorBannerContainer: {
    position: "relative",
    height: 140,
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#0f1724",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 6,
  },
  vendorBanner: {
    width: "100%",
    height: "100%",
  },
  bannerOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(15, 23, 42, 0.08)",
  },
  statusBarSpacer: {
    height: 44, // Status bar height
  },
  topNavigationBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EEF2FF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerActionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
    borderWidth: 1,
    borderColor: "#EEF2FF",
  },
  mainHeaderContent: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  vendorProfileSection: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  vendorLogoContainer: {
    position: "relative",
    marginRight: 16,
  },
  vendorLogo: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  vendorLogoPlaceholder: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#8B5CF6",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  vendorLogoText: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "bold",
  },
  onlineIndicator: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#10B981",
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  vendorDetails: {
    flex: 1,
    paddingTop: 4,
    minHeight: 70,
    justifyContent: "center",
    paddingRight: 16, // Add padding to prevent text from touching edge
  },
  vendorTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 6,
    fontFamily: "Inter",
    lineHeight: 28,
    flexWrap: "wrap",
  },
  vendorSubtitle: {
    fontSize: 15,
    color: "#6B7280",
    marginBottom: 8,
    fontWeight: "500",
  },
  ratingAndStatusContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  ratingText: {
    fontSize: 12,
    color: "#92400E",
    fontWeight: "600",
    marginLeft: 4,
  },
  statusBadge: {
    backgroundColor: "#D1FAE5",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    color: "#065F46",
    fontWeight: "600",
  },
  locationAndInfoContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 20,
    marginLeft: 20,
  },
  locationContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    marginRight: 16,
  },
  locationText: {
    fontSize: 13,
    color: "#6B7280",
    marginLeft: 6,
    flex: 1,
    lineHeight: 18,
  },
  quickInfoContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  quickInfoItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginLeft: 6,
  },
  quickInfoText: {
    fontSize: 11,
    color: "#6B7280",
    fontWeight: "500",
    marginLeft: 4,
  },
  // Visual Separators
  headerSeparator: {
    height: 8,
    backgroundColor: "#F8FAFC",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  sectionSeparator: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginHorizontal: 20,
  },
  contentSeparator: {
    height: 1,
    backgroundColor: "#E5E7EB",
  },
  // Enhanced Contact Action Bar
  contactActionsContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingHorizontal: 20,
    paddingVertical: 5,
    backgroundColor: "#FBFBFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  contactActionButton: {
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    minWidth: 60,
  },
  contactActionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#EEF2FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
    borderWidth: 1,
    borderColor: "#E8EDF8",
  },
  contactActionLabel: {
    fontSize: 12,
    color: "#4F46E5",
    fontWeight: "500",
    textAlign: "center",
  },
  // Navigation Tabs
  navigationTabs: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  navTab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: "center",
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  activeNavTab: {
    borderBottomColor: "#8B5CF6",
  },
  navTabText: {
    fontSize: 16,
    color: "#6B7280",
    fontWeight: "500",
  },
  activeNavTabText: {
    color: "#8B5CF6",
    fontWeight: "600",
  },
  // Scrollable Content Styles
  scrollableContent: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  sectionIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  socialLinksCard: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  socialLinksHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  socialLinksTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
  },
  socialLinksContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingHorizontal: 20,
  },
  socialLink: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  recentPostsCard: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  recentPostsHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  recentPostsTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
  },
  emptyStateContainer: {
    alignItems: "center",
    paddingVertical: 20,
  },
  noPostsText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    fontStyle: "italic",
    marginTop: 8,
  },
  productsCard: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  productsHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  productsTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
  },
  productsScrollContainer: {
    paddingRight: 20,
  },
  productItem: {
    width: 150,
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginRight: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  productImagePlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: "#E5E7EB",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  productName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    textAlign: "center",
    marginBottom: 6,
    lineHeight: 18,
  },
  productDescription: {
    fontSize: 12,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 8,
    lineHeight: 16,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#8B5CF6",
  },
  // Reviews Styles
  reviewsContainer: {
    backgroundColor: "#FFFFFF",
    padding: 20,
  },
  reviewsHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  reviewsTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
  },
  reviewItem: {
    backgroundColor: "#FBFBFF",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#EEF2FF",
  },
  reviewHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  reviewAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#8B5CF6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  reviewAvatarText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
  reviewInfo: {
    flex: 1,
  },
  reviewCustomerName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  reviewRating: {
    flexDirection: "row",
  },
  reviewDate: {
    fontSize: 12,
    color: "#6B7280",
  },
  reviewComment: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 20,
  },
  // Marketplace Styles
  marketplaceContainer: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    paddingTop: 0,
    flex: 1,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  emptyStateText: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 24,
  },
  // Posts Styles
  postsContainer: {
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 16,
    paddingTop: 0,
    paddingBottom: 8,
  },
  postsHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  postsTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    marginLeft: 12,
  },
  postsCount: {
    fontSize: 14,
    color: "#6B7280",
    marginLeft: 8,
    fontWeight: "500",
  },
  demoBadge: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 12,
  },
  demoBadgeText: {
    fontSize: 12,
    color: "#F59E0B",
    fontWeight: "600",
  },
  postsGrid: {
    paddingBottom: 8,
  },
  postsRow: {
    justifyContent: "space-between",
    marginBottom: 12,
  },
  postCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
    overflow: "hidden",
    position: "relative",
  },
  postCardImage: {
    width: "100%",
    height: "100%",
    position: "absolute",
    top: 0,
    left: 0,
  },
  postCardGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "50%",
  },
  postCardOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 12,
  },
  postCardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: 8,
    lineHeight: 18,
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  postCardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  postCardDate: {
    fontSize: 10,
    color: "rgba(255, 255, 255, 0.9)",
    fontWeight: "500",
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  postCardStats: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  postStat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  postStatText: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
  },
  postStatTextWhite: {
    fontSize: 11,
    color: "#FFFFFF",
    fontWeight: "600",
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  noPostsContainer: {
    paddingVertical: 48,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 8,
  },
  noPostsText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
    marginTop: 16,
    marginBottom: 8,
  },
  noPostsSubtext: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },
  // About/Services Section Styles
  aboutServicesContainer: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  aboutServiceTab: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: "center",
    borderRadius: 12,
  },
  activeAboutServiceTab: {
    backgroundColor: "#8B5CF6",
  },
  aboutServiceTabText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
  },
  activeAboutServiceTabText: {
    color: "#FFFFFF",
  },
  aboutContainer: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16,
    marginTop: 0,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  aboutHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  aboutTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    marginLeft: 12,
  },
  aboutContent: {
    padding: 20,
  },
  aboutText: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 22,
    marginBottom: 20,
  },
  aboutFeatures: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  aboutFeature: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0FDF4",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#BBF7D0",
  },
  aboutFeatureText: {
    fontSize: 12,
    color: "#059669",
    fontWeight: "500",
    marginLeft: 6,
  },
  servicesContainer: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16,
    marginTop: 0,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  servicesHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  servicesTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    marginLeft: 12,
  },
  servicesContent: {
    padding: 20,
  },
  serviceItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  serviceBulletContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#7C3AED",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
    marginTop: 4,
  },
  serviceBulletNumber: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  serviceDetails: {
    flex: 1,
  },
  serviceName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  serviceDescription: {
    fontSize: 13,
    color: "#6B7280",
    lineHeight: 18,
    marginBottom: 6,
  },
  servicePrice: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D28D9",
  },
  // Website Styles
  websiteContainer: {
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 16,
    paddingTop: 0,
    paddingBottom: 8,
  },
  websiteHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  websiteTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    marginLeft: 12,
  },
  websiteContent: {
    paddingHorizontal: 4,
  },
  websiteCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  websiteIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  websiteName: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 8,
    textAlign: "center",
  },
  websiteUrl: {
    fontSize: 14,
    color: "#8B5CF6",
    marginBottom: 16,
    textAlign: "center",
    fontWeight: "500",
  },
  websiteDescription: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
  },
  websiteButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#6D28D9",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    shadowColor: "#7C3AED",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 6,
  },
  websiteButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 8,
  },
  noWebsiteContainer: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  noWebsiteTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  noWebsiteText: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 24,
  },
  // Instagram Post Modal Styles
  instagramModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  instagramModalBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  instagramModalContent: {
    backgroundColor: "#FFFFFF",
    width: "100%",
    maxWidth: 600,
    maxHeight: "90%",
    borderRadius: 0,
    overflow: "hidden",
    position: "relative",
  },
  instagramScrollView: {
    flexGrow: 0,
  },
  instagramCloseButton: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10,
  },
  instagramHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#EFEFEF",
  },
  instagramProfileSection: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  instagramProfilePic: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 12,
    borderWidth: 1,
    borderColor: "#EFEFEF",
  },
  instagramUsername: {
    fontSize: 14,
    fontWeight: "600",
    color: "#000000",
  },
  instagramImageContainer: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: "#000000",
  },
  instagramImage: {
    width: "100%",
    height: "100%",
  },
  instagramActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#EFEFEF",
  },
  instagramActionLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  instagramActionButton: {
    padding: 4,
  },
  instagramLikesSection: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  instagramLikesText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#000000",
  },
  instagramCaptionSection: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  instagramCaption: {
    fontSize: 14,
    color: "#000000",
    lineHeight: 20,
  },
  instagramCaptionUsername: {
    fontWeight: "600",
    color: "#000000",
  },
  instagramCommentsSection: {
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  instagramCommentsText: {
    fontSize: 14,
    color: "#8E8E8E",
    fontWeight: "400",
  },
  instagramDateSection: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    paddingBottom: 16,
  },
  instagramDateText: {
    fontSize: 12,
    color: "#8E8E8E",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  instagramCommentInputSection: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#EFEFEF",
  },
  instagramCommentInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 12,
  },
  instagramCommentInputAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: 12,
  },
  instagramCommentInputPlaceholder: {
    fontSize: 14,
    color: "#8E8E8E",
    flex: 1,
  },
  instagramPostButton: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0095F6",
  },
});

export default VendorStoreScreen;
