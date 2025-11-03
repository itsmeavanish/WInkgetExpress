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

const SafetyScreen = () => {
  const navigation = useNavigation();

  const safetyTips = [
    {
      id: 1,
      title: 'Secure Your Account',
      icon: 'lock-closed-outline',
      tips: [
        'Use a strong, unique password for your account',
        'Enable two-factor authentication if available',
        'Never share your password with anyone',
        'Log out from shared or public devices',
      ],
    },
    {
      id: 2,
      title: 'Safe Transactions',
      icon: 'shield-checkmark-outline',
      tips: [
        'Always verify payment details before confirming',
        'Use secure payment methods (UPI, cards)',
        'Check for HTTPS in the URL when making payments',
        'Never share your OTP or PIN with anyone',
      ],
    },
    {
      id: 3,
      title: 'Privacy Protection',
      icon: 'eye-off-outline',
      tips: [
        'Review and manage your privacy settings regularly',
        'Be cautious about sharing personal information',
        'Check app permissions and revoke unnecessary ones',
        'Keep your app updated to the latest version',
      ],
    },
    {
      id: 4,
      title: 'Safe Shopping',
      icon: 'cart-outline',
      tips: [
        'Verify product details before purchasing',
        'Check seller ratings and reviews',
        'Read product descriptions carefully',
        'Verify delivery address before placing orders',
      ],
    },
    {
      id: 5,
      title: 'Report Suspicious Activity',
      icon: 'flag-outline',
      tips: [
        'Report any suspicious transactions immediately',
        'Contact support if you notice unauthorized access',
        'Report fake products or scams',
        'Block and report spam messages',
      ],
    },
  ];

  const emergencyContacts = [
    { id: 1, title: 'Customer Support', number: '1800-XXX-XXXX', icon: 'call-outline' },
    { id: 2, title: 'Security Hotline', number: '1800-XXX-XXXX', icon: 'shield-outline' },
    { id: 3, title: 'Fraud Reporting', number: '1800-XXX-XXXX', icon: 'alert-circle-outline' },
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
        <Title style={styles.headerTitle}>Safety & Security</Title>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Safety Introduction */}
        <Card style={styles.introCard}>
          <Card.Content>
            <View style={styles.introIconContainer}>
              <Ionicons name="shield-checkmark" size={48} color="#10B981" />
            </View>
            <Title style={styles.introTitle}>Your Safety Matters</Title>
            <Paragraph style={styles.introText}>
              We are committed to keeping your personal information and transactions
              safe. Follow these guidelines to ensure a secure experience on our platform.
            </Paragraph>
          </Card.Content>
        </Card>

        {/* Safety Tips */}
        {safetyTips.map((tip) => (
          <Card key={tip.id} style={styles.card}>
            <Card.Content>
              <View style={styles.tipHeader}>
                <Ionicons name={tip.icon} size={24} color="#10B981" />
                <Title style={styles.tipTitle}>{tip.title}</Title>
              </View>
              <View style={styles.tipsList}>
                {tip.tips.map((item, index) => (
                  <View key={index} style={styles.tipItem}>
                    <Ionicons name="checkmark-circle" size={16} color="#10B981" style={styles.tipIcon} />
                    <Text style={styles.tipText}>{item}</Text>
                  </View>
                ))}
              </View>
            </Card.Content>
          </Card>
        ))}

        {/* Emergency Contacts */}
        <Card style={styles.emergencyCard}>
          <Card.Content>
            <View style={styles.emergencyIconContainer}>
              <Ionicons name="call" size={32} color="#EF4444" />
            </View>
            <Title style={styles.emergencyTitle}>Emergency Contacts</Title>
            <Paragraph style={styles.emergencyText}>
              In case of any security concerns or fraud, contact us immediately.
            </Paragraph>
            {emergencyContacts.map((contact) => (
              <TouchableOpacity key={contact.id} style={styles.contactItem}>
                <View style={styles.contactIconContainer}>
                  <Ionicons name={contact.icon} size={20} color="#EF4444" />
                </View>
                <View style={styles.contactInfo}>
                  <Text style={styles.contactTitle}>{contact.title}</Text>
                  <Text style={styles.contactNumber}>{contact.number}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
              </TouchableOpacity>
            ))}
          </Card.Content>
        </Card>

        {/* Safety Notice */}
        <Card style={styles.noticeCard}>
          <Card.Content>
            <View style={styles.noticeHeader}>
              <Ionicons name="information-circle" size={24} color="#3B82F6" />
              <Title style={styles.noticeTitle}>Important Notice</Title>
            </View>
            <Paragraph style={styles.noticeText}>
              Winkget will never ask for your password, PIN, or OTP through email, phone,
              or any other communication channel. If you receive such requests, please report
              them immediately to our security team.
            </Paragraph>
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
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  tipTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginLeft: 12,
  },
  tipsList: {
    marginLeft: 36,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  tipIcon: {
    marginRight: 8,
    marginTop: 2,
  },
  tipText: {
    flex: 1,
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
  },
  emergencyCard: {
    marginBottom: 16,
    elevation: 2,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  emergencyIconContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  emergencyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 8,
  },
  emergencyText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    marginBottom: 8,
  },
  contactIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  contactInfo: {
    flex: 1,
  },
  contactTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 2,
  },
  contactNumber: {
    fontSize: 12,
    color: '#6B7280',
  },
  noticeCard: {
    marginBottom: 32,
    elevation: 2,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  noticeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  noticeTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginLeft: 12,
  },
  noticeText: {
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
  },
});

export default SafetyScreen;

