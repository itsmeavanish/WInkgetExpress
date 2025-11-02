import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useWishlist } from '../../context/WishlistContext';

const WishlistScreen = ({ navigation }) => {
  const { items, removeFromWishlist, isLoading } = useWishlist();

  const renderItem = ({ item }) => {
    const productId = item._id || item.id;
    
    return (
      <View style={styles.card}>
        <Image source={{ uri: item.image || item.images?.[0] }} style={styles.image} />
        <View style={styles.info}>
          <Text numberOfLines={2} style={styles.name}>{item.name || item.title}</Text>
          <Text style={styles.price}>₹{item.price || item.cost || 0}</Text>
          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.removeBtn} onPress={() => removeFromWishlist(productId)}>
              <Ionicons name="trash" size={18} color="#EF4444" />
              <Text style={styles.removeText}>Remove</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.viewBtn} onPress={() => navigation.navigate('ProductDetail', { product: item })}>
              <Text style={styles.viewText}>View</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>My Wishlist</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007BFF" />
          <Text style={styles.loadingText}>Loading wishlist...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Wishlist</Text>
      </View>

      {items.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="heart-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyText}>Your wishlist is empty</Text>
          <Text style={styles.emptySub}>Tap the heart on products you like to save them here.</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i, idx) => i._id || i.id || `wish-${idx}`}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  title: { marginLeft: 145, fontSize: 18, fontWeight: '800', color: '#111827', marginTop: 50 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 16, color: '#6B7280' },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { marginTop: 8, fontSize: 16, color: '#6B7280' },
  emptySub: { marginTop: 6, color: '#9CA3AF', textAlign: 'center', paddingHorizontal: 24 },
  list: { paddingBottom: 24 },
  card: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 12, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  image: { width: 84, height: 84, borderRadius: 8, marginRight: 12, backgroundColor: '#F3F4F6' },
  info: { flex: 1 },
  name: { fontSize: 15, fontWeight: '700', color: '#111827' },
  price: { marginTop: 6, color: '#10B981', fontWeight: '700' },
  actionsRow: { flexDirection: 'row', marginTop: 8, alignItems: 'center' },
  removeBtn: { flexDirection: 'row', alignItems: 'center', marginRight: 16 },
  removeText: { marginLeft: 6, color: '#EF4444', fontWeight: '600' },
  viewBtn: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#EFF6FF', borderRadius: 8 },
  viewText: { color: '#0B63D6', fontWeight: '700' },
});

export default WishlistScreen;


