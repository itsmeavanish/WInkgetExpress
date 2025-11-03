import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Card, Title, Paragraph } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

const HelpScreen = () => {
  const navigation = useNavigation();

  const faqs = [
    {
      id: 1,
      question: 'How do I place an order?',
      answer: 'To place an order, simply browse through our products, add items to your cart, and proceed to checkout. You can select your delivery address and payment method during checkout.',
    },
    {
      id: 2,
      question: 'How can I track my order?',
      answer: 'Once your order is confirmed, you can track it in the "My Orders" section. You will receive real-time updates about your order status including processing, shipping, and delivery.',
    },
    {
      id: 3,
      question: 'What payment methods do you accept?',
      answer: 'We accept various payment methods including credit/debit cards, UPI, net banking, and cash on delivery (where available). All payments are processed securely.',
    },
    {
      id: 4,
      question: 'Can I cancel my order?',
      answer: 'Yes, you can cancel your order before it is shipped. Go to "My Orders" section, select the order you want to cancel, and click on the cancel button. Refunds will be processed according to our refund policy.',
    },
    {
      id: 5,
      question: 'How do I return a product?',
      answer: 'You can initiate a return within 7 days of delivery. Go to "My Orders", select the order, and click on "Return". Our customer support team will guide you through the return process.',
    },
    {
      id: 6,
      question: 'How do I update my profile?',
      answer: 'You can update your profile by going to the Profile section and clicking on the Edit button. You can update your name, profile picture, and address information.',
    },
    {
      id: 7,
      question: 'Is my personal information secure?',
      answer: 'Yes, we take your privacy seriously. All your personal information is encrypted and stored securely. We never share your data with third parties without your consent.',
    },
    {
      id: 8,
      question: 'How can I contact customer support?',
      answer: 'You can reach our customer support team through the contact information provided in the app, or by sending an email to support@winkget.com. Our team is available 24/7 to assist you.',
    },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Title style={styles.headerTitle}>Help & Support</Title>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Help Introduction */}
        <Card style={styles.introCard}>
          <Card.Content>
            <View style={styles.introIconContainer}>
              <Ionicons name="help-circle" size={48} color="#667eea" />
            </View>
            <Title style={styles.introTitle}>How can we help you?</Title>
            <Paragraph style={styles.introText}>
              We're here to assist you with any questions or concerns you may have.
              Browse through our frequently asked questions below, or contact our
              support team for personalized assistance.
            </Paragraph>
          </Card.Content>
        </Card>

        {/* Quick Help Section */}
        <Card style={styles.card}>
          <Card.Content>
            <Title style={styles.sectionTitle}>Quick Help</Title>
            <View style={styles.quickHelpRow}>
              <TouchableOpacity style={styles.quickHelpItem}>
                <Ionicons name="bag-outline" size={24} color="#667eea" />
                <Text style={styles.quickHelpText}>Orders</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.quickHelpItem}>
                <Ionicons name="card-outline" size={24} color="#667eea" />
                <Text style={styles.quickHelpText}>Payments</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.quickHelpItem}>
                <Ionicons name="return-down-back-outline" size={24} color="#667eea" />
                <Text style={styles.quickHelpText}>Returns</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.quickHelpItem}>
                <Ionicons name="location-outline" size={24} color="#667eea" />
                <Text style={styles.quickHelpText}>Delivery</Text>
              </TouchableOpacity>
            </View>
          </Card.Content>
        </Card>

        {/* FAQs Section */}
        <Card style={styles.card}>
          <Card.Content>
            <Title style={styles.sectionTitle}>Frequently Asked Questions</Title>
            {faqs.map((faq) => (
              <View key={faq.id} style={styles.faqItem}>
                <View style={styles.faqQuestionContainer}>
                  <Ionicons name="help-circle-outline" size={20} color="#667eea" style={styles.faqIcon} />
                  <Text style={styles.faqQuestion}>{faq.question}</Text>
                </View>
                <Text style={styles.faqAnswer}>{faq.answer}</Text>
                {faq.id < faqs.length && <View style={styles.faqDivider} />}
              </View>
            ))}
          </Card.Content>
        </Card>

        {/* Contact Support */}
        <Card style={styles.contactCard}>
          <Card.Content>
            <View style={styles.contactIconContainer}>
              <Ionicons name="headset-outline" size={32} color="#667eea" />
            </View>
            <Title style={styles.contactTitle}>Still need help?</Title>
            <Paragraph style={styles.contactText}>
              Our customer support team is available 24/7 to assist you with any questions or concerns.
            </Paragraph>
            <TouchableOpacity style={styles.contactButton}>
              <Text style={styles.contactButtonText}>Contact Support</Text>
              <Ionicons name="chevron-forward" size={20} color="white" />
            </TouchableOpacity>
          </Card.Content>
        </Card>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  placeholder: {
    width: 32,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  introCard: {
    marginBottom: 16,
    elevation: 2,
    borderRadius: 12,
    backgroundColor: 'white',
  },
  introIconContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  introTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 8,
  },
  introText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  card: {
    marginBottom: 16,
    elevation: 2,
    borderRadius: 12,
    backgroundColor: 'white',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
  },
  quickHelpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  quickHelpItem: {
    width: '48%',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    marginBottom: 12,
  },
  quickHelpText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '500',
    color: '#1F2937',
  },
  faqItem: {
    marginBottom: 20,
  },
  faqQuestionContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  faqIcon: {
    marginRight: 8,
    marginTop: 2,
  },
  faqQuestion: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  faqAnswer: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginLeft: 28,
  },
  faqDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginTop: 16,
  },
  contactCard: {
    marginBottom: 32,
    elevation: 2,
    borderRadius: 12,
    backgroundColor: '#667eea',
  },
  contactIconContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  contactTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 8,
  },
  contactText: {
    fontSize: 14,
    color: '#E0E7FF',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  contactButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  contactButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#667eea',
    marginRight: 8,
  },
});

export default HelpScreen;

