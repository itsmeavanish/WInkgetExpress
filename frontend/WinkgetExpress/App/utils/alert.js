// Custom alert utility that matches the app's theme
// Usage: import { showAlert } from '../utils/alert';
// Or use Alert from react-native and replace Alert.alert() calls

import { getAlertRef } from '../context/AlertContext';

// Re-export Alert from react-native for compatibility
import { Alert as RNAlert } from 'react-native';

export const Alert = {
    alert: (title, message, buttons, type) => {
        const alertRef = getAlertRef();
        if (alertRef.showAlert) {
            // Convert React Native Alert buttons format to our format
            let formattedButtons = null;
            if (buttons && Array.isArray(buttons)) {
                formattedButtons = buttons.map((btn, index) => ({
                    text: btn.text || (index === 0 ? 'OK' : 'Cancel'),
                    onPress: btn.onPress,
                    style: btn.style || (index === 0 ? 'primary' : 'cancel'),
                }));
            } else if (buttons && typeof buttons === 'function') {
                formattedButtons = [
                    {
                        text: 'Cancel',
                        style: 'cancel',
                    },
                    {
                        text: 'OK',
                        onPress: buttons,
                        style: 'primary',
                    },
                ];
            }

            // Auto-detect type if not provided
            if (!type) {
                const titleLower = (title || '').toLowerCase();
                if (titleLower.includes('address')) {
                    type = 'warning'; // Yellow shade for address alerts
                } else if (titleLower.includes('success') || titleLower.includes('created') || titleLower.includes('verified') || titleLower.includes('delivered')) {
                    type = 'success';
                } else if (titleLower.includes('error') || titleLower.includes('failed') || titleLower.includes('invalid') || titleLower.includes('missing') || titleLower.includes('cancelled')) {
                    type = 'error';
                } else if (titleLower.includes('warning')) {
                    type = 'warning';
                } else {
                    type = 'info';
                }
            }

            alertRef.showAlert(title, message, formattedButtons, type);
        } else {
            // Fallback to native alert if context not ready
            RNAlert.alert(title, message, buttons);
        }
    },
};

export const showAlert = (title, message, buttons, type) => {
    Alert.alert(title, message, buttons, type);
};

// Convenience functions for different alert types
export const showSuccess = (title, message, buttons) => {
    showAlert(title, message, buttons, 'success');
};

export const showError = (title, message, buttons) => {
    showAlert(title, message, buttons, 'error');
};

export const showWarning = (title, message, buttons) => {
    showAlert(title, message, buttons, 'warning');
};

export const showInfo = (title, message, buttons) => {
    showAlert(title, message, buttons, 'info');
};

