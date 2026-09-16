import React, { forwardRef, useImperativeHandle, useRef, useState, useEffect } from ‘react’;
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, Modal, Animated, Easing, Pressable } from ‘react-native’;
import { Ionicons } from ‘@expo/vector-icons’;
import { Colors, Spacing, Radius } from ‘../constants/colors’;
import { useResponsive } from ‘../hooks/useResponsive’;

const WaitingDrawer = forwardRef(({ onCancel, nearbyCaptains, totalNotified, rejections }, ref) => {
	const [visible, setVisible] = useState(false);
	const translateY = useRef(new Animated.Value(300)).current;
	const pulseAnim = useRef(new Animated.Value(1)).current;
	// Center the sheet as a capped column on tablets; null (full width) on phones.
	const { centeredSurfaceInsets } = useResponsive();

	useEffect(() => {
		if (!visible) return;
		const pulse = Animated.loop(
			Animated.sequence([
				Animated.timing(pulseAnim, { toValue: 1.15, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
				Animated.timing(pulseAnim, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
			])
		);
		pulse.start();
		return () => pulse.stop();
	}, [visible]);

	const open = () => {
		setVisible(true);
		requestAnimationFrame(() => {
			Animated.timing(translateY, { toValue: 0, duration: 280, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
		});
	};

	const close = () => {
		Animated.timing(translateY, { toValue: 300, duration: 200, easing: Easing.in(Easing.ease), useNativeDriver: true }).start(() => setVisible(false));
	};

	useImperativeHandle(ref, () => ({ open, close }));

	const pendingCount = totalNotified != null && rejections != null
		? Math.max(0, totalNotified - rejections)
		: null;

	return (
		<Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
			<Pressable style={styles.backdrop} onPress={close} />
			<Animated.View style={[styles.sheet, centeredSurfaceInsets, { transform: [{ translateY }] }]}>
				<View style={styles.handle} />
				<View style={styles.content}>
					<Animated.View style={[styles.loaderCard, { transform: [{ scale: pulseAnim }] }]}>
						<ActivityIndicator size="large" color={Colors.primary} />
					</Animated.View>
					<Text style={styles.title}>Finding your captain…</Text>
					<Text style={styles.subtitle}>Hang tight! We’re connecting you with the best match.</Text>

					<View style={styles.captainTracker}>
						<View style={styles.trackerHeader}>
							<Ionicons name="radio-outline" size={16} color={Colors.primary} />
							<Text style={styles.trackerTitle}>Captain Search Status</Text>
						</View>

						{totalNotified == null ? (
							<View style={styles.trackerLoadingRow}>
								<ActivityIndicator size="small" color={Colors.primary} />
								<Text style={styles.trackerLoadingText}>Looking for captains near you…</Text>
							</View>
						) : (
							<>
								<View style={styles.trackerStats}>
									<View style={styles.trackerStatItem}>
										<View style={[styles.trackerDot, { backgroundColor: Colors.primary }]} />
										<Text style={styles.trackerStatValue}>{totalNotified}</Text>
										<Text style={styles.trackerStatLabel}>Notified</Text>
									</View>

									<View style={styles.trackerStatItem}>
										<View style={[styles.trackerDot, { backgroundColor: ‘#F59E0B’ }]} />
										<Text style={styles.trackerStatValue}>{pendingCount != null ? pendingCount : 0}</Text>
										<Text style={styles.trackerStatLabel}>Reviewing</Text>
									</View>

									<View style={styles.trackerStatItem}>
										<View style={[styles.trackerDot, { backgroundColor: ‘#EF4444’ }]} />
										<Text style={styles.trackerStatValue}>{rejections || 0}</Text>
										<Text style={styles.trackerStatLabel}>Declined</Text>
									</View>
								</View>

								{totalNotified > 0 && (
									<View style={styles.progressContainer}>
										<View style={styles.progressBar}>
											{rejections > 0 && (
												<View style={[styles.progressFillDeclined, { flex: rejections }]} />
											)}
											{pendingCount > 0 && (
												<View style={[styles.progressFillPending, { flex: pendingCount }]} />
											)}
										</View>
									</View>
								)}

								{totalNotified === 0 && (
									<Text style={styles.noCaptainsText}>No captains in your area yet. We’ll keep trying.</Text>
								)}
							</>
						)}
					</View>

					<View style={styles.nearbyBadge}>
						<Ionicons name="location-outline" size={14} color={Colors.primary} />
						<Text style={styles.nearbyText}>
							{nearbyCaptains != null ? `${nearbyCaptains} captain${nearbyCaptains !== 1 ? ‘s’ : ‘’} available nearby` : ‘Checking availability…’}
						</Text>
					</View>

					{onCancel ? (
						<TouchableOpacity style={styles.cancelBtn} onPress={() => { onCancel(); close(); }}>
							<Text style={styles.cancelText}>Cancel Ride</Text>
						</TouchableOpacity>
					) : null}
				</View>
			</Animated.View>
		</Modal>
	);
});

const styles = StyleSheet.create({
	backdrop: { flex: 1, backgroundColor: ‘rgba(2,6,23,0.35)’ },
	sheet: {
		position: ‘absolute’, left: 0, right: 0, bottom: 0, backgroundColor: ‘rgba(255,255,255,0.97)’, borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl, paddingBottom: Spacing.lg,
		shadowColor: Colors.shadow, shadowOffset: { width: 0, height: -10 }, shadowOpacity: 0.15, shadowRadius: 20
	},
	handle: { alignSelf: ‘center’, width: 44, height: 5, borderRadius: 3, backgroundColor: Colors.border, marginTop: Spacing.md },
	content: { padding: Spacing.xl, alignItems: ‘center’, gap: Spacing.sm },
	loaderCard: { backgroundColor: ‘#fff’, padding: 16, borderRadius: 16, shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 16, elevation: 3 },
	title: { fontSize: 17, fontWeight: ‘800’, color: Colors.text, marginTop: Spacing.sm },
	subtitle: { color: Colors.mutedText, textAlign: ‘center’, fontSize: 13 },
	captainTracker: {
		width: ‘100%’,
		marginTop: Spacing.md,
		backgroundColor: ‘#F8FAFC’,
		borderRadius: Radius.md,
		padding: 14,
		borderWidth: 1,
		borderColor: ‘#E2E8F0’,
	},
	trackerHeader: {
		flexDirection: ‘row’,
		alignItems: ‘center’,
		gap: 6,
		marginBottom: 12,
	},
	trackerTitle: {
		fontSize: 13,
		fontWeight: ‘700’,
		color: Colors.text,
		letterSpacing: 0.2,
	},
	trackerStats: {
		flexDirection: ‘row’,
		justifyContent: ‘space-around’,
	},
	trackerStatItem: {
		alignItems: ‘center’,
		gap: 3,
	},
	trackerDot: {
		width: 8,
		height: 8,
		borderRadius: 4,
	},
	trackerStatValue: {
		fontSize: 18,
		fontWeight: ‘800’,
		color: Colors.text,
	},
	trackerStatLabel: {
		fontSize: 11,
		color: Colors.mutedText,
		fontWeight: ‘500’,
	},
	progressContainer: {
		marginTop: 12,
	},
	progressBar: {
		flexDirection: ‘row’,
		height: 4,
		borderRadius: 2,
		backgroundColor: ‘#E2E8F0’,
		overflow: ‘hidden’,
	},
	progressFillDeclined: {
		backgroundColor: ‘#EF4444’,
		borderRadius: 2,
	},
	progressFillPending: {
		backgroundColor: ‘#F59E0B’,
		borderRadius: 2,
	},
	nearbyBadge: {
		flexDirection: ‘row’,
		alignItems: ‘center’,
		gap: 4,
		marginTop: 4,
		paddingVertical: 6,
		paddingHorizontal: 12,
		backgroundColor: ‘#EFF6FF’,
		borderRadius: Radius.sm,
	},
	nearbyText: {
		fontSize: 12,
		color: Colors.primary,
		fontWeight: ‘600’,
	},
	trackerLoadingRow: {
		flexDirection: ‘row’,
		alignItems: ‘center’,
		justifyContent: ‘center’,
		gap: 8,
		paddingVertical: 8,
	},
	trackerLoadingText: {
		fontSize: 12,
		color: Colors.mutedText,
		fontWeight: ‘500’,
	},
	noCaptainsText: {
		fontSize: 11,
		color: ‘#F59E0B’,
		fontWeight: ‘500’,
		textAlign: ‘center’,
		marginTop: 8,
	},
	cancelBtn: { marginTop: Spacing.md, backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border, paddingVertical: Spacing.md, paddingHorizontal: Spacing.lg, borderRadius: Radius.lg },
	cancelText: { color: Colors.text, fontWeight: ‘700’ },
});

WaitingDrawer.displayName = ‘WaitingDrawer’;

export default WaitingDrawer;


