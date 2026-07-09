import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Radius } from '../../constants/colors';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useRouter, useFocusEffect } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import ParcelHistory from '../../components/ParcelHistory';
import PackersHistory from '../../components/PackersHistory';
import LoadingOverlay from '../../components/LoadingOverlay';
import { useCallback } from 'react';

export default function ProfileScreen() {
	const { user, logout, refreshProfile } = useAuth();
	const router = useRouter();
	const [activeView, setActiveView] = useState('profile'); // 'profile' or 'history'
	const [historyType, setHistoryType] = useState('parcel'); // 'parcel', 'transport', 'packers'
	const [refreshing, setRefreshing] = useState(false);
	const [imageCacheKey, setImageCacheKey] = useState(Date.now());
	const [refreshTrigger, setRefreshTrigger] = useState(0); // Force re-render after profile update

	// Watch for user changes and update UI immediately, especially profileImage
	useEffect(() => {
		if (user) {
			// Update cache key when user data changes to force image reload
			const newCacheKey = Date.now();
			setImageCacheKey(newCacheKey);
			setRefreshTrigger(prev => prev + 1);
			// // console.log('User state updated in profile screen:', {
			// 	name: user.name,
			// 	hasImage: !!user.profileImage,
			// 	profileImageUrl: user.profileImage
			// });
		}
	}, [user?.name, user?.phone, user?.email, user?.address, user?.profileImage]);

	// Refresh profile data from database on every screen focus (especially after editing profile)
	// Also reset activeView to 'profile' when screen comes into focus
	useFocusEffect(
		useCallback(() => {
			// Reset to profile view when screen is focused
			setActiveView('profile');

			const refreshProfileData = async () => {
				try {
					// // console.log('Profile screen focused - fetching user data from database...');
					setRefreshing(true);

					// Always fetch fresh data from backend API
					await refreshProfile();

					// Longer delay to ensure React state updates have fully propagated in AuthContext
					await new Promise(resolve => setTimeout(resolve, 300));

					// Force component re-render by updating trigger and cache key
					// This ensures the UI updates even if React hasn't detected the state change yet
					setRefreshTrigger(prev => prev + 1);
					setImageCacheKey(Date.now());

					// // console.log('Profile data refreshed successfully - UI will update automatically');
				} catch (err) {
					// console.error('Failed to refresh profile:', err);
					// Still update cache key even if refresh fails to attempt image reload
					setImageCacheKey(Date.now());
					setRefreshTrigger(prev => prev + 1);
				} finally {
					setRefreshing(false);
				}
			};

			// Refresh whenever screen comes into focus, regardless of activeView
			// This ensures data is fresh after returning from edit-profile or any other screen
			refreshProfileData();
		}, [refreshProfile])
	);

	const onLogout = async () => {
		await logout();
		router.replace('/login');
	};

	const handleMenuPress = (item) => {
		switch (item) {
			case 'help':
				router.push('/help');
				break;
			case 'parcel':
				setActiveView('history');
				setHistoryType('parcel');
				break;
			case 'myrides':
				setActiveView('history');
				setHistoryType('transport');
				break;
			case 'packers':
				setActiveView('history');
				setHistoryType('packers');
				break;
			case 'safety':
				router.push('/safety');
				break;
			case 'logout':
				onLogout();
				break;
			default:
				break;
		}
	};

	const renderProfileContent = () => {
		return (
			<ScrollView style={styles.profileContent} showsVerticalScrollIndicator={false}>
				<Text style={styles.heading}>Profile</Text>

				{/* User Info Card - Enhanced Beautiful Design */}
				<TouchableOpacity
					key={`user-info-${refreshTrigger}-${user?.id || user?.email || 'default'}`}
					style={styles.userInfoCard}
					activeOpacity={0.95}
					onPress={() => router.push('/edit-profile')}
				>
					<View style={styles.userInfoTop}>
						<View style={styles.userInfoLeft}>
							<View style={styles.profilePhotoContainer}>
								{user?.profileImage ? (
									<ExpoImage
										key={`profile-img-${user.profileImage}-${refreshTrigger}-${imageCacheKey}`}
										source={{
											uri: (() => {
												// Add cache bust parameters to ensure fresh image loads
												// Include profileImage URL in the cache bust to detect URL changes
												const baseUrl = user.profileImage.split('?')[0];
												const urlHash = user.profileImage.split('/').pop() || '';
												// Use imageCacheKey and refreshTrigger for cache busting
												return `${baseUrl}?v=${imageCacheKey}&refresh=${refreshTrigger}&hash=${urlHash.substring(0, 8)}`;
											})(),
											cacheKey: `profile-${user.profileImage?.split('/').pop() || 'default'}-${imageCacheKey}-${refreshTrigger}`
										}}
										style={styles.profilePhotoSmall}
										contentFit="cover"
										transition={200}
										cachePolicy="memory-disk"
										onError={(error) => {
											// console.error('Profile image load error:', error);
										}}
										onLoad={() => {
											// // console.log('Profile image loaded successfully:', user.profileImage);
										}}
									/>
								) : (
									<View style={styles.profilePhotoPlaceholderSmall}>
										<Ionicons name="person" size={36} color={Colors.primary} />
									</View>
								)}
							</View>
							<View style={styles.userInfoText}>
								<Text style={styles.userName}>{user?.name || 'User Name'}</Text>
								<Text style={styles.userPhone}>{user?.phone || user?.email || '-'}</Text>
							</View>
						</View>
						<View style={styles.editIndicator}>
							<Ionicons name="chevron-forward" size={22} color={Colors.primary} />
						</View>
					</View>
					<View style={styles.userInfoDivider} />
					<TouchableOpacity
						style={styles.userInfoBottom}
						activeOpacity={0.7}
						onPress={() => { }}
					>
						<View style={styles.userInfoBottomLeft}>
							<View style={styles.ratingIconContainer}>
								<Ionicons name="star" size={18} color="#FFD700" />
							</View>
							<Text style={styles.userRating}>5.00 My Rating</Text>
						</View>
						<Ionicons name="chevron-forward" size={18} color={Colors.mutedText} />
					</TouchableOpacity>
				</TouchableOpacity>

				{/* Menu Items List */}
				<View style={styles.menuSection}>
					<TouchableOpacity
						style={styles.menuItem}
						onPress={() => handleMenuPress('help')}
						activeOpacity={0.7}
					>
						<View style={styles.menuItemLeft}>
							<View style={styles.menuIconContainer}>
								<Ionicons name="help-circle-outline" size={22} color={Colors.text} />
							</View>
							<Text style={styles.menuItemText}>Help</Text>
						</View>
						<Ionicons name="chevron-forward" size={20} color={Colors.mutedText} />
					</TouchableOpacity>

					<View style={styles.menuDivider} />

					<TouchableOpacity
						style={styles.menuItem}
						onPress={() => handleMenuPress('parcel')}
						activeOpacity={0.7}
					>
						<View style={styles.menuItemLeft}>
							<View style={styles.menuIconContainer}>
								<Ionicons name="cube-outline" size={22} color={Colors.text} />
							</View>
							<Text style={styles.menuItemText}>Parcels</Text>
						</View>
						<Ionicons name="chevron-forward" size={20} color={Colors.mutedText} />
					</TouchableOpacity>

					<View style={styles.menuDivider} />

					<TouchableOpacity
						style={styles.menuItem}
						onPress={() => handleMenuPress('myrides')}
						activeOpacity={0.7}
					>
						<View style={styles.menuItemLeft}>
							<View style={styles.menuIconContainer}>
								<Ionicons name="time-outline" size={22} color={Colors.text} />
							</View>
							<Text style={styles.menuItemText}>My Rides</Text>
						</View>
						<Ionicons name="chevron-forward" size={20} color={Colors.mutedText} />
					</TouchableOpacity>

					<View style={styles.menuDivider} />

					<TouchableOpacity
						style={styles.menuItem}
						onPress={() => handleMenuPress('packers')}
						activeOpacity={0.7}
					>
						<View style={styles.menuItemLeft}>
							<View style={styles.menuIconContainer}>
								<Ionicons name="home-outline" size={22} color={Colors.text} />
							</View>
							<Text style={styles.menuItemText}>Packers and Movers</Text>
						</View>
						<Ionicons name="chevron-forward" size={20} color={Colors.mutedText} />
					</TouchableOpacity>

					<View style={styles.menuDivider} />

					<TouchableOpacity
						style={styles.menuItem}
						onPress={() => handleMenuPress('safety')}
						activeOpacity={0.7}
					>
						<View style={styles.menuItemLeft}>
							<View style={styles.menuIconContainer}>
								<Ionicons name="shield-checkmark-outline" size={22} color={Colors.text} />
							</View>
							<Text style={styles.menuItemText}>Safety</Text>
						</View>
						<Ionicons name="chevron-forward" size={20} color={Colors.mutedText} />
					</TouchableOpacity>

					<View style={styles.menuDivider} />

					<TouchableOpacity
						style={styles.menuItem}
						onPress={() => handleMenuPress('logout')}
						activeOpacity={0.7}
					>
						<View style={styles.menuItemLeft}>
							<View style={styles.menuIconContainer}>
								<Ionicons name="log-out-outline" size={22} color={Colors.text} />
							</View>
							<Text style={styles.menuItemText}>Logout</Text>
						</View>
						<Ionicons name="chevron-forward" size={20} color={Colors.mutedText} />
					</TouchableOpacity>
				</View>
			</ScrollView>
		);
	};


	const renderHistoryView = () => {
		const renderContent = () => {
			switch (historyType) {
				case 'parcel':
					return <ParcelHistory serviceType="parcel" />;
				case 'transport':
					return <ParcelHistory serviceType="transport" />;
				case 'packers':
					return <PackersHistory />;
				default:
					return <ParcelHistory serviceType="parcel" />;
			}
		};

		return (
			<View style={styles.historyContainer}>
				<View style={styles.historyHeader}>
					<TouchableOpacity
						style={styles.backButton}
						onPress={() => setActiveView('profile')}
					>
						<Ionicons name="arrow-back" size={24} color={Colors.text} />
					</TouchableOpacity>
					<Text style={styles.historyTitle}>
						{historyType === 'parcel' ? 'Parcel History' :
							historyType === 'transport' ? 'My Rides' :
								'Packers & Movers'}
					</Text>
					<View style={styles.placeholder} />
				</View>
				{renderContent()}
			</View>
		);
	};

	if (activeView === 'history') {
		return (
			<SafeAreaView style={styles.container} edges={['top']}>
				<KeyboardAvoidingView
					style={styles.keyboardContainer}
					behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
					keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
				>
					<LoadingOverlay visible={refreshing} />
					{renderHistoryView()}
				</KeyboardAvoidingView>
			</SafeAreaView>
		);
	}

	return (
		<SafeAreaView style={styles.container} edges={['top']}>
			<KeyboardAvoidingView
				style={styles.keyboardContainer}
				behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
				keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
			>
				<LoadingOverlay visible={refreshing} />
				{renderProfileContent()}
			</KeyboardAvoidingView>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: Colors.background },
	keyboardContainer: { flex: 1 },
	heading: {
		fontSize: 22,
		fontWeight: '800',
		color: Colors.text,
		marginBottom: Spacing.lg,
		paddingHorizontal: Spacing.lg
	},
	userInfoCard: {
		backgroundColor: '#fff',
		borderRadius: Radius.xl,
		padding: Spacing.xl,
		marginHorizontal: Spacing.lg,
		marginBottom: Spacing.lg,
		borderWidth: 0,
		shadowColor: Colors.primary,
		shadowOffset: { width: 0, height: 8 },
		shadowOpacity: 0.15,
		shadowRadius: 16,
		elevation: 8,
		overflow: 'hidden',
		position: 'relative'
	},
	userInfoTop: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		marginBottom: Spacing.md
	},
	userInfoLeft: {
		flexDirection: 'row',
		alignItems: 'center',
		flex: 1
	},
	editIndicator: {
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: Colors.background,
		alignItems: 'center',
		justifyContent: 'center'
	},
	ratingIconContainer: {
		width: 28,
		height: 28,
		borderRadius: 14,
		backgroundColor: '#FFF9E6',
		alignItems: 'center',
		justifyContent: 'center'
	},
	profilePhotoContainer: {
		marginRight: Spacing.xl + Spacing.md,
		position: 'relative'
	},
	profilePhotoSmall: {
		width: 70,
		height: 70,
		borderRadius: 35,
		borderWidth: 3,
		borderColor: Colors.primary,
		shadowColor: Colors.primary,
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.3,
		shadowRadius: 8,
		elevation: 6
	},
	profilePhotoPlaceholderSmall: {
		width: 70,
		height: 70,
		borderRadius: 35,
		backgroundColor: Colors.primaryLight,
		borderWidth: 3,
		borderColor: Colors.primary,
		alignItems: 'center',
		justifyContent: 'center',
		shadowColor: Colors.primary,
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.3,
		shadowRadius: 8,
		elevation: 6
	},
	userInfoText: {
		flex: 1,
		marginLeft: Spacing.xs
	},
	userName: {
		fontSize: 20,
		fontWeight: '800',
		color: Colors.text,
		marginBottom: 6,
		letterSpacing: 0.3
	},
	userPhone: {
		fontSize: 14,
		color: Colors.mutedText,
		fontWeight: '500'
	},
	userInfoDivider: {
		height: 1,
		backgroundColor: '#E5E7EB',
		marginVertical: Spacing.lg,
		marginHorizontal: -Spacing.lg,
		opacity: 0.5
	},
	userInfoBottom: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		paddingVertical: Spacing.xs,
		paddingHorizontal: Spacing.sm,
		backgroundColor: '#F9FAFB',
		borderRadius: Radius.md,
		marginHorizontal: -Spacing.xl,
		marginTop: Spacing.xs
	},
	userInfoBottomLeft: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: Spacing.sm,
		paddingLeft: Spacing.xl
	},
	userRating: {
		fontSize: 15,
		fontWeight: '700',
		color: Colors.text,
		letterSpacing: 0.2
	},
	menuSection: {
		backgroundColor: '#fff',
		borderRadius: Radius.lg,
		marginHorizontal: Spacing.lg,
		marginBottom: Spacing.lg,
		borderWidth: 1,
		borderColor: Colors.border,
		shadowColor: Colors.shadow,
		shadowOffset: { width: 0, height: 6 },
		shadowOpacity: 0.08,
		shadowRadius: 12,
		elevation: 2,
		overflow: 'hidden'
	},
	menuItem: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		padding: Spacing.lg,
		paddingVertical: Spacing.md + 4
	},
	menuItemLeft: {
		flexDirection: 'row',
		alignItems: 'center',
		flex: 1
	},
	menuIconContainer: {
		marginRight: Spacing.md
	},
	menuItemText: {
		fontSize: 16,
		fontWeight: '600',
		color: Colors.text
	},
	menuDivider: {
		height: 1,
		backgroundColor: '#F3F4F6',
		marginLeft: Spacing.lg + 22 + Spacing.md
	},
	historyHeader: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		paddingHorizontal: Spacing.lg,
		paddingVertical: Spacing.md,
		backgroundColor: '#fff',
		borderBottomWidth: 1,
		borderBottomColor: Colors.border,
		shadowColor: Colors.shadow,
		shadowOffset: { width: 0, height: 2 },
		shadowOpacity: 0.1,
		shadowRadius: 4,
		elevation: 2
	},
	backButton: {
		padding: Spacing.sm,
		borderRadius: Radius.md,
		backgroundColor: Colors.background
	},
	historyTitle: {
		fontSize: 18,
		fontWeight: '800',
		color: Colors.text
	},
	placeholder: {
		width: 40,
		height: 40
	},
	card: {
		backgroundColor: '#fff', borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.lg, padding: Spacing.lg, marginBottom: Spacing.lg,
		shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 2
	},
	label: {
		color: Colors.mutedText,
		marginTop: 8
	},
	value: {
		color: Colors.text,
		fontWeight: '700',
		flex: 1
	},
	nonEditableValue: {
		color: Colors.mutedText,
		fontStyle: 'italic'
	},
	infoValueContainer: {
		flex: 1,
		alignItems: 'flex-end'
	},
	valueContainer: {
		flexDirection: 'row',
		alignItems: 'center',
		flex: 1,
		justifyContent: 'flex-end',
		gap: Spacing.xs
	},
	editIconBtn: {
		padding: 4,
		marginLeft: Spacing.xs
	},
	editContainer: {
		flex: 1,
		width: '100%'
	},
	editInput: {
		backgroundColor: '#F9FAFB',
		borderWidth: 1,
		borderColor: Colors.primary,
		borderRadius: Radius.md,
		paddingHorizontal: Spacing.md,
		paddingVertical: Spacing.sm,
		fontSize: 15,
		color: Colors.text,
		minWidth: 150,
		fontWeight: '600'
	},
	editInputMultiline: {
		minHeight: 80,
		textAlignVertical: 'top',
		paddingTop: Spacing.sm
	},
	editActions: {
		flexDirection: 'row',
		justifyContent: 'flex-end',
		gap: Spacing.sm,
		marginTop: Spacing.xs
	},
	editActionBtn: {
		padding: 4
	},
	btn: {
		backgroundColor: Colors.primary,
		padding: Spacing.lg,
		borderRadius: Radius.lg,
		alignItems: 'center',
		justifyContent: 'center',
		flexDirection: 'row',
		marginTop: Spacing.md,
		marginBottom: Spacing.xl,
		shadowColor: Colors.primary,
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.3,
		shadowRadius: 8,
		elevation: 4
	},
	btnTxt: {
		color: '#fff',
		fontWeight: '700',
		fontSize: 16
	},
	historyContainer: {
		flex: 1,
		backgroundColor: Colors.background
	},
	profileContent: {
		flex: 1,
		paddingTop: Spacing.lg
	},
	profilePhotoSection: {
		alignItems: 'center',
		marginBottom: Spacing.xl
	},
	profilePhotoContainerDetails: {
		position: 'relative',
		marginBottom: Spacing.md
	},
	profilePhoto: {
		width: 120,
		height: 120,
		borderRadius: 60,
		borderWidth: 4,
		borderColor: Colors.primary,
		backgroundColor: Colors.primaryLight,
		overflow: 'hidden'
	},
	profilePhotoPlaceholder: {
		width: 120,
		height: 120,
		borderRadius: 60,
		backgroundColor: Colors.primaryLight,
		borderWidth: 4,
		borderColor: Colors.primary,
		alignItems: 'center',
		justifyContent: 'center'
	},
	editPhotoButton: {
		position: 'absolute',
		bottom: 0,
		right: 0,
		width: 40,
		height: 40,
		borderRadius: 20,
		backgroundColor: Colors.primary,
		alignItems: 'center',
		justifyContent: 'center',
		borderWidth: 3,
		borderColor: '#fff',
		shadowColor: Colors.primary,
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.3,
		shadowRadius: 8,
		elevation: 6
	},
	infoRow: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'flex-start',
		paddingVertical: Spacing.sm
	},
	infoLabelContainer: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: Spacing.xs,
		flex: 1
	},
	divider: {
		height: 1,
		backgroundColor: '#F3F4F6',
		marginVertical: Spacing.xs
	},
	modalOverlay: {
		flex: 1,
		backgroundColor: 'rgba(0, 0, 0, 0.5)',
		justifyContent: 'flex-end',
		alignItems: 'center'
	},
	modalContent: {
		backgroundColor: '#fff',
		borderTopLeftRadius: Radius.xl,
		borderTopRightRadius: Radius.xl,
		padding: Spacing.xl,
		paddingBottom: Platform.OS === 'ios' ? Spacing.xxl + 20 : Spacing.xxl,
		width: '100%',
		maxHeight: '50%'
	},
	modalTitle: {
		fontSize: 22,
		fontWeight: '800',
		color: Colors.text,
		marginBottom: Spacing.xs,
		textAlign: 'center'
	},
	modalSubtitle: {
		fontSize: 14,
		color: Colors.mutedText,
		textAlign: 'center',
		marginBottom: Spacing.xl
	},
	modalOptions: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		marginBottom: Spacing.xl,
		gap: Spacing.md,
		paddingHorizontal: Spacing.sm
	},
	modalOption: {
		flex: 1,
		alignItems: 'center',
		padding: Spacing.lg,
		backgroundColor: '#F9FAFB',
		borderRadius: Radius.lg,
		borderWidth: 2,
		borderColor: Colors.border,
		minHeight: 140,
		justifyContent: 'center'
	},
	modalOptionIcon: {
		width: 60,
		height: 60,
		borderRadius: 30,
		backgroundColor: Colors.primaryLight,
		alignItems: 'center',
		justifyContent: 'center',
		marginBottom: Spacing.sm
	},
	modalOptionText: {
		fontSize: 14,
		fontWeight: '600',
		color: Colors.text,
		textAlign: 'center'
	},
	modalCancelButton: {
		marginTop: Spacing.md,
		paddingVertical: Spacing.md,
		alignItems: 'center'
	},
	modalCancelText: {
		fontSize: 16,
		fontWeight: '600',
		color: Colors.mutedText
	},
	editModalContentWrapper: {
		width: '100%',
		maxHeight: '90%',
		justifyContent: 'flex-end'
	},
	editModalContent: {
		backgroundColor: '#fff',
		borderTopLeftRadius: Radius.xl,
		borderTopRightRadius: Radius.xl,
		padding: Spacing.xl,
		paddingBottom: Platform.OS === 'ios' ? Spacing.xxl + 20 : Spacing.xxl,
		maxHeight: '90%'
	},
	editModalHeader: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
		marginBottom: Spacing.xl
	},
	editModalTitle: {
		fontSize: 24,
		fontWeight: '800',
		color: Colors.text
	},
	editModalCloseBtn: {
		padding: Spacing.xs,
		borderRadius: Radius.md
	},
	editProfilePhotoSection: {
		alignItems: 'center',
		marginBottom: Spacing.xl
	},
	editProfilePhotoContainer: {
		position: 'relative',
		marginBottom: Spacing.sm
	},
	editProfilePhoto: {
		width: 120,
		height: 120,
		borderRadius: 60,
		borderWidth: 4,
		borderColor: Colors.primary,
		backgroundColor: Colors.primaryLight,
		overflow: 'hidden'
	},
	editProfilePhotoPlaceholder: {
		width: 120,
		height: 120,
		borderRadius: 60,
		backgroundColor: Colors.primaryLight,
		borderWidth: 4,
		borderColor: Colors.primary,
		alignItems: 'center',
		justifyContent: 'center'
	},
	editPhotoHint: {
		fontSize: 12,
		color: Colors.mutedText,
		marginTop: Spacing.xs
	},
	editFieldContainer: {
		marginBottom: Spacing.lg
	},
	editFieldLabel: {
		fontSize: 14,
		fontWeight: '700',
		color: Colors.text,
		marginBottom: Spacing.sm
	},
	editFieldInput: {
		backgroundColor: '#F9FAFB',
		borderWidth: 1,
		borderColor: Colors.border,
		borderRadius: Radius.md,
		paddingHorizontal: Spacing.md,
		paddingVertical: Spacing.md,
		fontSize: 16,
		color: Colors.text,
		fontWeight: '600'
	},
	editFieldInputMultiline: {
		minHeight: 100,
		textAlignVertical: 'top',
		paddingTop: Spacing.md
	},
	editFieldNonEditable: {
		fontSize: 16,
		color: Colors.mutedText,
		fontStyle: 'italic',
		paddingVertical: Spacing.sm
	},
	editSaveButton: {
		backgroundColor: Colors.primary,
		padding: Spacing.lg,
		borderRadius: Radius.lg,
		alignItems: 'center',
		justifyContent: 'center',
		marginTop: Spacing.md,
		shadowColor: Colors.primary,
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.3,
		shadowRadius: 8,
		elevation: 4
	},
	editSaveButtonDisabled: {
		backgroundColor: Colors.mutedText,
		opacity: 0.5
	},
	editSaveButtonText: {
		color: '#fff',
		fontWeight: '700',
		fontSize: 16
	},
});



