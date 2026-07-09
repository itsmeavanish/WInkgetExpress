import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Colors, Typography } from '../../constants/colors';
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
					backgroundColor: Colors.card,
					borderTopColor: Colors.border,
					borderTopWidth: 1,
					height: 56 + insets.bottom,
					paddingBottom: Math.max(insets.bottom, 6),
					paddingTop: 6,
					elevation: 8,
					shadowColor: Colors.shadowDark,
					shadowOffset: { width: 0, height: -2 },
					shadowOpacity: 1,
					shadowRadius: 8,
				},
				tabBarLabelStyle: { ...Typography.tabLabel },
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
