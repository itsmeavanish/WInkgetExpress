import React from 'react';
import { Tabs } from 'expo-router';
import { Colors } from '../../constants/colors';
import { Ionicons } from '@expo/vector-icons';
import HeaderTitle from '../../components/HeaderTitle';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function TabsLayout() {
	const insets = useSafeAreaInsets();
	return (
		<Tabs
			screenOptions={{
				headerShown: false,
				tabBarActiveTintColor: Colors.primary,
				tabBarInactiveTintColor: Colors.mutedText,
				tabBarStyle: { 
					backgroundColor: Colors.background, 
					borderTopColor: Colors.border, 
					height: 60 + insets.bottom, // Add safe area bottom to height
					paddingBottom: Math.max(insets.bottom, 8), // Use safe area bottom or minimum 8
					paddingTop: 8
				},
				tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
			}}
			initialRouteName="explore"
		>
			<Tabs.Screen
				name="explore"
				options={{
					title: 'Explore',
					tabBarIcon: ({ color, size, focused }) => (
						<Ionicons name={focused ? 'compass' : 'compass-outline'} color={color} size={size} />
					),
				}}
			/>
			<Tabs.Screen
				name="profile"
				options={{
					title: 'Profile',
					tabBarIcon: ({ color, size, focused }) => (
						<Ionicons name={focused ? 'person-circle' : 'person-circle-outline'} color={color} size={size} />
					),
				}}
			/>
		</Tabs>
	);
}


