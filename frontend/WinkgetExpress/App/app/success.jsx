import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Colors, Spacing, Radius } from '../constants/colors';

export default function SuccessScreen() {
	const params = useLocalSearchParams();
	const router = useRouter();
	const message = params?.message || 'Request submitted successfully!';
	return (
		<SafeAreaView style={styles.container} edges={['top', 'bottom']}>
			<View style={styles.content}>
				<Text style={styles.title}>Success</Text>
				<Text style={styles.msg}>{message}</Text>
				<TouchableOpacity style={styles.btn} onPress={() => router.replace('/')}> 
					<Text style={styles.btnTxt}>Go to Home</Text>
				</TouchableOpacity>
			</View>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: Colors.background },
	// Constrain + center the success panel on tablets / wide windows.
	content: {
		flex: 1, padding: Spacing.xl, justifyContent: 'center',
		width: '100%', maxWidth: 560, alignSelf: 'center',
	},
	title: { fontSize: 28, fontWeight: '800', color: Colors.primary, marginBottom: Spacing.md },
	msg: { fontSize: 16, color: Colors.text, marginBottom: Spacing.xl },
	btn: { backgroundColor: Colors.primary, padding: Spacing.lg, borderRadius: Radius.lg, alignItems: 'center' },
	btnTxt: { color: '#fff', fontWeight: '700' },
});


