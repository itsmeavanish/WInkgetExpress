import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Animated, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius } from '../constants/colors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const CustomAlert = ({ visible, title, message, type = 'info', onClose, buttons }) => {
    const scaleAnim = useRef(new Animated.Value(0)).current;
    const opacityAnim = useRef(new Animated.Value(0)).current;
    const actionLockRef = useRef(false);

    useEffect(() => {
        if (visible) {
            // Reset animations
            scaleAnim.setValue(0);
            opacityAnim.setValue(0);

            // Start animations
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
            actionLockRef.current = false;
        }
    }, [visible]);

    const getTypeConfig = () => {
        switch (type) {
            case 'success':
                return {
                    icon: 'checkmark-circle',
                    iconColor: Colors.primary,
                    bgColor: '#F0FDF4',
                    borderColor: Colors.primary,
                    iconBg: '#DCFCE7',
                };
            case 'error':
                return {
                    icon: 'close-circle',
                    iconColor: Colors.warning,
                    bgColor: '#FEF2F2',
                    borderColor: Colors.warning,
                    iconBg: '#FEE2E2',
                };
            case 'warning':
                return {
                    icon: 'warning',
                    iconColor: '#F59E0B',
                    bgColor: '#FFFBEB',
                    borderColor: '#F59E0B',
                    iconBg: '#FEF3C7',
                };
            case 'info':
            default:
                return {
                    icon: 'information-circle',
                    iconColor: '#3B82F6',
                    bgColor: '#EFF6FF',
                    borderColor: '#3B82F6',
                    iconBg: '#DBEAFE',
                };
        }
    };

    const config = getTypeConfig();

    // Default button if none provided
    const defaultButtons = buttons || [
        {
            text: 'OK',
            onPress: onClose,
            style: 'primary',
        },
    ];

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
                    <View style={[styles.alertContent, { backgroundColor: config.bgColor, borderColor: config.borderColor }]}>
                        {/* Icon */}
                        <View style={[styles.iconContainer, { backgroundColor: config.iconBg }]}>
                            <Ionicons name={config.icon} size={36} color={config.iconColor} />
                        </View>

                        {/* Title */}
                        {Boolean(title) && (
                            <Text style={[styles.title, { color: config.iconColor }]}>{title}</Text>
                        )}

                        {/* Message */}
                        {Boolean(message) && (
                            <Text style={styles.message}>{message}</Text>
                        )}

                        {/* Buttons */}
                        <View style={[styles.buttonContainer, defaultButtons.length === 1 && styles.singleButtonContainer]}>
                            {defaultButtons.map((button, index) => {
                                const isPrimary = button.style === 'primary' || (!button.style && index === 0);
                                const isCancel = button.style === 'cancel';

                                return (
                                    <TouchableOpacity
                                        key={index}
                                        style={[
                                            styles.button,
                                            isPrimary && { backgroundColor: config.iconColor },
                                            isCancel && styles.cancelButton,
                                            defaultButtons.length > 1 && index < defaultButtons.length - 1 && styles.buttonMarginRight,
                                            defaultButtons.length === 1 && { maxWidth: 200 },
                                        ]}
                                        onPress={async () => {
                                            if (isCancel || !button.onPress) {
                                                onClose?.();
                                                if (isCancel) button.onPress?.();
                                                return;
                                            }
                                            if (actionLockRef.current) return;
                                            actionLockRef.current = true;
                                            try {
                                                await button.onPress();
                                            } finally {
                                                actionLockRef.current = false;
                                            }
                                        }}
                                        activeOpacity={0.8}
                                    >
                                        <Text
                                            style={[
                                                styles.buttonText,
                                                isPrimary && styles.buttonTextPrimary,
                                                isCancel && { color: Colors.mutedText },
                                            ]}
                                        >
                                            {button.text || 'OK'}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>
                </Animated.View>
            </Animated.View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.35)',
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
        borderRadius: Radius.lg,
        padding: Spacing.md,
        paddingVertical: Spacing.lg,
        alignItems: 'center',
        borderWidth: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 5,
    },
    iconContainer: {
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: Spacing.sm,
    },
    title: {
        fontSize: 17,
        fontWeight: '700',
        marginBottom: Spacing.xs,
        textAlign: 'center',
        fontFamily: 'Poppins',
    },
    message: {
        fontSize: 14,
        color: Colors.mutedText,
        textAlign: 'center',
        marginBottom: Spacing.md,
        lineHeight: 20,
        fontFamily: 'Poppins',
    },
    buttonContainer: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'center',
        gap: Spacing.sm,
    },
    singleButtonContainer: {
        justifyContent: 'center',
    },
    button: {
        flex: 1,
        paddingVertical: Spacing.sm,
        paddingHorizontal: Spacing.md,
        borderRadius: Radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 90,
    },
    cancelButton: {
        backgroundColor: '#F3F4F6',
        borderWidth: 1,
        borderColor: Colors.border,
    },
    buttonMarginRight: {
        marginRight: Spacing.sm,
    },
    buttonText: {
        fontSize: 15,
        fontWeight: '600',
        fontFamily: 'Poppins',
    },
    buttonTextPrimary: {
        color: '#fff',
    },
});

export default CustomAlert;

