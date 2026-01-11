import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Button, Box, Typography, Snackbar, Alert } from '@mui/material';
import { Notifications as NotificationsIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';

const PushNotificationManager = () => {
    const { t } = useTranslation();
    const [isSubscribed, setIsSubscribed] = useState(false);
    const [loading, setLoading] = useState(true);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });

    useEffect(() => {
        if ('serviceWorker' in navigator && 'PushManager' in window) {
            checkSubscription();
        } else {
            setLoading(false);
        }
    }, []);

    const checkSubscription = async () => {
        try {
            const registration = await navigator.serviceWorker.ready;
            const subscription = await registration.pushManager.getSubscription();
            setIsSubscribed(!!subscription);
        } catch (err) {
            console.error('Error checking subscription:', err);
        } finally {
            setLoading(false);
        }
    };

    const urlBase64ToUint8Array = (base64String) => {
        const padding = '='.repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding)
            .replace(/\-/g, '+')
            .replace(/_/g, '/');

        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);

        for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
    };

    const subscribe = async () => {
        try {
            setLoading(true);
            
            // Check current permission
            if (Notification.permission === 'denied') {
                setSnackbar({ open: true, message: t('Notification permission was denied. Please reset permissions in your browser settings.'), severity: 'error' });
                setLoading(false);
                return;
            }

            const res = await axios.get('/api/push/public-key');
            const publicKey = res.data.publicKey;

            if (!publicKey) {
                throw new Error('VAPID public key not found');
            }

            const registration = await navigator.serviceWorker.ready;
            
            // Some browsers need a short delay or user interaction context is strict
            const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(publicKey)
            });

            await axios.post('/api/push/subscribe', { subscription }, {
                headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
            });

            setIsSubscribed(true);
            setSnackbar({ open: true, message: t('Push notifications enabled!'), severity: 'success' });
        } catch (err) {
            console.error('Detailed Push Subscription Error:', err);
            
            let errorMessage = t('Failed to enable notifications.');
            if (err.name === 'NotAllowedError') {
                errorMessage = t('Notification permission denied.');
            } else if (err.message.includes('VAPID')) {
                errorMessage = t('Server configuration error (VAPID).');
            }
            
            setSnackbar({ open: true, message: errorMessage, severity: 'error' });
        } finally {
            setLoading(false);
        }
    };

    const unsubscribe = async () => {
        try {
            setLoading(true);
            const registration = await navigator.serviceWorker.ready;
            const subscription = await registration.pushManager.getSubscription();
            
            if (subscription) {
                await subscription.unsubscribe();
                await axios.post('/api/push/unsubscribe', { endpoint: subscription.endpoint }, {
                    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
                });
            }

            setIsSubscribed(false);
            setSnackbar({ open: true, message: t('Push notifications disabled.'), severity: 'info' });
        } catch (err) {
            console.error('Failed to unsubscribe:', err);
        } finally {
            setLoading(false);
        }
    };

    const sendTestNotification = async () => {
        try {
            const token = localStorage.getItem('token');
            await axios.post('/api/push/test', {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setSnackbar({ open: true, message: t('Test notification sent! Check your device.'), severity: 'success' });
        } catch (err) {
            console.error('Test Push Error:', err);
            setSnackbar({ open: true, message: t('Failed to send test notification.'), severity: 'error' });
        }
    };

    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        return null;
    }

    return (
        <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Button
                variant={isSubscribed ? "outlined" : "contained"}
                color={isSubscribed ? "inherit" : "primary"}
                startIcon={<NotificationsIcon />}
                onClick={isSubscribed ? unsubscribe : subscribe}
                disabled={loading}
                sx={{ borderRadius: '20px', width: 'fit-content' }}
            >
                {isSubscribed ? t('Disable Push Notifications') : t('Enable Push Notifications')}
            </Button>

            {isSubscribed && (
                <Button
                    variant="text"
                    onClick={sendTestNotification}
                    disabled={loading}
                    sx={{ width: 'fit-content', opacity: 0.7 }}
                >
                    {t('Send Test Notification')}
                </Button>
            )}

            <Snackbar
                open={snackbar.open}
                autoHideDuration={4000}
                onClose={() => setSnackbar({ ...snackbar, open: false })}
            >
                <Alert severity={snackbar.severity} sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default PushNotificationManager;
