import { getNotificationRef } from '../context/NotificationContext';

export const notification = {
    show: (opts) => {
        const ref = getNotificationRef();
        if (ref.show) {
            ref.show(opts);
        }
    },
    success: (title, message, duration) => {
        const ref = getNotificationRef();
        if (ref.success) {
            ref.success(title, message, duration);
        }
    },
    status: (title, message, duration) => {
        const ref = getNotificationRef();
        if (ref.status) {
            ref.status(title, message, duration);
        }
    },
    info: (title, message, duration) => {
        const ref = getNotificationRef();
        if (ref.info) {
            ref.info(title, message, duration);
        }
    },
    warning: (title, message, duration) => {
        const ref = getNotificationRef();
        if (ref.warning) {
            ref.warning(title, message, duration);
        }
    },
    error: (title, message, duration) => {
        const ref = getNotificationRef();
        if (ref.error) {
            ref.error(title, message, duration);
        }
    }
};

export const showToast = notification;
