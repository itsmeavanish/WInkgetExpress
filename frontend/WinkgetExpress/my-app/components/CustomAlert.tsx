import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Animated, Dimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const newPrimaryColor = "#007AFF";
const successColor = "#16A34A";
const errorColor = "#EF4444";
const warningColor = "#FBBF24";

type AlertType = 'info' | 'warning' | 'error' | 'success';

interface CustomAlertProps {
  visible: boolean;
  title: string;
  message?: string;
  type?: AlertType;
  buttons?: Array<{
    text: string;
    onPress?: () => void;
    style?: 'default' | 'cancel' | 'destructive';
  }>;
  onClose: () => void;
}

export default function CustomAlert({
  visible,
  title,
  message,
  type = 'info',
  buttons,
  onClose,
}: CustomAlertProps) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      scaleAnim.setValue(0);
      opacityAnim.setValue(0);
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
          tension: 50,
          friction: 7,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      scaleAnim.setValue(0);
      opacityAnim.setValue(0);
    }
  }, [visible]);

  const getTypeConfig = () => {
    switch (type) {
      case 'success':
        return {
          icon: 'check-circle' as const,
          iconColor: successColor,
          bgColor: '#F0FDF4',
          borderColor: successColor,
          iconBg: '#DCFCE7',
        };
      case 'error':
        return {
          icon: 'x-circle' as const,
          iconColor: errorColor,
          bgColor: '#FEF2F2',
          borderColor: errorColor,
          iconBg: '#FEE2E2',
        };
      case 'warning':
        return {
          icon: 'alert-triangle' as const,
          iconColor: warningColor,
          bgColor: '#FFFBEB',
          borderColor: warningColor,
          iconBg: '#FEF3C7',
        };
      case 'info':
      default:
        return {
          icon: 'info' as const,
          iconColor: newPrimaryColor,
          bgColor: '#EFF6FF',
          borderColor: newPrimaryColor,
          iconBg: '#DBEAFE',
        };
    }
  };

  const config = getTypeConfig();
  
  // Always ensure buttons have text
  const defaultButtons = [
    {
      text: 'OK',
      onPress: onClose,
      style: 'default' as const,
    },
  ];

  // Process buttons - ensure all have text
  let processedButtons = buttons || defaultButtons;
  
  // Filter out buttons without text and ensure at least one button exists
  processedButtons = processedButtons.filter(btn => btn && btn.text && btn.text.trim() !== '');
  
  // If no valid buttons, use default
  if (processedButtons.length === 0) {
    processedButtons = defaultButtons;
  }
  
  // Ensure all buttons have proper text
  processedButtons = processedButtons.map(btn => ({
    ...btn,
    text: btn.text || 'OK',
  }));

  // Final buttons to use
  const finalButtons = processedButtons;

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={onClose}
    >
      <Animated.View
        style={[
          styles.overlay,
          {
            opacity: opacityAnim,
          },
        ]}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <Animated.View
          style={[
            styles.alertContainer,
            {
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <View
            style={[
              styles.alertContent,
              { backgroundColor: config.bgColor, borderColor: config.borderColor },
            ]}
          >
            <View style={[styles.iconContainer, { backgroundColor: config.iconBg }]}>
              <Feather name={config.icon} size={36} color={config.iconColor} />
            </View>

            {title && (
              <Text style={[styles.title, { color: config.iconColor }]}>{title}</Text>
            )}

            {message && <Text style={styles.message}>{message}</Text>}

            {finalButtons && finalButtons.length > 0 && (
              <View
                style={
                  finalButtons.length === 1
                    ? styles.singleButtonContainer
                    : styles.buttonContainer
                }
              >
                {finalButtons.map((btn, index) => {
                  const buttonText = btn?.text?.trim() || 'OK';
                  return (
                    <TouchableOpacity
                      key={index}
                      style={[
                        styles.button,
                        btn.style === 'cancel' && styles.cancelButton,
                        btn.style === 'destructive' && styles.destructiveButton,
                        finalButtons.length > 1 && index < finalButtons.length - 1 && styles.buttonMarginRight,
                      ]}
                      onPress={() => {
                        if (btn.onPress) {
                          btn.onPress();
                        }
                        onClose();
                      }}
                    >
                      <Text
                        style={[
                          styles.buttonText,
                          btn.style === 'cancel' && styles.cancelButtonText,
                          btn.style === 'destructive' && styles.destructiveButtonText,
                        ]}
                      >
                        {buttonText}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  alertContainer: {
    width: SCREEN_WIDTH * 0.85,
    maxWidth: 380,
    zIndex: 1000,
  },
  alertContent: {
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22,
  },
  buttonContainer: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  singleButtonContainer: {
    width: '100%',
    justifyContent: 'center',
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: newPrimaryColor,
    minWidth: 100,
    minHeight: 44,
  },
  cancelButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  destructiveButton: {
    backgroundColor: errorColor,
  },
  buttonMarginRight: {
    marginRight: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  cancelButtonText: {
    color: '#374151',
  },
  destructiveButtonText: {
    color: '#FFFFFF',
  },
});

