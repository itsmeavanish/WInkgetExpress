import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, Platform, TextInput, KeyboardAvoidingView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Radius } from '../constants/colors';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Image as ExpoImage } from 'expo-image';
import { uploadProfileImage, updateProfile } from '../services/authService';
import LoadingOverlay from '../components/LoadingOverlay';
import { Alert as CustomAlert } from '../utils/alert';

export default function EditProfileScreen() {
	const { user, refreshProfile } = useAuth();
	const router = useRouter();
	const [imageModalVisible, setImageModalVisible] = useState(false);
	const [uploading, setUploading] = useState(false);
	const [saving, setSaving] = useState(false);
	const [localProfileImage, setLocalProfileImage] = useState(null);
	const [imageCacheKey, setImageCacheKey] = useState(Date.now());
	
	const [editValues, setEditValues] = useState({
		name: '',
		address: ''
	});

	// Initialize edit values when user data changes
	useEffect(() => {
		if (user) {
			setEditValues({
				name: user.name || '',
				address: user.address || ''
			});
		}
	}, [user?.name, user?.address]); // Update when name or address changes

	// Separate effect for profile image to ensure it updates when profileImage changes
	useEffect(() => {
		if (user?.profileImage) {
			// Remove any existing query params and add fresh cache bust
			const baseUrl = user.profileImage.split('?')[0];
			const imageUrl = `${baseUrl}?v=${Date.now()}`;
			setLocalProfileImage(imageUrl);
			setImageCacheKey(Date.now());
			console.log('Updated local profile image from user context:', imageUrl);
		} else if (user && !user.profileImage) {
			// User exists but no profile image
			setLocalProfileImage(null);
			setImageCacheKey(Date.now());
			console.log('User has no profile image');
		}
	}, [user?.profileImage]); // Only update when profileImage changes

	const handleImagePicker = async (source) => {
		try {
			let result;
			
			if (source === 'camera') {
				const { status } = await ImagePicker.requestCameraPermissionsAsync();
				if (status !== 'granted') {
					CustomAlert.alert('Permission Required', 'Camera permission is required to take a photo.');
					return;
				}
				result = await ImagePicker.launchCameraAsync({
					mediaTypes: ImagePicker.MediaTypeOptions.Images,
					allowsEditing: false, // We'll crop programmatically
					quality: 1.0, // Use full quality before cropping
					allowsMultipleSelection: false,
					exif: false,
					presentationStyle: 'fullScreen', // Better visibility
				});
			} else {
				const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
				if (status !== 'granted') {
					CustomAlert.alert('Permission Required', 'Photo library permission is required to select an image.');
					return;
				}
				result = await ImagePicker.launchImageLibraryAsync({
					mediaTypes: ImagePicker.MediaTypeOptions.Images,
					allowsEditing: false, // We'll crop programmatically
					quality: 1.0, // Use full quality before cropping
					allowsMultipleSelection: false,
					exif: false,
					presentationStyle: 'pageSheet', // Better UX on iOS
				});
			}

			if (!result.canceled && result.assets && result.assets[0]) {
				const asset = result.assets[0];
				if (asset.uri) {
					// Get image dimensions from asset
					const imageWidth = asset.width || 800;
					const imageHeight = asset.height || 800;
					
					// Calculate square crop from center
					const size = Math.min(imageWidth, imageHeight);
					const originX = (imageWidth - size) / 2;
					const originY = (imageHeight - size) / 2;

					// Crop image to square (1:1 aspect ratio) from center
					const croppedImage = await ImageManipulator.manipulateAsync(
						asset.uri,
						[
							{
								crop: {
									originX: Math.max(0, originX),
									originY: Math.max(0, originY),
									width: size,
									height: size,
								},
							},
							{ resize: { width: 800 } }, // Resize to reasonable size
						],
						{
							compress: 0.85,
							format: ImageManipulator.SaveFormat.JPEG,
						}
					);

					const imageUri = croppedImage.uri;
					// Update local image immediately for instant preview
					setLocalProfileImage(imageUri);
					setImageCacheKey(Date.now());
					// Upload directly after cropping
					await uploadImage(imageUri);
				}
			}
			setImageModalVisible(false);
		} catch (error) {
			console.error('Image picker error:', error);
			CustomAlert.alert('Error', 'Failed to pick image. Please try again.');
			setImageModalVisible(false);
		}
	};

	const uploadImage = async (imageUri) => {
		try {
			setUploading(true);
			
			let base64Data;
			
			// Handle file:// or http:// URIs
			if (imageUri.startsWith('data:')) {
				base64Data = imageUri;
			} else {
				// For local file URIs, we need to convert to base64
				const response = await fetch(imageUri);
				if (!response.ok) {
					throw new Error('Failed to load image');
				}
				const blob = await response.blob();
				
				base64Data = await new Promise((resolve, reject) => {
					const reader = new FileReader();
					reader.onloadend = () => {
						if (reader.result) {
							resolve(reader.result);
						} else {
							reject(new Error('Failed to convert image to base64'));
						}
					};
					reader.onerror = () => reject(new Error('Failed to read image file'));
					reader.readAsDataURL(blob);
				});
			}
			
			if (!base64Data || !base64Data.startsWith('data:image/')) {
				throw new Error('Invalid image format');
			}
			
			const sizeInMB = base64Data.length / (1024 * 1024);
			if (sizeInMB > 5) {
				throw new Error('Image is too large. Please select a smaller image.');
			}
			
			console.log('Uploading image, size:', (base64Data.length / 1024).toFixed(2), 'KB');
			
			const res = await uploadProfileImage(base64Data);
			
			if (res && res.success) {
				// Extract profile image URL from response
				const newImageUrl = res.profileImage || res.user?.profileImage;
				console.log('Upload response:', { profileImage: res.profileImage, userImage: res.user?.profileImage, fullRes: res });
				
				if (!newImageUrl) {
					console.warn('No profile image URL in response:', res);
					// Still refresh profile - the database should have the updated image
					console.log('Refreshing profile to get updated image from database...');
				} else {
					// Update local image immediately for instant feedback
					const separator = newImageUrl.includes('?') ? '&' : '?';
					const cacheBustUrl = `${newImageUrl}${separator}t=${Date.now()}`;
					setLocalProfileImage(cacheBustUrl);
					setImageCacheKey(Date.now());
					console.log('Updated local profile image immediately:', cacheBustUrl);
				}
				
				// Refresh profile to update user context with new profileImage from database
				// This ensures the user state in context is updated with the latest profileImage
				console.log('Refreshing profile after image upload...');
				await refreshProfile();
				
				// Wait for React state to update in context
				// The useEffect watching user?.profileImage will automatically sync localProfileImage
				await new Promise(resolve => setTimeout(resolve, 300));
				
				CustomAlert.alert('Success', 'Profile image updated successfully!');
			} else {
				// Revert to original image on failure
				setLocalProfileImage(user?.profileImage || null);
				setImageCacheKey(Date.now());
				throw new Error(res?.message || 'Upload failed');
			}
		} catch (error) {
			console.error('Image upload error:', error);
			// Revert to original image on error
			setLocalProfileImage(user?.profileImage || null);
			setImageCacheKey(Date.now());
			const errorMessage = error.message || 'Failed to upload image. Please try again.';
			CustomAlert.alert('Error', errorMessage);
		} finally {
			setUploading(false);
		}
	};

	const handleSave = async () => {
		try {
			setSaving(true);
			const updateData = {
				name: editValues.name,
				phone: user?.phone || '',
				address: editValues.address
			};

			const res = await updateProfile(
				updateData.name,
				updateData.phone,
				updateData.address,
				null
			);

			if (res && res.success) {
				if (res.user) {
					setEditValues({
						name: res.user.name || '',
						address: res.user.address || ''
					});
				}
				// Wait for profile refresh to complete before navigating back
				await refreshProfile();
				// Small delay to ensure state updates propagate
				await new Promise(resolve => setTimeout(resolve, 300));
				CustomAlert.alert('Success', 'Profile updated successfully!');
				router.back();
			} else {
				throw new Error(res?.message || 'Update failed');
			}
		} catch (error) {
			console.error('Update error:', error);
			CustomAlert.alert('Error', error.message || 'Failed to update profile. Please try again.');
		} finally {
			setSaving(false);
		}
	};

	return (
		<SafeAreaView style={styles.container} edges={['top']}>
			<KeyboardAvoidingView 
				style={styles.keyboardContainer}
				behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
				keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
			>
				<LoadingOverlay visible={uploading || saving} />
				
				{/* Header */}
				<View style={styles.header}>
				<TouchableOpacity 
					style={styles.backButton}
					onPress={() => router.back()}
				>
					<Ionicons name="arrow-back" size={24} color={Colors.text} />
				</TouchableOpacity>
				<Text style={styles.headerTitle}>Edit Profile</Text>
				<View style={styles.placeholder} />
			</View>

			<ScrollView 
				style={styles.content}
				showsVerticalScrollIndicator={false}
				contentContainerStyle={styles.contentContainer}
			>
				{/* Profile Photo Section */}
				<View style={styles.profilePhotoSection}>
					<View style={styles.profilePhotoContainer}>
						{(localProfileImage || user?.profileImage) ? (
							<ExpoImage 
								source={{ 
									uri: localProfileImage || user.profileImage,
									cacheKey: `profile-${imageCacheKey}`
								}} 
								style={styles.profilePhoto}
								contentFit="cover"
								transition={300}
								cachePolicy="memory-disk"
								onError={(error) => {
									console.error('Image load error:', error);
									// Fallback to user profile image if local image fails
									if (localProfileImage && localProfileImage !== user?.profileImage) {
										setLocalProfileImage(user?.profileImage || null);
										setImageCacheKey(Date.now());
									}
								}}
							/>
						) : (
							<View style={styles.profilePhotoPlaceholder}>
								<Ionicons name="person" size={50} color={Colors.primary} />
							</View>
						)}
						{uploading && (
							<View style={styles.uploadingOverlay}>
								<View style={styles.uploadingIndicator}>
									<Ionicons name="cloud-upload" size={24} color="#fff" />
								</View>
							</View>
						)}
						<TouchableOpacity 
							style={[styles.editPhotoButton, (uploading || saving) && styles.editPhotoButtonDisabled]}
							onPress={() => !uploading && !saving && setImageModalVisible(true)}
							activeOpacity={0.7}
							disabled={uploading || saving}
						>
							<Ionicons name="camera" size={18} color="#fff" />
						</TouchableOpacity>
					</View>
					<Text style={styles.photoHint}>
						{uploading ? 'Uploading...' : saving ? 'Saving...' : 'Tap camera icon to change photo'}
					</Text>
				</View>

				{/* Name Field */}
				<View style={styles.fieldContainer}>
					<Text style={styles.fieldLabel}>Name</Text>
					<TextInput
						style={styles.fieldInput}
						value={editValues.name}
						onChangeText={(text) => setEditValues({ ...editValues, name: text })}
						placeholder="Enter name"
						placeholderTextColor={Colors.mutedText}
					/>
				</View>

				{/* Address Field */}
				<View style={styles.fieldContainer}>
					<Text style={styles.fieldLabel}>Address</Text>
					<TextInput
						style={[styles.fieldInput, styles.fieldInputMultiline]}
						value={editValues.address}
						onChangeText={(text) => setEditValues({ ...editValues, address: text })}
						placeholder="Enter address"
						placeholderTextColor={Colors.mutedText}
						multiline
						numberOfLines={4}
						textAlignVertical="top"
					/>
				</View>

				{/* Email Field - Non-editable */}
				<View style={styles.fieldContainer}>
					<Text style={styles.fieldLabel}>Email</Text>
					<Text style={styles.fieldNonEditable}>{user?.email || '-'}</Text>
				</View>

				{/* Phone Field - Non-editable */}
				{user?.phone && (
					<View style={styles.fieldContainer}>
						<Text style={styles.fieldLabel}>Phone</Text>
						<Text style={styles.fieldNonEditable}>{user.phone}</Text>
					</View>
				)}

				{/* Save Button */}
				<TouchableOpacity
					style={[styles.saveButton, (!editValues.name.trim() || saving) && styles.saveButtonDisabled]}
					onPress={handleSave}
					disabled={!editValues.name.trim() || saving}
					activeOpacity={0.7}
				>
					<Text style={styles.saveButtonText}>
						{saving ? 'Saving...' : 'Save Changes'}
					</Text>
				</TouchableOpacity>
			</ScrollView>

			{/* Image Picker Modal */}
			<Modal
				visible={imageModalVisible}
				transparent={true}
				animationType="slide"
				onRequestClose={() => setImageModalVisible(false)}
			>
				<View style={styles.modalOverlay}>
					<TouchableOpacity 
						style={styles.modalOverlayTouchable}
						activeOpacity={1}
						onPress={() => setImageModalVisible(false)}
					/>
					<View style={styles.modalContent}>
						{/* Modal Handle */}
						<View style={styles.modalHandle} />
						
						<View style={styles.modalHeader}>
							<Text style={styles.modalTitle}>Change Profile Photo</Text>
							<TouchableOpacity 
								onPress={() => setImageModalVisible(false)}
								style={styles.modalCloseButton}
								activeOpacity={0.7}
							>
								<Ionicons name="close" size={24} color={Colors.text} />
							</TouchableOpacity>
						</View>
						
						<Text style={styles.modalSubtitle}>Select a source to update your profile picture</Text>
						
						<View style={styles.modalOptions}>
							<TouchableOpacity
								style={styles.modalOption}
								onPress={() => {
									setImageModalVisible(false);
									handleImagePicker('camera');
								}}
								activeOpacity={0.7}
							>
								<View style={[styles.modalOptionIcon, styles.modalOptionIconCamera]}>
									<Ionicons name="camera" size={32} color={Colors.primary} />
								</View>
								<Text style={styles.modalOptionText}>Take Photo</Text>
								<Text style={styles.modalOptionSubtext}>Capture a new photo</Text>
							</TouchableOpacity>
							
							<TouchableOpacity
								style={styles.modalOption}
								onPress={() => {
									setImageModalVisible(false);
									handleImagePicker('gallery');
								}}
								activeOpacity={0.7}
							>
								<View style={[styles.modalOptionIcon, styles.modalOptionIconGallery]}>
									<Ionicons name="images" size={32} color={Colors.primary} />
								</View>
								<Text style={styles.modalOptionText}>Choose from Gallery</Text>
								<Text style={styles.modalOptionSubtext}>Select an existing photo</Text>
							</TouchableOpacity>
						</View>
						
						<TouchableOpacity
							style={styles.modalCancelButton}
							onPress={() => setImageModalVisible(false)}
							activeOpacity={0.7}
						>
							<Text style={styles.modalCancelText}>Cancel</Text>
						</TouchableOpacity>
					</View>
				</View>
			</Modal>
			</KeyboardAvoidingView>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: Colors.background
	},
	keyboardContainer: {
		flex: 1
	},
	header: {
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
	headerTitle: {
		fontSize: 18,
		fontWeight: '800',
		color: Colors.text
	},
	placeholder: {
		width: 40,
		height: 40
	},
	content: {
		flex: 1
	},
	contentContainer: {
		padding: Spacing.lg,
		paddingBottom: Spacing.xl
	},
	profilePhotoSection: {
		alignItems: 'center',
		marginBottom: Spacing.xl
	},
	profilePhotoContainer: {
		position: 'relative',
		marginBottom: Spacing.sm
	},
	profilePhoto: {
		width: 120,
		height: 120,
		borderRadius: 60,
		borderWidth: 4,
		borderColor: Colors.primary,
		backgroundColor: '#F0FDF4',
		overflow: 'hidden'
	},
	profilePhotoPlaceholder: {
		width: 120,
		height: 120,
		borderRadius: 60,
		backgroundColor: '#F0FDF4',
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
		elevation: 6,
		zIndex: 10
	},
	editPhotoButtonDisabled: {
		opacity: 0.5,
		backgroundColor: Colors.mutedText
	},
	uploadingOverlay: {
		position: 'absolute',
		top: 0,
		left: 0,
		right: 0,
		bottom: 0,
		backgroundColor: 'rgba(0, 0, 0, 0.5)',
		borderRadius: 60,
		alignItems: 'center',
		justifyContent: 'center',
		zIndex: 5
	},
	uploadingIndicator: {
		backgroundColor: Colors.primary,
		width: 50,
		height: 50,
		borderRadius: 25,
		alignItems: 'center',
		justifyContent: 'center',
		shadowColor: '#000',
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.3,
		shadowRadius: 8,
		elevation: 8
	},
	photoHint: {
		fontSize: 12,
		color: Colors.mutedText,
		marginTop: Spacing.xs
	},
	fieldContainer: {
		marginBottom: Spacing.lg
	},
	fieldLabel: {
		fontSize: 14,
		fontWeight: '700',
		color: Colors.text,
		marginBottom: Spacing.sm
	},
	fieldInput: {
		backgroundColor: '#fff',
		borderWidth: 1,
		borderColor: Colors.border,
		borderRadius: Radius.md,
		paddingHorizontal: Spacing.md,
		paddingVertical: Spacing.md,
		fontSize: 16,
		color: Colors.text,
		fontWeight: '600'
	},
	fieldInputMultiline: {
		minHeight: 100,
		textAlignVertical: 'top',
		paddingTop: Spacing.md
	},
	fieldNonEditable: {
		fontSize: 16,
		color: Colors.mutedText,
		fontStyle: 'italic',
		paddingVertical: Spacing.sm,
		backgroundColor: '#fff',
		borderWidth: 1,
		borderColor: Colors.border,
		borderRadius: Radius.md,
		paddingHorizontal: Spacing.md
	},
	saveButton: {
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
	saveButtonDisabled: {
		backgroundColor: Colors.mutedText,
		opacity: 0.5
	},
	saveButtonText: {
		color: '#fff',
		fontWeight: '700',
		fontSize: 16
	},
	modalOverlay: {
		flex: 1,
		backgroundColor: 'rgba(0, 0, 0, 0.6)',
		justifyContent: 'flex-end'
	},
	modalOverlayTouchable: {
		flex: 1
	},
	modalContent: {
		backgroundColor: '#fff',
		borderTopLeftRadius: 24,
		borderTopRightRadius: 24,
		paddingTop: Spacing.md,
		paddingHorizontal: Spacing.xl,
		paddingBottom: Platform.OS === 'ios' ? Spacing.xxl + 30 : Spacing.xxl + 10,
		width: '100%',
		maxHeight: '60%',
		shadowColor: '#000',
		shadowOffset: { width: 0, height: -4 },
		shadowOpacity: 0.1,
		shadowRadius: 12,
		elevation: 20
	},
	modalHandle: {
		width: 40,
		height: 4,
		backgroundColor: Colors.mutedText,
		opacity: 0.3,
		borderRadius: 2,
		alignSelf: 'center',
		marginBottom: Spacing.lg
	},
	modalHeader: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
		marginBottom: Spacing.sm
	},
	modalTitle: {
		fontSize: 24,
		fontWeight: '800',
		color: Colors.text,
		flex: 1
	},
	modalCloseButton: {
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: Colors.background,
		alignItems: 'center',
		justifyContent: 'center'
	},
	modalSubtitle: {
		fontSize: 15,
		color: Colors.mutedText,
		marginBottom: Spacing.xl,
		lineHeight: 20
	},
	modalOptions: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		marginBottom: Spacing.xl,
		gap: Spacing.md
	},
	modalOption: {
		flex: 1,
		alignItems: 'center',
		padding: Spacing.xl,
		backgroundColor: '#F9FAFB',
		borderRadius: Radius.lg,
		borderWidth: 2,
		borderColor: '#E5E7EB',
		minHeight: 160,
		justifyContent: 'center',
		shadowColor: Colors.shadow,
		shadowOffset: { width: 0, height: 2 },
		shadowOpacity: 0.05,
		shadowRadius: 4,
		elevation: 2
	},
	modalOptionIcon: {
		width: 70,
		height: 70,
		borderRadius: 35,
		alignItems: 'center',
		justifyContent: 'center',
		marginBottom: Spacing.md
	},
	modalOptionIconCamera: {
		backgroundColor: '#F0FDF4',
		borderWidth: 2,
		borderColor: Colors.primary
	},
	modalOptionIconGallery: {
		backgroundColor: '#EFF6FF',
		borderWidth: 2,
		borderColor: '#3B82F6'
	},
	modalOptionText: {
		fontSize: 16,
		fontWeight: '700',
		color: Colors.text,
		textAlign: 'center',
		marginBottom: Spacing.xs
	},
	modalOptionSubtext: {
		fontSize: 12,
		color: Colors.mutedText,
		textAlign: 'center'
	},
	modalCancelButton: {
		marginTop: Spacing.lg,
		paddingVertical: Spacing.md + 4,
		alignItems: 'center',
		backgroundColor: Colors.background,
		borderRadius: Radius.md
	},
	modalCancelText: {
		fontSize: 16,
		fontWeight: '700',
		color: Colors.text
	},
});


