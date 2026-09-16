import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { Colors, Spacing, Radius } from '../constants/colors';
import LoadingOverlay from './LoadingOverlay';
import ResponsiveScreen from './ResponsiveScreen';
import { getPackersHistory } from '../services/packersService';
import { useRouter } from 'expo-router';

const STATUS_CONFIG = {
  pending: { label: 'Pending', color: '#FFB366', icon: '⏳' }, // Light orange
  accepted: { label: 'Accepted', color: '#86EFAC', icon: '✅' }, // Light green
  in_transit: { label: 'In Transit', color: Colors.primary, icon: '🚚' },
  delivered: { label: 'Delivered', color: Colors.success || '#34C759', icon: '📦' },
  cancelled: { label: 'Cancelled', color: Colors.error || '#FF3B30', icon: '❌' },
};

export default function PackersHistory() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  const load = async (refresh = false) => {
    try {
      if (refresh) setRefreshing(true); else setLoading(true);
      const data = await getPackersHistory();
      setItems(data.bookings || []);
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to load packers history');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  const onRefresh = () => load(true);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const getStatusConfig = (status) => STATUS_CONFIG[status] || STATUS_CONFIG.pending;

  const renderItem = ({ item }) => {
    const statusCfg = getStatusConfig(item.status);
    const totalQty = Object.values(item.selectedItems || {}).reduce((s, n) => s + Number(n || 0), 0);
    return (
      <TouchableOpacity style={styles.card} onPress={() => router.push({ pathname: '/packers-tracking', params: { id: item._id } })}>
        <View style={styles.header}>
          <Text style={styles.id}>#{item._id?.slice(-6)}</Text>
          <View style={[styles.badge, { backgroundColor: statusCfg.color }]}>
            <Text style={styles.badgeIcon}>{statusCfg.icon}</Text>
            <Text style={styles.badgeText}>{statusCfg.label}</Text>
          </View>
        </View>
        <View style={styles.body}>
          <Text style={styles.route}>{item.pickup?.address?.split(',')[0]} → {item.delivery?.address?.split(',')[0]}</Text>
          <Text style={styles.sub}>Items: {totalQty} • ₹{typeof item.fareEstimate === 'number' ? item.fareEstimate.toFixed(2) : item.fareEstimate}</Text>
        </View>
        <View style={styles.footer}>
          <Text style={styles.time}>{formatDate(item.createdAt)}</Text>
          <Text style={styles.type}>{item.serviceName || 'Packers & Movers'}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) return <LoadingOverlay visible={true} />;

  return (
    <View style={styles.container}>
      <ResponsiveScreen>
      <FlatList
        data={items}
        keyExtractor={(it) => it._id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}> 
            <Text style={styles.emptyIcon}>🏠</Text>
            <Text style={styles.emptyTitle}>No Packers & Movers history</Text>
            <Text style={styles.emptyDesc}>Create your first move to see it here</Text>
          </View>
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.primary]} tintColor={Colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      />
      </ResponsiveScreen>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  list: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: Spacing.lg },
  card: { 
    backgroundColor: '#fff', 
    borderRadius: Radius.lg, 
    padding: Spacing.lg, 
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md, 
    borderWidth: 1, 
    borderColor: '#E5E7EB', 
    shadowColor: Colors.primary, 
    shadowOffset: { width: 0, height: 3 }, 
    shadowOpacity: 0.12, 
    shadowRadius: 8, 
    elevation: 4 
  },
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6'
  },
  id: { 
    fontSize: 17, 
    fontWeight: '800', 
    color: Colors.text,
    letterSpacing: 0.3
  },
  badge: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 10, 
    paddingVertical: 6, 
    borderRadius: 20,
    borderWidth: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2
  },
  badgeIcon: { 
    fontSize: 14, 
    marginRight: 5, 
    color: '#1F2937'
  },
  badgeText: { 
    color: '#1F2937', 
    fontWeight: '700', 
    fontSize: 12,
    letterSpacing: 0.2
  },
  body: { 
    marginBottom: Spacing.md,
    paddingLeft: 2
  },
  route: { 
    fontSize: 15, 
    fontWeight: '700', 
    color: Colors.text, 
    marginBottom: 6,
    lineHeight: 20
  },
  sub: { 
    fontSize: 13, 
    color: Colors.text,
    fontWeight: '600'
  },
  footer: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    marginTop: Spacing.sm
  },
  time: { 
    fontSize: 12, 
    color: Colors.mutedText,
    fontWeight: '500'
  },
  type: { 
    fontSize: 12, 
    color: Colors.primary,
    fontWeight: '700',
    backgroundColor: 'rgba(22, 163, 74, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12
  },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: Spacing.xl * 2 },
  emptyIcon: { fontSize: 48, marginBottom: Spacing.md },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, marginBottom: Spacing.sm },
  emptyDesc: { fontSize: 14, color: Colors.mutedText, textAlign: 'center', paddingHorizontal: Spacing.lg },
});


