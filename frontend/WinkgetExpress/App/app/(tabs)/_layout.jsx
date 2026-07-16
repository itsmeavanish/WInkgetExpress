import React from 'react';
import { View, StyleSheet, TouchableOpacity, Text, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Colors, Typography } from '../../constants/colors';

export default function TabsLayout() {
	function CustomTabBar({ state, navigation }) {
		const tabs = [
			{ name: 'explore', label: 'Explore', icon: 'compass-outline', iconActive: 'compass' },
			{ name: 'profile', label: 'Profile', icon: 'person-circle-outline', iconActive: 'person-circle' },
		];

		return (
			<View style={styles.tabBarContainer}>
				{tabs.map((tab) => {
					const isActive = state.routes[state.index].name === tab.name;
					return (
						<TouchableOpacity
							key={tab.name}
							style={styles.tabItem}
							onPress={() => navigation.navigate(tab.name)}
							activeOpacity={0.8}
						>
							<Ionicons
								name={isActive ? tab.iconActive : tab.icon}
								size={24}
								color={isActive ? Colors.primary : '#64748B'}
							/>
							<Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
								{tab.label}
							</Text>
						</TouchableOpacity>
					);
				})}
			</View>
		);
	}

	return (
		<Tabs
			tabBar={(props) => <CustomTabBar {...props} />}
			screenOptions={{ headerShown: false }}
			initialRouteName="explore"
		>
			<Tabs.Screen name="explore" />
			<Tabs.Screen name="profile" />
		</Tabs>
	);
}

const styles = StyleSheet.create({
	tabBarContainer: {
		position: 'absolute',
		left: 0,
		right: 0,
		bottom: 0,
		backgroundColor: '#FFFFFF',
		height: 56,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-around',
		borderTopWidth: 1,
		borderTopColor: '#E2E8F0',
		elevation: 8,
		shadowColor: '#000',
		shadowOffset: { width: 0, height: -2 },
		shadowOpacity: 0.08,
		shadowRadius: 8,
	},
	tabItem: {
		alignItems: 'center',
		justifyContent: 'center',
		flex: 1,
		height: '100%',
	},
	tabLabel: {
		fontSize: 11,
		fontWeight: '600',
		color: '#64748B',
		marginTop: 2,
	},
	tabLabelActive: {
		color: Colors.primary,
	},
});
