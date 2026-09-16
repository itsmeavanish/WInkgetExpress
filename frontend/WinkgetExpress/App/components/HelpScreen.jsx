import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius } from '../constants/colors';
import { useRouter } from 'expo-router';
import ResponsiveScreen from './ResponsiveScreen';

export default function HelpScreen() {
    const router = useRouter();

    const faqs = [
        {
            question: "How do I book a parcel?",
            answer: "Go to the Explore tab, select 'Parcel' service, fill in the pickup and delivery addresses, add receiver details, and confirm your booking. You'll receive a booking confirmation with tracking details."
        },
        {
            question: "How can I track my order?",
            answer: "You can track your order from the Profile page. Click on 'Parcel' to see your parcel history, then select any order to view real-time tracking updates."
        },
        {
            question: "What payment methods are accepted?",
            answer: "We accept cash on delivery, UPI, credit/debit cards, and digital wallets. Payment options are shown during the booking process."
        },
        {
            question: "How do I cancel a booking?",
            answer: "You can cancel a booking from your order history. Open the specific order and select 'Cancel'. Cancellation charges may apply based on the service type and timing."
        },
        {
            question: "What is the delivery time?",
            answer: "Delivery time varies by service type: Local parcels (1-2 days), Inter-city parcels (3-5 days), Bike rides (immediate to 2 hours), Cab rides (immediate to 1 hour)."
        },
        {
            question: "How do I contact customer support?",
            answer: "You can reach our customer support team through the Help section in your profile, or call our 24/7 helpline at 1800-XXX-XXXX for immediate assistance."
        },
        {
            question: "Can I reschedule a booking?",
            answer: "Yes, you can reschedule bookings from your order history. Select the order and choose 'Reschedule'. Availability depends on the service provider."
        },
        {
            question: "What if my package is damaged?",
            answer: "Please report any damage immediately through the order tracking page. Our support team will investigate and process refunds or replacements as per our policy."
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
                <Text style={styles.headerTitle}>Help & FAQs</Text>
                <View style={styles.placeholder} />
            </View>
            
            <ResponsiveScreen>
            <ScrollView
                style={styles.content}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.introSection}>
                    <Ionicons name="help-circle" size={48} color={Colors.primary} />
                    <Text style={styles.introTitle}>How can we help you?</Text>
                    <Text style={styles.introText}>
                        Find answers to common questions below
                    </Text>
                </View>

                <View style={styles.faqSection}>
                    <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>
                    {faqs.map((faq, index) => (
                        <View key={index} style={styles.faqItem}>
                            <View style={styles.faqHeader}>
                                <Ionicons name="help-circle-outline" size={20} color={Colors.primary} />
                                <Text style={styles.faqQuestion}>{faq.question}</Text>
                            </View>
                            <Text style={styles.faqAnswer}>{faq.answer}</Text>
                        </View>
                    ))}
                </View>

                <View style={styles.contactSection}>
                    <Text style={styles.sectionTitle}>Need More Help?</Text>
                    <View style={styles.contactCard}>
                        <Ionicons name="call-outline" size={24} color={Colors.primary} />
                        <View style={styles.contactInfo}>
                            <Text style={styles.contactLabel}>24/7 Support Line</Text>
                            <Text style={styles.contactValue}>1800-XXX-XXXX</Text>
                        </View>
                    </View>
                    <View style={styles.contactCard}>
                        <Ionicons name="mail-outline" size={24} color={Colors.primary} />
                        <View style={styles.contactInfo}>
                            <Text style={styles.contactLabel}>Email Support</Text>
                            <Text style={styles.contactValue}>support@winkgetexpress.com</Text>
                        </View>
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
    faqSection: {
        padding: Spacing.lg
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: Colors.text,
        marginBottom: Spacing.md
    },
    faqItem: {
        backgroundColor: '#fff',
        borderRadius: Radius.lg,
        padding: Spacing.lg,
        marginBottom: Spacing.md,
        borderWidth: 1,
        borderColor: Colors.border,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 2
    },
    faqHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: Spacing.sm,
        gap: Spacing.sm
    },
    faqQuestion: {
        fontSize: 15,
        fontWeight: '700',
        color: Colors.text,
        flex: 1
    },
    faqAnswer: {
        fontSize: 14,
        color: Colors.mutedText,
        lineHeight: 20,
        marginLeft: 28
    },
    contactSection: {
        padding: Spacing.lg,
        paddingBottom: Spacing.xl
    },
    contactCard: {
        backgroundColor: '#fff',
        borderRadius: Radius.lg,
        padding: Spacing.lg,
        marginBottom: Spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: Colors.border,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 2
    },
    contactInfo: {
        marginLeft: Spacing.md,
        flex: 1
    },
    contactLabel: {
        fontSize: 12,
        color: Colors.mutedText,
        marginBottom: 2
    },
    contactValue: {
        fontSize: 15,
        fontWeight: '700',
        color: Colors.text
    }
});

