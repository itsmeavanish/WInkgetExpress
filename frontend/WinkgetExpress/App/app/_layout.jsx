import React from 'react';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Colors } from '../constants/colors';
import { AuthProvider } from '../context/AuthContext';
import HeaderTitle from '../components/HeaderTitle';

export default function RootLayout() {
	return (
		<GestureHandlerRootView style={{ flex: 1 }}>
			<AuthProvider>
				<Stack screenOptions={{ headerShown: false }}>
					<Stack.Screen name="login" />
					<Stack.Screen name="signup" />
					<Stack.Screen name="index" />
					<Stack.Screen name="(tabs)" />
					<Stack.Screen name="success" />
					<Stack.Screen name="parcel-details" />
					<Stack.Screen name="local-parcel" />
					<Stack.Screen name="truck-booking" />
					<Stack.Screen name="truck-booking-form" />
					<Stack.Screen name="all-india-parcel" />
					<Stack.Screen name="cab-booking" />
					<Stack.Screen name="bike-ride" />
					<Stack.Screen name="packers-movers" />
					<Stack.Screen name="captain/index" />
					<Stack.Screen name="history" />
				</Stack>
			</AuthProvider>
		</GestureHandlerRootView>
	);
}


