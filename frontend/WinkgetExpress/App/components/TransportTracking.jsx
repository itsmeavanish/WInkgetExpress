import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Alert, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius } from '../constants/colors';
import LoadingOverlay from './LoadingOverlay';
import ResponsiveScreen from './ResponsiveScreen';
import RouteMap from './RouteMap';
import { listTransportByUser, getTransportById } from '../services/transportService';
import { getCaptainById } from '../services/parcelService';
import { useAuth } from '../context/AuthContext';
import { getSocket, getSocketAsync } from '../services/socket';
import { useCaptainTracking } from '../hooks/useCaptainTracking';

const STATUS_CONFIG = {
	pending: { label: 'Pending', description: 'Waiting for captain to accept', color: Colors.warning || '#FFA500', icon: '⏳' },
	accepted: { label: 'Accepted', description: 'Captain has accepted your ride', color: Colors.info || '#007AFF', icon: '✅' },
	in_transit: { label: 'In Transit', description: 'Ride is in transit', color: Colors.primary, icon: '🚚' },
	in_progress: { label: 'In Progress', description: 'Ride is underway', color: Colors.primary, icon: '🚗' },
	delivered: { label: 'Delivered', description: 'Ride delivered successfully', color: Colors.success || '#34C759', icon: '📦' },
	completed: { label: 'Completed', description: 'Ride completed', color: Colors.success || '#34C759', icon: '🏁' },
	cancelled: { label: 'Cancelled', description: 'Ride was cancelled', color: Colors.error || '#FF3B30', icon: '❌' },
};

export default function TransportTracking({ transportId }) {
	const { user } = useAuth?.() || {};
	const [trip, setTrip] = useState(null);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const { captainLocation } = useCaptainTracking(transportId, trip?.status === 'accepted' || trip?.status === 'in_progress' || trip?.status === 'in_transit' || trip?.status === 'reached_pickup');

	const loadTrip = async (showRefresh = false) => {
		try {
			if (showRefresh) setRefreshing(true); else setLoading(true);
			let found = null;
			try {
				found = await getTransportById(transportId);
			} catch {
				const uid = user?.id || user?._id;
				if (!uid) throw new Error('User not found');
				const data = await listTransportByUser(uid);
				found = (data.transports || []).find(t => t._id === transportId);
			}
			if (!found) throw new Error('Not found');
			const normalized = { ...found };
			
			// Preserve exact status from database - only normalize if missing
			// Valid statuses: 'pending', 'accepted', 'in_transit', 'in_progress', 'delivered', 'completed', 'cancelled'
			if (!normalized.status || normalized.status.trim() === '') {
				// Only fallback to boolean field if status is completely missing
				if (normalized.rideAccepted) {
					normalized.status = 'accepted';
				} else {
					normalized.status = 'pending';
				}
			} else {
				// Preserve exact status from database (trim whitespace but keep value)
				normalized.status = normalized.status.trim();
			}
			if (normalized.captainRef && typeof normalized.captainRef === 'string') {
				try {
					const cap = await getCaptainById(normalized.captainRef);
					normalized.captainRef = cap?.agent || cap?.captain || cap?.data || cap || { _id: normalized.captainRef };
				} catch (e) { /* ignore */ }
			}
			setTrip(normalized);
		} catch (e) {
			// console.error('Error loading transport:', e);
			Alert.alert('Error', e.message || 'Failed to load trip');
		} finally {
			setLoading(false);
			setRefreshing(false);
		}
	};

	useEffect(() => {
		loadTrip();
		const intervalId = setInterval(() => loadTrip(true), 10000);
		let cleanup = false;
		let activeSocket = null;
		let acceptedHandler;
		let updateHandler;
		let reconnectHandler;

		getSocketAsync().then((socket) => {
			if (cleanup || !socket) return;
			activeSocket = socket;

			acceptedHandler = (payload) => {
				if (payload?.ride?._id === transportId) {
					if (payload.ride) {
						setTrip(prev => ({ ...(prev || {}), ...payload.ride }));
					}
					loadTrip(true);
				}
			};
			updateHandler = (payload) => {
				if (payload?.ride?._id === transportId) {
					if (payload.ride) {
						setTrip(prev => ({ ...(prev || {}), ...payload.ride }));
					}
					loadTrip(true);
				}
			};
			reconnectHandler = () => {
				socket.emit('user:subscribe-ride', { rideId: transportId });
			};

			socket.emit('user:subscribe-ride', { rideId: transportId });
			socket.on('ride-accepted', acceptedHandler);
			socket.on('ride-updated', updateHandler);
			socket.on('connect', reconnectHandler);
		});

		return () => {
			cleanup = true;
			clearInterval(intervalId);
			if (activeSocket) {
				if (acceptedHandler) activeSocket.off('ride-accepted', acceptedHandler);
				if (updateHandler) activeSocket.off('ride-updated', updateHandler);
				if (reconnectHandler) activeSocket.off('connect', reconnectHandler);
			}
		};
	}, [transportId, user?.id]);

	if (loading && !trip) return <LoadingOverlay visible={true} />;
	if (!trip) return (
		<View style={styles.container}><Text style={styles.errorText}>Trip not found</Text></View>
	);

	const status = STATUS_CONFIG[trip.status] || STATUS_CONFIG.pending;

	return (
		<View style={styles.container}>
			<LoadingOverlay visible={loading && !refreshing} />
			<ResponsiveScreen>
			<ScrollView contentContainerStyle={styles.content}>
				<View style={styles.header}>
					<Text style={styles.title}>Trip #{trip._id?.slice(-6)}</Text>
					<View style={[styles.statusBadge, { backgroundColor: status.color }]}>
						<Text style={styles.statusIcon}>{status.icon}</Text>
						<Text style={styles.statusText}>{status.label}</Text>
					</View>
				</View>
				<Text style={styles.description}>{status.description}</Text>

				{/* Share OTP (pickup phase) — visible without scrolling on every
				    screen size, phones AND tablets. */}
				{(trip.status === 'accepted' || trip.status === 'reached_pickup') && trip.otp?.code && (
					<View style={styles.shareOtpCard}>
						<Text style={styles.shareOtpTitle}>Ride Verification Code</Text>
						<Text style={styles.shareOtpSubtitle}>
							Share this code with your captain when they arrive
						</Text>
						<View style={styles.shareOtpRow}>
							{String(trip.otp.code).split('').map((digit, index) => (
								<View key={index} style={styles.shareOtpDigitBox}>
									<Text style={styles.shareOtpDigit} adjustsFontSizeToFit minimumFontScale={0.6}>{digit}</Text>
								</View>
							))}
						</View>
					</View>
				)}

				<View style={styles.detailsCard}>
					<Text style={styles.cardTitle}>Ride Details</Text>
					<View style={styles.detailRow}><Text style={styles.detailLabel}>Fare:</Text><Text style={styles.detailValue}>₹{typeof trip.fareEstimate === 'number' ? trip.fareEstimate.toFixed(2) : trip.fareEstimate}</Text></View>
					<View style={styles.detailRow}><Text style={styles.detailLabel}>Vehicle:</Text><Text style={styles.detailValue}>{trip.vehicleType}</Text></View>
					<View style={styles.detailRow}><Text style={styles.detailLabel}>Distance:</Text><Text style={styles.detailValue}>{trip.distanceKm} km</Text></View>
				</View>

				<View style={styles.detailsCard}>
					<Text style={styles.cardTitle}>Route</Text>
					<View style={styles.locationRow}><Text style={styles.locationLabel}>From:</Text><Text style={styles.locationValue}>{trip.pickup?.address}</Text></View>
					<View style={styles.locationRow}><Text style={styles.locationLabel}>To:</Text><Text style={styles.locationValue}>{trip.destination?.address}</Text></View>
				</View>

				{(trip.status === 'accepted' || trip.status === 'in_progress' || trip.status === 'in_transit' || trip.status === 'delivered' || trip.status === 'completed') && trip.captainRef && (
					<View style={styles.detailsCard}>
						<Text style={styles.cardTitle}>Captain Details</Text>
					<View style={styles.captainRow}>
						{trip.captainRef.driverVehiclePhotoUrl ? (
							<Image 
								source={{ uri: trip.captainRef.driverVehiclePhotoUrl }} 
								style={styles.captainAvatarImage}
							/>
						) : (
							<View style={styles.captainAvatar}>
								<Ionicons name="person" size={22} color="#fff" />
							</View>
						)}
						<View style={{ flex: 1 }}>
							<Text style={styles.captainName}>{trip.captainRef.fullName || trip.captainRef.name || 'Assigned Captain'}</Text>
							{Boolean(trip.captainRef.vehicleNumber) && (
								<View style={styles.captainInfoRow}>
									<Ionicons name="car-outline" size={14} color={Colors.mutedText} />
									<Text style={styles.captainMeta}>{trip.captainRef.vehicleNumber}</Text>
								</View>
							)}
							{Boolean(trip.captainRef.phone) && (
								<View style={styles.captainInfoRow}>
									<Ionicons name="call-outline" size={14} color={Colors.mutedText} />
									<Text style={styles.captainMeta}>{trip.captainRef.phone}</Text>
								</View>
							)}
						</View>
						{Boolean(trip.captainRef.phone) && (
							<TouchableOpacity style={styles.callBtn} onPress={() => Linking.openURL(`tel:${trip.captainRef.phone}`)}>
								<Ionicons name="call" size={18} color="#fff" />
							</TouchableOpacity>
						)}
					</View>
					<Text style={styles.captainSubtext}>Your captain will contact you soon</Text>
					</View>
				)}

				{/* Route Map (if accepted) */}
				{(trip.status === 'accepted' || trip.status === 'in_progress' || trip.status === 'in_transit' || trip.status === 'delivered' || trip.status === 'completed') && trip.pickup && trip.destination && (
					<View style={styles.detailsCard}>
						<Text style={styles.cardTitle}>Route Map</Text>
						<RouteMap
							pickup={{ lat: trip.pickup.lat, lng: trip.pickup.lng }}
							drop={{ lat: trip.destination.lat || trip.destination.coords?.lat, lng: trip.destination.lng || trip.destination.coords?.lng }}
							captainLocation={captainLocation}
							style={styles.mapImage}
						/>
					</View>
				)}
			</ScrollView>
			</ResponsiveScreen>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: Colors.background },
	content: { padding: Spacing.xl },
	header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
	title: { fontSize: 22, fontWeight: '800', color: Colors.text },
	statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.lg },
	statusIcon: { fontSize: 16, marginRight: Spacing.xs },
	statusText: { color: '#fff', fontWeight: '700', fontSize: 12 },
	description: { color: Colors.mutedText, marginBottom: Spacing.lg },
	detailsCard: { backgroundColor: '#fff', borderRadius: Radius.lg, padding: Spacing.lg, marginBottom: Spacing.md, borderWidth: 1, borderColor: Colors.border },
	cardTitle: { fontSize: 16, fontWeight: '700', color: Colors.text, marginBottom: Spacing.md },
	detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.sm },
	detailLabel: { color: Colors.mutedText },
	detailValue: { color: Colors.text, fontWeight: '600' },
	locationRow: { marginBottom: 6 },
	locationLabel: { color: Colors.mutedText, fontSize: 12, marginBottom: 2 },
	locationValue: { color: Colors.text, fontWeight: '500' },
	captainRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.sm },
	captainAvatar: { width: 42, height: 42, borderRadius: 12, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
	captainAvatarImage: { width: 42, height: 42, borderRadius: 12, backgroundColor: Colors.border },
	captainInfoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
	captainName: { color: Colors.text, fontWeight: '700', marginBottom: 4 },
	captainMeta: { color: Colors.mutedText, fontSize: 12 },
	captainSubtext: { color: Colors.mutedText, fontSize: 12 },
	// Map Image
	mapImage: {
		width: '100%',
		height: 200,
		borderRadius: Radius.md,
		marginTop: Spacing.sm
	},
	callBtn: { backgroundColor: Colors.success || '#34C759', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
	errorText: { textAlign: 'center', color: Colors.error || '#FF3B30', fontSize: 16, marginTop: Spacing.xl },
	// Share-OTP (pickup phase) display card
	shareOtpCard: {
		backgroundColor: '#fff',
		borderRadius: Radius.lg,
		padding: Spacing.lg,
		marginBottom: Spacing.md,
		borderWidth: 2,
		borderColor: '#007AFF',
	},
	shareOtpTitle: { fontSize: 16, fontWeight: '800', color: Colors.text, textAlign: 'center' },
	shareOtpSubtitle: { fontSize: 12, color: Colors.mutedText, textAlign: 'center', marginTop: 2, marginBottom: Spacing.md },
	shareOtpRow: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		justifyContent: 'center',
		gap: 12,
	},
	shareOtpDigitBox: {
		width: 56,
		height: 64,
		borderRadius: Radius.md,
		backgroundColor: '#F0F7FF',
		borderWidth: 1.5,
		borderColor: '#007AFF',
		alignItems: 'center',
		justifyContent: 'center',
	},
	shareOtpDigit: { fontSize: 28, fontWeight: '900', color: '#007AFF', letterSpacing: 2 },
});


