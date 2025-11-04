import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Image,
  TextInput,
  Modal,
  Animated,
  Pressable,
  FlatList,
} from "react-native";
import Icon from "react-native-vector-icons/FontAwesome5";
import { useCity } from "../../../context/CityContext";

const { width } = Dimensions.get("window");
const isTablet = width > 768;

const CategoryGrid = ({ categories, onPressCategory }) => {
  const { selectedCity } = useCity();
  const [showAll, setShowAll] = useState(false);
  const slideAnim = useRef(new Animated.Value(0)).current; // 0 hidden, 1 visible
  const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } =
    Dimensions.get("window");
  const [imgError, setImgError] = useState({});
  const [imgLoaded, setImgLoaded] = useState({});

  // Default internal category sets
  const internalPrevious = [
    { name: "Electronics", icon: "001-gadgets", count: 36 },
    { name: "Fashion", icon: "tshirt", count: 28 },
    { name: "Home & Furniture", icon: "home", count: 31 },
    { name: "Beauty & Personal Care", icon: "spa", count: 25 },
    { name: "Grocery & Essentials", icon: "shopping-basket", count: 42 },
  ];

  const internalAdditional = [
    { name: "Contractor", icon: "tools", count: 24 },
    { name: "Placement Service", icon: "user-tie", count: 18 },
    { name: "Event Organisers", icon: "calendar-alt", count: 32 },
    { name: "Restaurants", icon: "utensils", count: 45 },
    { name: "Real Estate", icon: "home", count: 28 },
    { name: "Home Decor", icon: "couch", count: 21 },
    { name: "Automobile", icon: "car", count: 35 },
    { name: "Software & Website", icon: "laptop-code", count: 29 },
    { name: "Tour & Travels", icon: "suitcase-rolling", count: 16 },
    { name: "Hotel", icon: "hotel", count: 22 },
    { name: "Packers & Movers", icon: "truck-moving", count: 19 },
    { name: "Electricians", icon: "bolt", count: 31 },
    { name: "Plumbers", icon: "water", count: 26 },
    { name: "Education & Training", icon: "chalkboard-teacher", count: 33 },
    { name: "Beauty & Wellness", icon: "spa", count: 27 },
    { name: "Medical & Healthcare", icon: "stethoscope", count: 38 },
    { name: "Pet Services", icon: "paw", count: 14 },
    { name: "Photography", icon: "camera-retro", count: 20 },
  ];

  // Use categories prop if available, else fallback to internal
  const enhancedCategories =
    categories && categories.length > 0
      ? categories
      : [...internalPrevious, ...internalAdditional];

  // Decide how many categories to show
  // Main screen should always show a limited set — the modal shows the full list.
  const displayCategories = enhancedCategories.slice(0, 11);

  const ICON_CDN_BASE =
    "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/";

  const filenameMap = {
    Electronics: "001-gadgets.png",
    Fashion: "002-brand.png",
    "Home & Furniture": "003-sofa.png",
    "Beauty & Personal Care": "004-nail.png",
    "Grocery & Essentials": "005-grocery.png",
    Contractor: "006-workers.png",
    "Placement Service": "007-hiring.png",
    "Event Organisers": "008-organizer.png",
    Restaurants: "009-cafe.png",
    "Real Estate": "010-real-state.png",
    "Home Decor": "011-house-decoration.png",
    Automobile: "012-electric-car.png",
    "Software & Website": "010-real-state.png",
    "Tour & Travels": "021-travel-and-tourism.png",
    Hotel: "022-hotel.png",
    "Packers & Movers": "023-delivery.png",
    Electricians: "020-electrician.png",
    Plumbers: "019-plumber.png",
    "Education & Training": "018-training.png",
    "Beauty & Wellness": "017-natural-product.png",
    "Medical & Healthcare": "016-healthcare.png",
    "Pet Services": "015-sitting.png",
    Photography: "014-photography.png",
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
    // Fallback to iconUrl prop
    if (category.iconUrl) return category.iconUrl;
    // Fallback to CDN mapping
    if (filenameMap[category.name])
      return `${ICON_CDN_BASE}${filenameMap[category.name]}`;
    const slug = category.name
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    return `${ICON_CDN_BASE}${slug}.png`;
  };

  // Prefetch icons
  useEffect(() => {
    displayCategories.forEach((cat) => {
      const url = getIconUrl(cat);
      if (imgLoaded[cat.name] || imgError[cat.name]) return;
      Image.prefetch(url)
        .then((success) => {
          if (success) setImgLoaded((p) => ({ ...p, [cat.name]: true }));
          else setImgError((p) => ({ ...p, [cat.name]: true }));
        })
        .catch(() => setImgError((p) => ({ ...p, [cat.name]: true })));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayCategories]);

  // When modal opens, prefetch icons for the full category list so modal can show CDN images
  useEffect(() => {
    if (!showAll) return;
    enhancedCategories.forEach((cat) => {
      const url = getIconUrl(cat);
      if (imgLoaded[cat.name] || imgError[cat.name]) return;
      Image.prefetch(url)
        .then((success) => {
          if (success) setImgLoaded((p) => ({ ...p, [cat.name]: true }));
          else setImgError((p) => ({ ...p, [cat.name]: true }));
        })
        .catch(() => setImgError((p) => ({ ...p, [cat.name]: true })));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAll]);

  const toggleView = () => {
    setShowAll(!showAll);
  };
  const openModal = () => {
    setShowAll(true);
  };
  const closeModal = () => {
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 220,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setShowAll(false);
    });
  };

  useEffect(() => {
    if (showAll) {
      slideAnim.setValue(0);
      Animated.timing(slideAnim, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }).start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAll]);

  const [modalSearch, setModalSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Debounce modal search to reduce rerenders while typing (200ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch((modalSearch || "").trim());
    }, 200);
    return () => clearTimeout(handler);
  }, [modalSearch]);

  const filteredCategories = useMemo(() => {
    const q = (debouncedSearch || "").toLowerCase();
    if (!q) return enhancedCategories;
    return enhancedCategories.filter((c) => c.name.toLowerCase().includes(q));
  }, [enhancedCategories, debouncedSearch]);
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

  const renderCategoryCard = (category, index) => (
    <TouchableOpacity
      key={`${category.name}-${index}`}
      activeOpacity={0.7}
      style={styles.card}
      onPress={() => onPressCategory(category)}
    >
      <View style={styles.cardInner}>
        <View style={styles.cardContent}>
          <View
            style={[
              styles.iconContainer,
              { backgroundColor: `${getCategoryColor(category.name)}15` },
            ]}
          >
            {/* Try to show image if we have a URL, otherwise fallback to icon */}
            {(category.icon &&
              (category.icon.startsWith("http://") ||
                category.icon.startsWith("https://"))) ||
            category.iconUrl ||
            (imgLoaded[category.name] && !imgError[category.name]) ? (
              <Image
                source={{ uri: getIconUrl(category) }}
                style={styles.iconImage}
                resizeMode="contain"
                onError={() =>
                  setImgError((p) => ({ ...p, [category.name]: true }))
                }
              />
            ) : (
              <Icon
                name={
                  typeof category.icon === "string" &&
                  !category.icon.includes("http")
                    ? category.icon
                    : "tag"
                }
                size={14}
                color={getCategoryColor(category.name)}
              />
            )}
          </View>
          <Text style={styles.categoryName} numberOfLines={1}>
            {category.name}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.wrapper}>
      <View style={styles.grid}>
        {displayCategories.map((category, index) =>
          renderCategoryCard(category, index)
        )}

        <TouchableOpacity
          activeOpacity={0.7}
          style={styles.card}
          onPress={openModal}
        >
          <View style={[styles.cardInner, styles.viewMoreCard]}>
            <View style={styles.cardContent}>
              <Text
                style={[styles.categoryName, styles.viewMoreText]}
                numberOfLines={2}
              >
                View All Categories
              </Text>
            </View>
          </View>
        </TouchableOpacity>
      </View>

      {/* Modal bottom-sheet showing all categories */}
      <Modal visible={showAll} transparent animationType="none">
        <Pressable style={styles.modalBackdrop} onPress={closeModal} />
        <Animated.View
          style={[
            styles.modalContainer,
            {
              opacity: slideAnim,
              transform: [
                {
                  scale: slideAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.92, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.modalHeaderRow}>
            <Text style={styles.modalTitle}>All Categories</Text>
            <TouchableOpacity onPress={closeModal} style={styles.modalClose}>
              <Icon name="times" size={18} color="#374151" />
            </TouchableOpacity>
          </View>

          {/* Search bar inside modal only */}
          <View style={styles.modalSearchContainer}>
            <Icon
              name="search"
              size={14}
              color="#9CA3AF"
              style={styles.modalSearchIcon}
            />
            <TextInput
              value={modalSearch}
              onChangeText={setModalSearch}
              placeholder="Search categories..."
              placeholderTextColor="#9CA3AF"
              style={styles.modalSearchInput}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
            {modalSearch.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setModalSearch("");
                  setDebouncedSearch("");
                }}
                style={styles.modalClearButton}
              >
                <Icon name="times-circle" size={16} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>

          <FlatList
            data={filteredCategories}
            keyExtractor={(item) => item.name}
            numColumns={4}
            contentContainerStyle={styles.modalGrid}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.modalCard}
                onPress={() => {
                  onPressCategory(item);
                  closeModal();
                }}
              >
                <View style={styles.modalCardInner}>
                  <View
                    style={[
                      styles.modalIconContainer,
                      { backgroundColor: `${getCategoryColor(item.name)}15` },
                    ]}
                  >
                    {/* Always attempt to render the image from backend or CDN; fallback to vector icon on error */}
                    <Image
                      source={{ uri: getIconUrl(item) }}
                      style={styles.modalIconImage}
                      onError={() =>
                        setImgError((p) => ({ ...p, [item.name]: true }))
                      }
                    />
                    {imgError[item.name] && (
                      <Icon
                        name={
                          typeof item.icon === "string" &&
                          !item.icon.includes("http")
                            ? item.icon
                            : "tag"
                        }
                        size={18}
                        color={getCategoryColor(item.name)}
                        style={{ position: "absolute" }}
                      />
                    )}
                  </View>
                  <Text style={styles.modalName} numberOfLines={1}>
                    {item.name}
                  </Text>
                </View>
              </TouchableOpacity>
            )}
          />
        </Animated.View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 0,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  card: {
    // show 3 columns on the main page (approx 32% each)
    width: isTablet ? "23%" : "23%",
    aspectRatio: 1,
    marginBottom: 12,
    borderRadius: 10,
    backgroundColor: "#E7F6F9",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    // shadowColor: "#000",
    // shadowOffset: { width: 0, height: 2 },
    // shadowOpacity: 0.05,
    // shadowRadius: 4,
    // elevation: 2,
  },
  cardInner: {
    flex: 1,
    paddingVertical: 20,
    paddingHorizontal: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  viewMoreCard: {
    backgroundColor: "#F9FAFB",
    borderColor: "#D1D5DB",
  },
  cardContent: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
  },
  iconImage: {
    width: 25,
    height: 25,
    resizeMode: "contain",
  },
  categoryName: {
    fontSize: 10,
    fontWeight: "800",
    color: "#1F2937",
    textAlign: "center",
    fontFamily: "Inter",
    lineHeight: 14,
    marginBottom: 2,
  },
  viewMoreText: {
    color: "#6B7280",
  },
  categoryCount: {
    fontSize: 8,
    color: "#6B7280",
    fontWeight: "500",
    textAlign: "center",
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  modalContainer: {
    position: "absolute",
    left: 10,
    right: 10,
    top: "8%",
    // center popup modal
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingTop: 12,
    paddingHorizontal: 8,
    maxHeight: "80%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 18,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  modalClose: {
    padding: 8,
    borderRadius: 16,
  },
  modalGrid: {
    paddingBottom: 20,
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  modalSearchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingHorizontal: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  modalSearchIcon: {
    marginRight: 8,
  },
  modalSearchInput: {
    flex: 1,
    height: 40,
    color: "#111827",
    paddingVertical: 6,
    fontSize: 14,
  },
  modalClearButton: {
    paddingLeft: 8,
  },
  modalCard: {
    flex: 1 / 4,
    padding: 3,
    alignItems: "center",
  },
  modalCardInner: {
    width: "100%",
    backgroundColor: "#E7F6F9",
    borderRadius: 6,
    paddingVertical: 14,
    alignItems: "center",
  },
  modalIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  modalIconImage: {
    width: 28,
    height: 28,
    resizeMode: "contain",
  },
  modalName: {
    fontSize: 10,
    color: "#1F2937",
    fontWeight: "700",
    textAlign: "center",
    paddingHorizontal: 6,
  },
});

export default CategoryGrid;
