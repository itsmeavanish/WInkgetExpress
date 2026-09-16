import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, Alert, RefreshControl, Modal } from 'react-native';
import { Colors, Spacing, Radius } from '../constants/colors';
import LoadingOverlay from './LoadingOverlay';
import { getParcelHistory, testConnection } from '../services/parcelService';
import { listTransportByUser } from '../services/transportService';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import ResponsiveScreen from './ResponsiveScreen';

const STATUS_CONFIG = {
    pending: { label: 'Pending', color: '#FFB366', icon: '⏳' }, // Light orange
    accepted: { label: 'Accepted', color: '#86EFAC', icon: '✅' }, // Light green
    in_transit: { label: 'In Transit', color: Colors.primary, icon: '🚚' },
    in_progress: { label: 'In Progress', color: Colors.primary, icon: '🚗' }, // For transport
    delivered: { label: 'Delivered', color: Colors.success || '#34C759', icon: '📦' },
    completed: { label: 'Completed', color: Colors.success || '#34C759', icon: '🏁' }, // For transport
    cancelled: { label: 'Cancelled', color: Colors.error || '#FF3B30', icon: '❌' }
};

// Filter options for parcel history
const PARCEL_FILTERS = [
    { label: 'All', value: 'all' },
    { label: 'Local Parcel', value: 'Local Parcel' },
    { label: 'Truck Booking', value: 'Truck Booking' },
    { label: 'All India Parcel', value: 'All India Parcel' },
];

// Filter options for transport history
const TRANSPORT_FILTERS = [
    { label: 'All', value: 'all' },
    { label: 'Bike Ride', value: 'Bike Ride' },
    { label: 'Cab Booking', value: 'Cab Booking' },
];

export default function ParcelHistory({ serviceType = 'parcel' }) {
    const [parcels, setParcels] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedFilter, setSelectedFilter] = useState('all');
    const [dropdownVisible, setDropdownVisible] = useState(false);
    const router = useRouter();
    const { user } = useAuth?.() || {};
    
    const isTransport = serviceType === 'transport' || serviceType === 'cab' || serviceType === 'bike';
    const filters = isTransport ? TRANSPORT_FILTERS : PARCEL_FILTERS;
    
    // Filter parcels based on selected filter
    const filteredParcels = useMemo(() => {
        if (selectedFilter === 'all') {
            return parcels;
        }
        return parcels.filter(item => {
            // Primary filter: match by serviceName
            if (item.serviceName === selectedFilter) {
                return true;
            }
            // Backward compatibility: for transport history, also match by vehicleType
            if (isTransport) {
                if (selectedFilter === 'Bike Ride' && item.vehicleType === 'bike') {
                    return true;
                }
                if (selectedFilter === 'Cab Booking' && item.vehicleType === 'cab') {
                    return true;
                }
            }
            // Backward compatibility: for parcel history, also match by vehicleType
            if (!isTransport) {
                if (selectedFilter === 'Truck Booking' && item.vehicleType === 'truck') {
                    return true;
                }
            }
            return false;
        });
    }, [parcels, selectedFilter, isTransport]);

    const loadHistory = async (showRefresh = false) => {
        try {
            if (showRefresh) setRefreshing(true);
            else setLoading(true);
            
            // // console.log('Loading parcel history for serviceType:', serviceType);
            
            // Optional connection test in development; never error the UI
            if (__DEV__) {
                try {
                    const testResult = await testConnection();
                    // // console.log('Connection test result:', testResult);
                } catch (testError) {
                    // console.warn('Connection test failed (non-blocking):', testError?.message || testError);
                }
            }
            
            if (serviceType === 'cab' || serviceType === 'bike' || serviceType === 'transport') {
                const uid = user?.id || user?._id;
                if (!uid) throw new Error('User not found');
                const data = await listTransportByUser(uid);
                setParcels((data.transports || []).map((t) => {
                    // Preserve exact status from database - only normalize if missing
                    let status = t.status;
                    if (!status || status.trim() === '') {
                        // Only fallback to boolean field if status is completely missing
                        if (t.rideAccepted) {
                            status = 'accepted';
                        } else {
                            status = 'pending';
                        }
                    } else {
                        // Preserve exact status from database (trim whitespace but keep value)
                        status = status.trim();
                    }
                    
                    return {
                        _id: t._id,
                        pickup: t.pickup,
                        delivery: { address: t.destination?.address },
                        receiverName: '-',
                        receiverContact: '-',
                        package: { name: t.vehicleType, size: '—' },
                        fareEstimate: t.fareEstimate,
                        vehicleType: t.vehicleType,
                        serviceName: t.serviceName,
                        status: status, // Use exact status from DB
                        createdAt: t.createdAt,
                    };
                }));
            } else {
                const data = await getParcelHistory(serviceType);
                const normalized = (data.parcels || []).map((p) => {
                    // Preserve exact status from database - only normalize if missing
                    let status = p.status;
                    if (!status || status.trim() === '') {
                        // Only fallback to boolean field if status is completely missing
                        if (p.accepted) {
                            status = 'accepted';
                        } else {
                            status = 'pending';
                        }
                    } else {
                        // Preserve exact status from database (trim whitespace but keep value)
                        status = status.trim();
                    }
                    
                    return { ...p, status: status };
                });
                setParcels(normalized);
            }
        } catch (e) {
            // console.error('Error loading parcel history:', e);
            Alert.alert('Error', e.message || 'Failed to load history');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadHistory();
        setSelectedFilter('all'); // Reset filter when serviceType changes
    }, [serviceType]);

    const onRefresh = () => {
        loadHistory(true);
    };

    const onParcelPress = (parcelId) => {
        if (serviceType === 'transport' || serviceType === 'cab' || serviceType === 'bike') {
            router.push({ pathname: '/transport-tracking', params: { id: parcelId } });
        } else {
            router.push({ pathname: '/parcel-tracking', params: { id: parcelId } });
        }
    };

    const getStatusConfig = (status) => {
        return STATUS_CONFIG[status] || STATUS_CONFIG.pending;
    };

    // Removed mapTransportStatus - now preserving exact status from database

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const renderParcelItem = ({ item }) => {
        const statusConfig = getStatusConfig(item.status);
        const isTransport = serviceType === 'transport' || serviceType === 'cab' || serviceType === 'bike';
        
        return (
            <TouchableOpacity 
                style={styles.parcelCard} 
                onPress={() => onParcelPress(item._id)}
            >
                <View style={styles.parcelHeader}>
                    <Text style={styles.parcelId}>#{item._id?.slice(-6)}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: statusConfig.color }]}>
                        <Text style={styles.statusIcon}>{statusConfig.icon}</Text>
                        <Text style={styles.statusText}>{statusConfig.label}</Text>
                    </View>
                </View>
                
                <View style={styles.parcelDetails}>
                    <Text style={styles.routeText}>
                        {item.pickup?.address?.split(',')[0]} → {item.delivery?.address?.split(',')[0]}
                    </Text>
                    {isTransport ? (
                        <Text style={styles.packageText}>
                            {item.vehicleType?.toUpperCase()} • ₹{typeof item.fareEstimate === 'number' ? item.fareEstimate.toFixed(2) : item.fareEstimate}
                        </Text>
                    ) : (
                        <>
                            <Text style={styles.receiverText}>
                                To: {item.receiverName} • {item.receiverContact}
                            </Text>
                            <Text style={styles.packageText}>
                                {item.package?.name} ({item.package?.size}) • ₹{typeof item.fareEstimate === 'number' ? item.fareEstimate.toFixed(2) : item.fareEstimate}
                            </Text>
                        </>
                    )}
                </View>
                
                <View style={styles.parcelFooter}>
                    <Text style={styles.dateText}>{formatDate(item.createdAt)}</Text>
                    <Text style={styles.vehicleText}>
                        {item.serviceName || (item.vehicleType === 'truck' && item.vehicleSubType 
                            ? item.vehicleSubType 
                            : item.vehicleType)}
                    </Text>
                </View>
            </TouchableOpacity>
        );
    };

    const renderEmptyState = () => (
        <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>{(serviceType === 'transport' || serviceType === 'cab' || serviceType === 'bike') ? '🚗' : '📦'}</Text>
            <Text style={styles.emptyTitle}>No {(serviceType === 'transport' || serviceType === 'cab' || serviceType === 'bike') ? 'trips' : 'parcels'} history</Text>
            <Text style={styles.emptyDescription}>
                {(serviceType === 'transport' || serviceType === 'cab' || serviceType === 'bike') ? "You haven't booked any trips yet" : "You haven't created any parcels yet"}
            </Text>
        </View>
    );

    const selectedFilterLabel = filters.find(f => f.value === selectedFilter)?.label || 'All';

    if (loading) {
        return <LoadingOverlay visible={true} />;
    }

    return (
        <View style={styles.container}>
            <ResponsiveScreen>
            {/* Filter Dropdown Button */}
            <View style={styles.filterContainer}>
                <TouchableOpacity
                    style={styles.filterButton}
                    onPress={() => setDropdownVisible(true)}
                    activeOpacity={0.7}
                >
                    <Ionicons name="filter-outline" size={18} color={Colors.primary} />
                    <Text style={styles.filterButtonText}>{selectedFilterLabel}</Text>
                    <Ionicons name="chevron-down" size={16} color={Colors.mutedText} />
                </TouchableOpacity>
            </View>

            {/* Dropdown Modal */}
            <Modal
                visible={dropdownVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setDropdownVisible(false)}
            >
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setDropdownVisible(false)}
                >
                    <View style={styles.dropdownContainer}>
                        {filters.map((filter, index) => (
                            <TouchableOpacity
                                key={filter.value}
                                style={[
                                    styles.dropdownItem,
                                    selectedFilter === filter.value && styles.dropdownItemActive,
                                    index === filters.length - 1 && styles.dropdownItemLast
                                ]}
                                onPress={() => {
                                    setSelectedFilter(filter.value);
                                    setDropdownVisible(false);
                                }}
                                activeOpacity={0.7}
                            >
                                <Text style={[
                                    styles.dropdownItemText,
                                    selectedFilter === filter.value && styles.dropdownItemTextActive
                                ]}>
                                    {filter.label}
                                </Text>
                                {selectedFilter === filter.value && (
                                    <Ionicons name="checkmark" size={20} color={Colors.primary} />
                                )}
                            </TouchableOpacity>
                        ))}
                    </View>
                </TouchableOpacity>
            </Modal>

            <FlatList
                data={filteredParcels}
                keyExtractor={(item) => item._id}
                renderItem={renderParcelItem}
                contentContainerStyle={styles.listContainer}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={[Colors.primary]}
                        tintColor={Colors.primary}
                    />
                }
                ListEmptyComponent={renderEmptyState}
                showsVerticalScrollIndicator={false}
            />
            </ResponsiveScreen>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    filterContainer: {
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
        backgroundColor: Colors.background,
    },
    filterButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderRadius: 12,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderWidth: 1,
        borderColor: '#E5E7EB',
        gap: 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2,
    },
    filterButtonText: {
        flex: 1,
        fontSize: 14,
        fontWeight: '600',
        color: Colors.text,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'flex-start',
        paddingTop: 80,
        paddingHorizontal: Spacing.lg,
    },
    dropdownContainer: {
        backgroundColor: '#fff',
        borderRadius: 12,
        paddingVertical: Spacing.xs,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 8,
        borderWidth: 1,
        borderColor: '#E5E7EB',
    },
    dropdownItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: '#F3F4F6',
    },
    dropdownItemLast: {
        borderBottomWidth: 0,
    },
    dropdownItemActive: {
        backgroundColor: 'rgba(22, 163, 74, 0.05)',
    },
    dropdownItemText: {
        fontSize: 15,
        fontWeight: '600',
        color: Colors.text,
    },
    dropdownItemTextActive: {
        color: Colors.primary,
        fontWeight: '700',
    },
    listContainer: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: Spacing.lg },
    parcelCard: {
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
    parcelHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: Spacing.md,
        paddingBottom: Spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: '#F3F4F6'
    },
    parcelId: {
        fontSize: 17,
        fontWeight: '800',
        color: Colors.text,
        letterSpacing: 0.3
    },
    statusBadge: {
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
    statusIcon: {
        fontSize: 14,
        marginRight: 5,
        color: '#1F2937'
    },
    statusText: {
        color: '#1F2937',
        fontWeight: '700',
        fontSize: 12,
        letterSpacing: 0.2
    },
    parcelDetails: {
        marginBottom: Spacing.md,
        paddingLeft: 2
    },
    routeText: {
        fontSize: 15,
        fontWeight: '700',
        color: Colors.text,
        marginBottom: 6,
        lineHeight: 20
    },
    receiverText: {
        fontSize: 13,
        color: Colors.mutedText,
        marginBottom: 4,
        fontWeight: '500'
    },
    packageText: {
        fontSize: 13,
        color: Colors.text,
        fontWeight: '600'
    },
    parcelFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: Spacing.sm,
        borderTopWidth: 1,
        borderTopColor: '#F3F4F6',
        marginTop: Spacing.sm
    },
    dateText: {
        fontSize: 12,
        color: Colors.mutedText,
        fontWeight: '500'
    },
    vehicleText: {
        fontSize: 12,
        color: Colors.primary,
        fontWeight: '700',
        textTransform: 'capitalize',
        backgroundColor: 'rgba(22, 163, 74, 0.1)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12
    },
    emptyState: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: Spacing.xl * 2
    },
    emptyIcon: {
        fontSize: 48,
        marginBottom: Spacing.md
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: Colors.text,
        marginBottom: Spacing.sm
    },
    emptyDescription: {
        fontSize: 14,
        color: Colors.mutedText,
        textAlign: 'center',
        paddingHorizontal: Spacing.lg
    }
});
