import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Colors } from '../constants/colors';
import ParcelTracking from '../components/ParcelTracking';
import BackButton from '../components/BackButton';

export default function ParcelDetailsScreen() {
    const { id } = useLocalSearchParams();

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <BackButton />
            <ParcelTracking parcelId={id} />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background }
});
