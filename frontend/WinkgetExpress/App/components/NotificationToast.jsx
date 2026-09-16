import React, { useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions, TouchableOpacity, PanResponder } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Spacing, Radius } from '../constants/colors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function NotificationToast({ visible, title, message, type = 'success', position = 'bottom', duration = 3500, onClose }) {
    const insets = useSafeAreaInsets();
    const animValue = useRef(new Animated.Value(0)).current;

    // We can use a pan responder to allow swipe-to-dismiss
    const pan = useRef(new Animated.ValueXY()).current;

    const dismiss = useCallback(() => {
        Animated.timing(animValue, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
        }).start(() => {
            onClose?.();
        });
    }, [animValue, onClose]);

    useEffect(() => {
        let timer;
        if (visible) {
            animValue.setValue(0);
            pan.setValue({ x: 0, y: 0 });
            
            Animated.spring(animValue, {
                toValue: 1,
                useNativeDriver: true,
                tension: 50,
                friction: 8,
            }).start();

            if (duration && duration > 0) {
                timer = setTimeout(() => {
                    dismiss();
                }, duration);
            }
        } else {
            Animated.timing(animValue, {
                toValue: 0,
                duration: 200,
                useNativeDriver: true,
            }).start();
        }

        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [visible, duration, position, animValue, dismiss, pan]);

    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: () => true,
            onPanResponderMove: (e, gestureState) => {
                // Only allow vertical swiping in the direction of exit
                if (position === 'top') {
                    if (gestureState.dy < 0) {
                        pan.y.setValue(gestureState.dy);
                    }
                } else {
                    if (gestureState.dy > 0) {
                        pan.y.setValue(gestureState.dy);
                    }
                }
            },
            onPanResponderRelease: (e, gestureState) => {
                const limit = position === 'top' ? -40 : 40;
                const shouldDismiss = position === 'top' 
                    ? gestureState.dy < limit 
                    : gestureState.dy > limit;

                if (shouldDismiss) {
                    dismiss();
                } else {
                    Animated.spring(pan.y, {
                        toValue: 0,
                        useNativeDriver: true,
                    }).start();
                }
            }
        })
    ).current;

    if (!visible) return null;

    // Type styling configuration
    const getTypeConfig = () => {
        // Auto select icon for status updates if keywords present
        let statusIcon = 'information-circle';
        if (type === 'status') {
            const msgLower = (message || '').toLowerCase();
            const titleLower = (title || '').toLowerCase();
            if (msgLower.includes('assign') || titleLower.includes('assign')) {
                statusIcon = 'person-circle';
            } else if (msgLower.includes('arriv') || titleLower.includes('arriv')) {
                statusIcon = 'navigate';
            } else if (msgLower.includes('reach') || titleLower.includes('reach')) {
                statusIcon = 'pin';
            } else if (msgLower.includes('start') || msgLower.includes('transit') || titleLower.includes('start')) {
                statusIcon = 'car-sport';
            } else if (msgLower.includes('complete') || msgLower.includes('deliver') || titleLower.includes('complete')) {
                statusIcon = 'checkbox';
            } else if (msgLower.includes('cancel') || titleLower.includes('cancel')) {
                statusIcon = 'close-circle';
            }
        }

        switch (type) {
            case 'success':
                return {
                    icon: 'checkmark-circle',
                    color: Colors.primary,
                    bgColor: '#F0FDF4',
                    borderColor: '#DCFCE7',
                };
            case 'status':
                return {
                    icon: statusIcon,
                    color: '#3B82F6',
                    bgColor: '#EFF6FF',
                    borderColor: '#DBEAFE',
                };
            case 'warning':
                return {
                    icon: 'warning',
                    color: '#F59E0B',
                    bgColor: '#FFFBEB',
                    borderColor: '#FEF3C7',
                };
            case 'error':
                return {
                    icon: 'close-circle',
                    color: '#EF4444',
                    bgColor: '#FEF2F2',
                    borderColor: '#FEE2E2',
                };
            case 'info':
            default:
                return {
                    icon: 'information-circle',
                    color: '#0F172A',
                    bgColor: '#F8F9FA',
                    borderColor: '#E2E8F0',
                };
        }
    };

    const config = getTypeConfig();

    // Interpolation for sliding transitions
    const translateY = animValue.interpolate({
        inputRange: [0, 1],
        outputRange: position === 'top' 
            ? [-150, insets.top + 10] 
            : [180, -(insets.bottom + 20)]
    });

    const opacity = animValue.interpolate({
        inputRange: [0, 0.3, 1],
        outputRange: [0, 0.8, 1]
    });

    const containerStyle = position === 'top' 
        ? [styles.topContainer, { transform: [{ translateY: Animated.add(translateY, pan.y) }], opacity }]
        : [styles.bottomContainer, { transform: [{ translateY: Animated.add(translateY, pan.y) }], opacity }];

    return (
        <Animated.View style={containerStyle} {...panResponder.panHandlers}>
            <View style={[styles.card, { backgroundColor: config.bgColor, borderColor: config.borderColor }]}>
                {position === 'bottom' && type === 'success' ? (
                    // Premium Floating Action Success Card (bottom)
                    <View style={styles.successRow}>
                        <View style={[styles.successIconWrapper, { backgroundColor: config.color }]}>
                            <Ionicons name="checkmark" size={24} color="#FFF" />
                        </View>
                        <View style={styles.successTextWrapper}>
                            <Text style={styles.successTitle}>{title || 'Success'}</Text>
                            <Text style={styles.successMessage}>{message}</Text>
                        </View>
                        <TouchableOpacity onPress={dismiss} style={styles.closeBtn}>
                            <Ionicons name="close" size={20} color={Colors.mutedText} />
                        </TouchableOpacity>
                    </View>
                ) : (
                    // Compact Slide-down Banner (top) or standard non-success card
                    <View style={styles.bannerRow}>
                        <View style={[styles.iconWrapper, { backgroundColor: config.borderColor }]}>
                            <Ionicons name={config.icon} size={20} color={config.color} />
                        </View>
                        <View style={styles.bannerTextWrapper}>
                            {title ? <Text style={styles.bannerTitle}>{title}</Text> : null}
                            <Text style={styles.bannerMessage}>{message}</Text>
                        </View>
                        <TouchableOpacity onPress={dismiss} style={styles.closeBtn}>
                            <Ionicons name="close" size={16} color={Colors.mutedText} />
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    topContainer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        alignItems: 'center',
        zIndex: 9999,
        paddingHorizontal: Spacing.md,
    },
    bottomContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        alignItems: 'center',
        zIndex: 9999,
        paddingHorizontal: Spacing.md,
    },
    card: {
        // Full width on phones (identical to before); capped on tablets so a
        // toast never stretches ~800dp edge to edge.
        width: SCREEN_WIDTH - Spacing.xl * 2,
        maxWidth: 440,
        borderRadius: Radius.md,
        borderWidth: 1,
        padding: Spacing.md,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 6,
    },
    // Styles for premium bottom success card
    successRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    successIconWrapper: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: Spacing.md,
    },
    successTextWrapper: {
        flex: 1,
        justifyContent: 'center',
    },
    successTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: Colors.text,
        marginBottom: 2,
    },
    successMessage: {
        fontSize: 13,
        color: Colors.mutedText,
        lineHeight: 17,
    },
    // Styles for compact top notification banner
    bannerRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconWrapper: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: Spacing.sm,
    },
    bannerTextWrapper: {
        flex: 1,
        justifyContent: 'center',
    },
    bannerTitle: {
        fontSize: 13,
        fontWeight: '600',
        color: Colors.text,
        marginBottom: 1,
    },
    bannerMessage: {
        fontSize: 12,
        color: Colors.mutedText,
        lineHeight: 15,
    },
    closeBtn: {
        padding: 4,
        marginLeft: Spacing.xs,
    },
});
