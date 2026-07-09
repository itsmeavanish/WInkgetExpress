import React, { createContext, useContext, useState, useCallback, useRef,useEffect } from 'react';
import CustomAlert from '../components/CustomAlert';

const AlertContext = createContext();

// Global ref to store alert functions (for use outside React components)
let alertRef = { showAlert: null, hideAlert: null };

export const useAlert = () => {
    const context = useContext(AlertContext);
    if (!context) {
        throw new Error('useAlert must be used within AlertProvider');
    }
    return context;
};

export const AlertProvider = ({ children }) => {
    const [alert, setAlert] = useState({
        visible: false,
        title: null,
        message: null,
        type: 'info',
        buttons: null,
    });

    const showAlert = useCallback((title, message, buttons, type = 'info') => {
        setAlert({
            visible: true,
            title,
            message,
            type,
            buttons,
        });
    }, []);

    const hideAlert = useCallback(() => {
        setAlert((prev) => ({
            ...prev,
            visible: false,
        }));
    }, []);

    // Update global ref
    useEffect(() => {
        alertRef.showAlert = showAlert;
        alertRef.hideAlert = hideAlert;
    }, [showAlert, hideAlert]);

    return (
        <AlertContext.Provider value={{ showAlert, hideAlert }}>
            {children}
            <CustomAlert
                visible={alert.visible}
                title={alert.title}
                message={alert.message}
                type={alert.type}
                buttons={alert.buttons}
                onClose={hideAlert}
            />
        </AlertContext.Provider>
    );
};

// Export for use in utils
export const getAlertRef = () => alertRef;

