import api, { API_ENDPOINTS } from '../config/api';

export const uploadProfileImage = async (imageDataURI) => {
  try {
    // Try to use the dedicated image upload endpoint if available
    // If not available, this will fail and we can fall back to using updateProfile
    const response = await api.post('/business/auth/me/image', {
      file: imageDataURI,
    });

    return response.data;
  } catch (error) {
    // If dedicated endpoint doesn't exist, we'll need to handle it differently
    // For now, return error so EditProfile can handle it
    console.warn('Profile image upload endpoint may not be available:', error);
    throw error;
  }
};

export const updateProfile = async (profileData) => {
  try {
    const endpoint = API_ENDPOINTS.AUTH.UPDATE_PROFILE;
    const fullUrl = `${api.defaults.baseURL}${endpoint}`;
    console.log('[ProfileService] Updating profile:');
    console.log('[ProfileService] - Endpoint:', endpoint);
    console.log('[ProfileService] - Full URL:', fullUrl);
    console.log('[ProfileService] - Data:', JSON.stringify(profileData, null, 2));
    
    const response = await api.put(endpoint, profileData);
    console.log('[ProfileService] Update response:', JSON.stringify(response.data, null, 2));
    return { success: true, user: response.data.user };
  } catch (error) {
    const fullUrl = `${api.defaults.baseURL}${API_ENDPOINTS.AUTH.UPDATE_PROFILE}`;
    console.error('[ProfileService] Update error:');
    console.error('[ProfileService] - Full URL attempted:', fullUrl);
    console.error('[ProfileService] - Error status:', error.response?.status);
    console.error('[ProfileService] - Error statusText:', error.response?.statusText);
    console.error('[ProfileService] - Error data:', error.response?.data);
    console.error('[ProfileService] - Error message:', error.message);
    console.error('[ProfileService] - Full error:', error);
    
    return {
      success: false,
      error: error.response?.data?.message || error.response?.data?.error || 'Profile update failed',
    };
  }
};

