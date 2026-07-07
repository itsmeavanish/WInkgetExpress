import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  Platform,
  Vibration,
  Dimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface NotificationData {
  id: string;
  title: string;
  body: string;
  color: string;
  icon: string;
  duration?: number;
}

type NotificationListener = (notification: NotificationData) => void;

const listeners: Set<NotificationListener> = new Set();
let notificationId = 0;

export function emitInAppNotification(
  title: string,
  body: string,
  color: string = '#2563EB',
  icon: string = 'bell',
  duration: number = 4000
) {
  const notification: NotificationData = {
    id: String(++notificationId),
    title,
    body,
    color,
    icon,
    duration,
  };
  listeners.forEach((listener) => listener(notification));
}

export function InAppNotificationProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<NotificationData[]>([]);

  useEffect(() => {
    const listener: NotificationListener = (notification) => {
      setNotifications((prev) => [...prev, notification]);
      if (Platform.OS !== 'web') {
        try { Vibration.vibrate([0, 200, 100, 200]); } catch {}
      }
    };
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);

  const dismiss = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  return (
    <View style={{ flex: 1 }}>
      {children}
      <View style={styles.notificationContainer} pointerEvents="box-none">
        {notifications.map((notification) => (
          <NotificationBanner
            key={notification.id}
            notification={notification}
            onDismiss={() => dismiss(notification.id)}
          />
        ))}
      </View>
    </View>
  );
}

function NotificationBanner({
  notification,
  onDismiss,
}: {
  notification: NotificationData;
  onDismiss: () => void;
}) {
  const translateY = useRef(new Animated.Value(-120)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 80,
        friction: 12,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -120,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(() => onDismiss());
    }, notification.duration || 4000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Animated.View
      style={[
        styles.banner,
        {
          transform: [{ translateY }],
          opacity,
          borderLeftColor: notification.color,
        },
      ]}
    >
      <View style={[styles.iconContainer, { backgroundColor: notification.color + '20' }]}>
        <Feather name={notification.icon as any} size={20} color={notification.color} />
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.title} numberOfLines={1}>{notification.title}</Text>
        <Text style={styles.body} numberOfLines={2}>{notification.body}</Text>
      </View>
      <TouchableOpacity onPress={onDismiss} style={styles.closeBtn}>
        <Feather name="x" size={16} color="#94A3B8" />
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  notificationContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 30,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 99999,
    elevation: 99999,
  },
  banner: {
    width: SCREEN_WIDTH - 24,
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 20,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 2,
  },
  body: {
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 16,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
});
