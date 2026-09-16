import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius } from '../constants/colors';
import { useRouter } from 'expo-router';
import ResponsiveScreen from './ResponsiveScreen';

export default function SafetyScreen() {
    const router = useRouter();

    const safetyRules = [
        {
            title: "Personal Safety",
            icon: "shield-checkmark",
            rules: [
                "Always verify the driver/captain's identity before boarding",
                "Share your trip/parcel details with a trusted contact",
                "Keep emergency contacts updated in your profile",
                "Use the in-app emergency button if you feel unsafe"
            ]
        },
        {
            title: "Package Safety",
            icon: "cube",
            rules: [
                "Ensure your package is properly sealed and labeled",
                "Don't send cash, valuables, or prohibited items",
                "Take photos of your package before shipping",
                "Keep the tracking number safe for reference"
            ]
        },
        {
            title: "Payment Safety",
            icon: "card",
            rules: [
                "Always use secure payment methods through the app",
                "Avoid cash transactions outside the app",
                "Verify payment receipts and keep them safe",
                "Report any suspicious payment requests immediately"
            ]
        },
        {
            title: "Vehicle Safety",
            icon: "car",
            rules: [
                "Ensure the vehicle matches the booking details",
                "Check that the driver has a valid license",
                "Fasten your seatbelt at all times",
                "Don't distract the driver while driving"
            ]
        },
        {
            title: "Data Safety",
            icon: "lock-closed",
            rules: [
                "Never share your account password with anyone",
                "Log out when using shared devices",
                "Keep your app updated to the latest version",
                "Report any suspicious account activity immediately"
            ]
        },
        {
            title: "General Guidelines",
            icon: "information-circle",
            rules: [
                "Respect drivers, delivery partners, and other users",
                "Follow local traffic and safety regulations",
                "Contact customer support for any concerns",
                "Read and understand terms of service before booking"
            ]
        }
    ];

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <View style={styles.header}>
                <TouchableOpacity 
                    style={styles.backButton}
                    onPress={() => router.back()}
                >
                    <Ionicons name="arrow-back" size={24} color={Colors.text} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Safety</Text>
                <View style={styles.placeholder} />
            </View>
            
            <ResponsiveScreen>
            <ScrollView
                style={styles.content}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.introSection}>
                    <Ionicons name="shield-checkmark" size={48} color={Colors.primary} />
                    <Text style={styles.introTitle}>Your Safety Matters</Text>
                    <Text style={styles.introText}>
                        Follow these guidelines to ensure a safe experience
                    </Text>
                </View>

                {safetyRules.map((section, index) => (
                    <View key={index} style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <Ionicons name={section.icon} size={24} color={Colors.primary} />
                            <Text style={styles.sectionTitle}>{section.title}</Text>
                        </View>
                        <View style={styles.rulesContainer}>
                            {section.rules.map((rule, ruleIndex) => (
                                <View key={ruleIndex} style={styles.ruleItem}>
                                    <View style={styles.bullet}>
                                        <Ionicons name="checkmark-circle" size={16} color={Colors.primary} />
                                    </View>
                                    <Text style={styles.ruleText}>{rule}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                ))}

                <View style={styles.emergencySection}>
                    <View style={styles.emergencyCard}>
                        <Ionicons name="warning" size={32} color={Colors.warning} />
                        <Text style={styles.emergencyTitle}>Emergency Contacts</Text>
                        <Text style={styles.emergencyText}>
                            In case of emergency, call: 100 (Police), 102 (Ambulance), 101 (Fire)
                        </Text>
                        <Text style={styles.emergencyText}>
                            App Support: 1800-XXX-XXXX
                        </Text>
                    </View>
                </View>
            </ScrollView>
            </ResponsiveScreen>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.background
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.md,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2
    },
    backButton: {
        padding: Spacing.sm,
        borderRadius: Radius.md,
        backgroundColor: Colors.background
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: Colors.text
    },
    placeholder: {
        width: 40,
        height: 40
    },
    content: {
        flex: 1
    },
    introSection: {
        backgroundColor: '#fff',
        padding: Spacing.xl,
        alignItems: 'center',
        marginBottom: Spacing.lg,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border
    },
    introTitle: {
        fontSize: 22,
        fontWeight: '800',
        color: Colors.text,
        marginTop: Spacing.md,
        marginBottom: Spacing.xs
    },
    introText: {
        fontSize: 14,
        color: Colors.mutedText,
        textAlign: 'center'
    },
    section: {
        marginBottom: Spacing.lg,
        paddingHorizontal: Spacing.lg
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: Spacing.md,
        gap: Spacing.sm
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: Colors.text
    },
    rulesContainer: {
        backgroundColor: '#fff',
        borderRadius: Radius.lg,
        padding: Spacing.lg,
        borderWidth: 1,
        borderColor: Colors.border,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 2
    },
    ruleItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: Spacing.md
    },
    bullet: {
        marginRight: Spacing.sm,
        marginTop: 2
    },
    ruleText: {
        fontSize: 14,
        color: Colors.mutedText,
        lineHeight: 20,
        flex: 1
    },
    emergencySection: {
        padding: Spacing.lg,
        paddingBottom: Spacing.xl
    },
    emergencyCard: {
        backgroundColor: '#FFF5F5',
        borderRadius: Radius.lg,
        padding: Spacing.lg,
        alignItems: 'center',
        borderWidth: 2,
        borderColor: Colors.warning,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 2
    },
    emergencyTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: Colors.text,
        marginTop: Spacing.md,
        marginBottom: Spacing.sm
    },
    emergencyText: {
        fontSize: 14,
        color: Colors.mutedText,
        textAlign: 'center',
        marginBottom: Spacing.xs
    }
});


