import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import NotificationToast from '../components/NotificationToast';

const NotificationContext = createContext();

// Global ref to store notification functions (for use outside React components)
let notificationRef = {
    show: null,
    success: null,
    status: null,
    info: null,
    warning: null,
    error: null,
};

export const useNotification = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error('useNotification must be used within NotificationProvider');
    }
    return context;
};

export const NotificationProvider = ({ children }) => {
    const [notification, setNotification] = useState({
        visible: false,
        title: '',
        message: '',
        type: 'success', // 'success', 'status', 'info', 'warning', 'error'
        position: 'bottom', // 'top' or 'bottom'
        duration: 3500,
    });

    const hideNotification = useCallback(() => {
        setNotification((prev) => ({
            ...prev,
            visible: false,
        }));
    }, []);

    const showNotification = useCallback(({ title, message, type = 'success', position = 'bottom', duration = 3500 }) => {
        // Hide previous first, then show the new one
        setNotification((prev) => {
            if (prev.visible) {
                return { ...prev, visible: false };
            }
            return prev;
        });

        // Delay slightly to trigger the transition animation correctly
        setTimeout(() => {
            setNotification({
                visible: true,
                title,
                message,
                type,
                position: position || (type === 'success' ? 'bottom' : 'top'),
                duration,
            });
        }, 50);
    }, []);

    // Update global ref
    useEffect(() => {
        notificationRef.show = (opts) => showNotification(opts);
        notificationRef.success = (title, message, duration) =>
            showNotification({ title, message, type: 'success', position: 'bottom', duration });
        notificationRef.status = (title, message, duration) =>
            showNotification({ title, message, type: 'status', position: 'top', duration });
        notificationRef.info = (title, message, duration) =>
            showNotification({ title, message, type: 'info', position: 'top', duration });
        notificationRef.warning = (title, message, duration) =>
            showNotification({ title, message, type: 'warning', position: 'top', duration });
        notificationRef.error = (title, message, duration) =>
            showNotification({ title, message, type: 'error', position: 'top', duration });
    }, [showNotification]);

    return (
        <NotificationContext.Provider value={{ showNotification, hideNotification }}>
            {children}
            <NotificationToast
                visible={notification.visible}
                title={notification.title}
                message={notification.message}
                type={notification.type}
                position={notification.position}
                duration={notification.duration}
                onClose={hideNotification}
            />
        </NotificationContext.Provider>
    );
};

export const getNotificationRef = () => notificationRef;
