import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { Text, TextInput, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Colors } from '../constants/colors';
import { AuthProvider } from '../context/AuthContext';
import { AlertProvider } from '../context/AlertContext';
import HeaderTitle from '../components/HeaderTitle';

export default function RootLayout() {
    useEffect(() => {
        // Apply global default font family
        if (Text && TextInput) {
            Text.defaultProps = Text.defaultProps || {};
            Text.defaultProps.style = [{ fontFamily: 'Poppins' }, Text.defaultProps.style];
            TextInput.defaultProps = TextInput.defaultProps || {};
            TextInput.defaultProps.style = [{ fontFamily: 'Poppins' }, TextInput.defaultProps.style];
        }
    }, []);
	return (
		<SafeAreaProvider>
			<GestureHandlerRootView style={{ flex: 1, backgroundColor: Colors.background }}>
				<AlertProvider>
					<AuthProvider>
						<Stack screenOptions={{ headerShown: false }}>
						<Stack.Screen name="login" />
						<Stack.Screen name="signup" />
						<Stack.Screen name="index" />
						<Stack.Screen name="(tabs)" />
						<Stack.Screen name="success" />
						<Stack.Screen name="parcel-details" />
						<Stack.Screen name="parcel-tracking" />
						<Stack.Screen name="packers-tracking" />
						<Stack.Screen name="transport-tracking" />
						<Stack.Screen name="packers-history" />
						<Stack.Screen name="history" />
						<Stack.Screen name="help" />
						<Stack.Screen name="safety" />
						<Stack.Screen name="edit-profile" />
					</Stack>
				</AuthProvider>
			</AlertProvider>
		</GestureHandlerRootView>
		</SafeAreaProvider>
	);
}


