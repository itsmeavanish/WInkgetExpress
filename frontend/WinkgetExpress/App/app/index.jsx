import React, { useEffect } from 'react';
import { View, Text, StyleSheet, StatusBar, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Colors } from '../constants/colors';
import { useAuth } from '../context/AuthContext';

// Auth gate / splash. The old version rendered a service grid that pushed
// non-existent routes (local-parcel, truck-booking, ...) — a guaranteed
// expo-router crash if tapped during the auth-resolution window.
// Service selection lives on /(tabs)/explore.
export default function HomeScreen() {
	const router = useRouter();
	const { user, loading } = useAuth();
	useEffect(() => {
		if (!loading) {
			if (!user) router.replace('/login'); else router.replace('/(tabs)/explore');
		}
	}, [loading, user]);
	return (
		<SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
			<StatusBar barStyle="dark-content" />
			<View style={styles.container}>
				<Text style={styles.brand}>Winkget Express</Text>
				<Text style={styles.tagline}>Book rides, parcels & more</Text>
				{loading && <ActivityIndicator size="large" color={Colors.primary || '#F7B500'} style={{ marginTop: 24 }} />}
			</View>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safe: { flex: 1, backgroundColor: Colors.background },
	container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
	brand: {
		fontSize: 32,
		fontWeight: '800',
		color: Colors.text,
		textAlign: 'center',
	},
	tagline: {
		fontSize: 15,
		color: Colors.text,
		opacity: 0.6,
		marginTop: 8,
		textAlign: 'center',
	},
});
