import React, { useEffect, useCallback } from 'react';
import { Stack } from 'expo-router';
import { TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
	Poppins_400Regular,
	Poppins_500Medium,
	Poppins_600SemiBold,
	Poppins_700Bold,
	Poppins_800ExtraBold,
} from '@expo-google-fonts/poppins';
import { Colors } from '../constants/colors';
import { AuthProvider } from '../context/AuthContext';
import { AlertProvider } from '../context/AlertContext';
import { NotificationProvider } from '../context/NotificationContext';

SplashScreen.preventAutoHideAsync();

TextInput.defaultProps = TextInput.defaultProps || {};
TextInput.defaultProps.underlineColorAndroid = 'transparent';
TextInput.defaultProps.selectionColor = '#BBF7D0';
TextInput.defaultProps.cursorColor = '#16A34A';

export default function RootLayout() {
	const [fontsLoaded, fontError] = useFonts({
		'Poppins': Poppins_400Regular,
		'Poppins_400Regular': Poppins_400Regular,
		'Poppins_500Medium': Poppins_500Medium,
		'Poppins_600SemiBold': Poppins_600SemiBold,
		'Poppins_700Bold': Poppins_700Bold,
		'Poppins_800ExtraBold': Poppins_800ExtraBold,
	});

	const onLayoutRootView = useCallback(async () => {
		if (fontsLoaded || fontError) {
			await SplashScreen.hideAsync();
		}
	}, [fontsLoaded, fontError]);

	useEffect(() => {
		onLayoutRootView();
	}, [onLayoutRootView]);

	if (!fontsLoaded && !fontError) {
		return null;
	}

	return (
		<SafeAreaProvider>
			<SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }} edges={['bottom']}>
				<GestureHandlerRootView style={{ flex: 1 }}>
					<KeyboardAvoidingView
						style={{ flex: 1 }}
						behavior={Platform.OS === 'ios' ? 'padding' : undefined}
					>
						<AlertProvider>
							<NotificationProvider>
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
							</NotificationProvider>
						</AlertProvider>
					</KeyboardAvoidingView>
				</GestureHandlerRootView>
			</SafeAreaView>
		</SafeAreaProvider>
	);
}
