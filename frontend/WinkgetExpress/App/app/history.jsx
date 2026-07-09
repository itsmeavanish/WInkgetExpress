import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ParcelHistory from '../components/ParcelHistory';
import { Colors } from '../constants/colors';

export default function HistoryScreen() {
    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ParcelHistory serviceType="parcel" />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
});


