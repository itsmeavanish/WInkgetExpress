import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'auth_token';

export async function saveToken(token) {
	if (!token || token === 'null' || token === 'undefined') {
		await deleteToken();
		return;
	}
	try { 
		await SecureStore.setItemAsync(TOKEN_KEY, token, { keychainAccessible: SecureStore.WHEN_UNLOCKED }); 
	} catch (e) {
		// console.warn('SecureStore save failed, using AsyncStorage fallback:', e.message);
	}
	try {
		await AsyncStorage.setItem(TOKEN_KEY, token);
	} catch (e) {
		// console.error('AsyncStorage save failed:', e.message);
	}
}

export async function getToken() {
	try { 
		const secureToken = await SecureStore.getItemAsync(TOKEN_KEY); 
		if (secureToken && secureToken !== 'null' && secureToken !== 'undefined') return secureToken;
	} catch (e) {
		// console.warn('SecureStore get failed, trying AsyncStorage:', e.message);
	}
	try {
		const token = await AsyncStorage.getItem(TOKEN_KEY);
		if (token && token !== 'null' && token !== 'undefined') return token;
		return null;
	} catch (e) {
		// console.error('AsyncStorage get failed:', e.message);
		return null;
	}
}

export async function deleteToken() {
	try { 
		await SecureStore.deleteItemAsync(TOKEN_KEY); 
	} catch (e) {}
	try {
		await AsyncStorage.removeItem(TOKEN_KEY);
	} catch (e) {}
}


