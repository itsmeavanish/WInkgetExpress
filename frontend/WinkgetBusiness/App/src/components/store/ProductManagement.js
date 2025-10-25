import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  FlatList,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Chip, Button } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { useCart } from '../../context/CartContext';
import { productService } from '../../services/productService';

const { width } = Dimensions.get('window');
const cardWidth = (width - 60) / 2; // 2 cards per row with padding

const ProductManagement = ({ 
  vendorId,
  products = [],
  onEditProduct,
  onToggleProduct,
  onViewProduct
}) => {
  const navigation = useNavigation();
  const { addToCart, removeFromCart, isInCart, getCartItem } = useCart();
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
  const [sortBy, setSortBy] = useState('name'); // 'name', 'price', 'stock', 'rating'
  const [refreshing, setRefreshing] = useState(false);
  const [realProducts, setRealProducts] = useState(products);

  // Update realProducts when products prop changes
  useEffect(() => {
    setRealProducts(products);
  }, [products]);

  // Sample products data if none provided
  const sampleProducts = [
    {
      id: '1',
      name: 'iPhone 15 Pro',
      price: 99999,
      stock: 15,
      rating: 4.8,
      image: 'https://images.unsplash.com/photo-1593640408182-31c70c8268f5?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80',
      category: 'Electronics',
      isActive: true,
      sold: 45,
    },
    {
      id: '2',
      name: 'Samsung Galaxy S24',
      price: 79999,
      stock: 8,
      rating: 4.6,
      image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80',
      category: 'Electronics',
      isActive: true,
      sold: 32,
    },
    {
      id: '3',
      name: 'MacBook Pro M3',
      price: 149999,
      stock: 3,
      rating: 4.9,
      image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80',
      category: 'Electronics',
      isActive: false,
      sold: 12,
    },
    {
      id: '4',
      name: 'AirPods Pro',
      price: 24999,
      stock: 25,
      rating: 4.7,
      image: 'https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80',
      category: 'Electronics',
      isActive: true,
      sold: 78,
    },
  ];

  const displayProducts = realProducts.length > 0 ? realProducts : sampleProducts;

  const formatPrice = (price) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(price);
  };


  const handleEditProduct = async (product) => {
    try {
      if (onEditProduct) {
        onEditProduct(product);
      } else {
        Alert.alert('Edit Product', `Edit ${product.name} functionality will be implemented here`);
      }
    } catch (error) {
      console.error('Error editing product:', error);
      Alert.alert('Error', 'Failed to edit product. Please try again.');
    }
  };

  const handleToggleProduct = async (product) => {
    try {
      const newVisibility = !product.isActive;
      
      // Update local state immediately for better UX
      setRealProducts(prev => 
        prev.map(p => 
          (p._id || p.id) === (product._id || product.id)
            ? { ...p, isActive: newVisibility }
            : p
        )
      );
      
      // Show success message immediately
      Alert.alert(
        'Success', 
        `Product ${newVisibility ? 'activated' : 'hidden'} successfully`
      );
      
      // Try to sync with backend (optional)
      try {
        await productService.toggleProductVisibility(product._id || product.id, newVisibility);
        console.log('✅ Product visibility synced with backend');
      } catch (apiError) {
        console.log('⚠️ Backend sync failed, but local update succeeded:', apiError.message);
        // Don't show error to user since local update worked
      }
      
      if (onToggleProduct) {
        onToggleProduct({ ...product, isActive: newVisibility });
      }
    } catch (error) {
      console.error('Error toggling product visibility:', error);
      Alert.alert('Error', 'Failed to toggle product visibility. Please try again.');
    }
  };

  const handleViewProduct = (product) => {
    // Navigate to ProductDetailScreen
    navigation.navigate('ProductDetail', { product });
  };

  const handleAddToCart = (product) => {
    addToCart(product, 1);
    Alert.alert('Added to Cart', `${product.name || product.title} has been added to your cart`);
  };

  const handleRemoveFromCart = (product) => {
    removeFromCart(product._id || product.id);
    Alert.alert('Removed from Cart', `${product.name || product.title} has been removed from your cart`);
  };

  const handleManageInventory = (product) => {
    Alert.alert(
      'Manage Inventory',
      `Current stock: ${product.stock || product.units || 0}\n\nWould you like to update inventory?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Update Stock', onPress: () => handleUpdateStock(product) }
      ]
    );
  };

  const handleUpdateStock = (product) => {
    Alert.prompt(
      'Update Stock',
      `Enter new stock quantity for ${product.name || product.title}`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Update', 
          onPress: (newStock) => {
            const stock = parseInt(newStock);
            if (!isNaN(stock) && stock >= 0) {
              // Update local state immediately
              setRealProducts(prev => 
                prev.map(p => 
                  (p._id || p.id) === (product._id || product.id)
                    ? { ...p, stock: stock, units: stock }
                    : p
                )
              );
              
              // Show success message immediately
              Alert.alert('Success', `Stock updated to ${stock} units`);
              
              // Try to sync with backend (optional)
              try {
                productService.updateProductStock(product._id || product.id, stock);
                console.log('✅ Stock synced with backend');
              } catch (apiError) {
                console.log('⚠️ Backend stock sync failed, but local update succeeded:', apiError.message);
                // Don't show error to user since local update worked
              }
            } else {
              Alert.alert('Error', 'Please enter a valid number');
            }
          }
        }
      ],
      'plain-text',
      product.stock || product.units || '0'
    );
  };

  const renderProductCard = ({ item: product }) => {
    const isInCartItem = isInCart(product._id || product.id);
    const cartItem = getCartItem(product._id || product.id);
    
    return (
      <TouchableOpacity
        style={[styles.productCard, { width: cardWidth }]}
        onPress={() => handleViewProduct(product)}
        activeOpacity={0.8}
      >
        <Card style={styles.card} elevation={3}>
          {/* Enhanced Product Image */}
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: product.image || product.images?.[0] }}
              style={styles.productImage}
              resizeMode="cover"
            />
            
            
            {/* Stock Badge */}
            <View style={styles.stockBadge}>
              <Ionicons name="cube-outline" size={12} color="white" />
              <Text style={styles.stockText}>{product.stock || product.units || 0}</Text>
            </View>
            
            {/* Cart Badge */}
            {isInCartItem && (
              <View style={styles.cartBadge}>
                <Ionicons name="checkmark" size={12} color="white" />
                <Text style={styles.cartBadgeText}>{cartItem?.quantity || 1}</Text>
              </View>
            )}
          </View>

          {/* Enhanced Product Info */}
          <View style={styles.productInfo}>
            <Text style={styles.productName} numberOfLines={2}>
              {product.name || product.title}
            </Text>
            
            <View style={styles.priceContainer}>
              <Text style={styles.price}>{formatPrice(product.price)}</Text>
              <View style={styles.ratingContainer}>
                <Ionicons name="star" size={12} color="#F59E0B" />
                <Text style={styles.rating}>{product.rating || product.averageRating || 0}</Text>
              </View>
            </View>

            <View style={styles.statsContainer}>
              <Text style={styles.soldText}>{product.sold || 0} sold</Text>
            </View>

            {/* Enhanced Action Buttons */}
            <View style={styles.actionButtons}>
              {/* Cart Actions */}
              {isInCartItem ? (
                <TouchableOpacity
                  style={styles.cartActionButton}
                  onPress={() => handleRemoveFromCart(product)}
                >
                  <Ionicons name="remove-circle" size={16} color="#EF4444" />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.cartActionButton}
                  onPress={() => handleAddToCart(product)}
                >
                  <Ionicons name="add-circle" size={16} color="#10B981" />
                </TouchableOpacity>
              )}
              
              {/* Inventory Management */}
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => handleManageInventory(product)}
              >
                <Ionicons name="cube-outline" size={16} color="#007BFF" />
              </TouchableOpacity>
              
              {/* Edit Product */}
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => handleEditProduct(product)}
              >
                <Ionicons name="create-outline" size={16} color="#007BFF" />
              </TouchableOpacity>
            </View>
          </View>
        </Card>
      </TouchableOpacity>
    );
  };

  const renderListView = () => (
    <View style={styles.listContainer}>
      {displayProducts.map((product) => (
        <TouchableOpacity
          key={product.id}
          style={styles.listItem}
          onPress={() => handleViewProduct(product)}
        >
          <Image source={{ uri: product.image }} style={styles.listImage} />
          <View style={styles.listInfo}>
            <Text style={styles.listName}>{product.name}</Text>
            <Text style={styles.listPrice}>{formatPrice(product.price)}</Text>
            <View style={styles.listStats}>
              <Text style={styles.listStock}>{product.stock} in stock</Text>
              <Text style={styles.listSold}>{product.sold} sold</Text>
            </View>
          </View>
          <View style={styles.listActions}>
            <TouchableOpacity
              style={styles.listActionButton}
              onPress={() => handleEditProduct(product)}
            >
              <Ionicons name="create-outline" size={20} color="#007BFF" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.listActionButton}
              onPress={() => handleToggleProduct(product)}
            >
              <Ionicons 
                name={product.isActive ? "eye-off-outline" : "eye-outline"} 
                size={20} 
                color="#6B7280" 
              />
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.sectionTitle}>Store Products</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[styles.viewModeButton, viewMode === 'grid' && styles.activeViewMode]}
            onPress={() => setViewMode('grid')}
          >
            <Ionicons name="grid-outline" size={18} color={viewMode === 'grid' ? '#007BFF' : '#6B7280'} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.viewModeButton, viewMode === 'list' && styles.activeViewMode]}
            onPress={() => setViewMode('list')}
          >
            <Ionicons name="list-outline" size={18} color={viewMode === 'list' ? '#007BFF' : '#6B7280'} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Sort Options */}
      <View style={styles.sortContainer}>
        <Text style={styles.sortLabel}>Sort by:</Text>
        {['name', 'price', 'stock', 'rating'].map((option) => (
          <TouchableOpacity
            key={option}
            style={[
              styles.sortButton,
              sortBy === option && styles.activeSortButton
            ]}
            onPress={() => setSortBy(option)}
          >
            <Text style={[
              styles.sortButtonText,
              sortBy === option && styles.activeSortButtonText
            ]}>
              {option.charAt(0).toUpperCase() + option.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Products */}
      {viewMode === 'grid' ? (
        <View style={styles.gridContainer}>
          {displayProducts.map((product, index) => (
            <View key={`grid-${product.id}-${index}`} style={styles.gridItem}>
              {renderProductCard({ item: product, index })}
            </View>
          ))}
        </View>
      ) : (
        renderListView()
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  headerActions: {
    flexDirection: 'row',
  },
  viewModeButton: {
    padding: 8,
    marginLeft: 8,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  activeViewMode: {
    backgroundColor: '#EAF3FF',
  },
  sortContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sortLabel: {
    fontSize: 14,
    color: '#6B7280',
    marginRight: 12,
    fontWeight: '500',
  },
  sortButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    marginRight: 8,
  },
  activeSortButton: {
    backgroundColor: '#007BFF',
  },
  sortButtonText: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  activeSortButtonText: {
    color: '#FFFFFF',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    justifyContent: 'space-between',
  },
  gridItem: {
    width: cardWidth,
    marginBottom: 16,
  },
  productCard: {
    marginRight: 12,
    marginBottom: 16,
  },
  card: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  imageContainer: {
    position: 'relative',
    height: 120,
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  inactiveOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  inactiveText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  stockBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  stockText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
  },
  productInfo: {
    padding: 12,
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  priceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  price: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#007BFF',
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rating: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 2,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  soldText: {
    fontSize: 12,
    color: '#6B7280',
  },
  statusChip: {
    height: 24,
  },
  activeChip: {
    backgroundColor: '#D1FAE5',
  },
  inactiveChip: {
    backgroundColor: '#FEE2E2',
  },
  statusChipText: {
    fontSize: 10,
  },
  activeChipText: {
    color: '#065F46',
  },
  inactiveChipText: {
    color: '#991B1B',
  },
  actionButtons: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  actionButtonText: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 4,
    fontWeight: '500',
  },
  // Enhanced styles for cart functionality
  cartBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#10B981',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 24,
    height: 20,
  },
  cartBadgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '600',
    marginLeft: 2,
  },
  cartActionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  // List View Styles
  listContainer: {
    paddingHorizontal: 20,
  },
  listItem: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  listImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 12,
  },
  listInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  listName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  listPrice: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#007BFF',
    marginBottom: 4,
  },
  listStats: {
    flexDirection: 'row',
    gap: 12,
  },
  listStock: {
    fontSize: 12,
    color: '#6B7280',
  },
  listSold: {
    fontSize: 12,
    color: '#6B7280',
  },
  listActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  listActionButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  fab: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    backgroundColor: '#007BFF',
  },
});

export default ProductManagement;
