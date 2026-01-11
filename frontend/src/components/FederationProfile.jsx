import React, { useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Avatar, Box, Button, Card, CardContent, CircularProgress, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import axios from '../axiosConfig';

const FederationProfile = () => {
    const { t } = useTranslation();
    const location = useLocation();
    const handle = new URLSearchParams(location.search).get('handle') || '';
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [subscribed, setSubscribed] = useState(false);
    const [subscribing, setSubscribing] = useState(false);
    const hasToken = Boolean(localStorage.getItem('token'));

    useEffect(() => {
        const fetchProfile = async () => {
            if (!handle) {
                setError(t('Handle is required.'));
                setLoading(false);
                return;
            }
            try {
                const res = await axios.get('/api/federation/profile', { params: { handle } });
                setProfile(res.data);
            } catch (err) {
                console.error('Fediverse profile fetch failed', err);
                setError(err.response?.data?.message || t('Failed to load profile.'));
            } finally {
                setLoading(false);
            }
        };
        fetchProfile();
    }, [handle, t]);

    useEffect(() => {
        if (!hasToken || !handle) return;
        axios.get('/api/federation/subscriptions/status', { params: { handle } })
            .then((res) => setSubscribed(!!res.data?.subscribed))
            .catch(() => setSubscribed(false));
    }, [handle, hasToken]);

    const handleSubscribe = async () => {
        if (!hasToken || !handle) return;
        setSubscribing(true);
        try {
            await axios.post('/api/federation/subscribe', { handle });
            setSubscribed(true);
        } catch (err) {
            console.error('Federation subscribe failed', err);
        } finally {
            setSubscribing(false);
        }
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                <CircularProgress />
            </Box>
        );
    }

    if (error) {
        return (
            <Box sx={{ maxWidth: 640, mx: 'auto', p: 3 }}>
                <Typography color="error" sx={{ mb: 2 }}>{error}</Typography>
                <Button variant="outlined" component={Link} to="/search">
                    {t('Back to search')}
                </Button>
            </Box>
        );
    }

    return (
        <Box sx={{ maxWidth: 640, mx: 'auto', p: 3 }}>
            <Card sx={{ borderRadius: 4 }}>
                <CardContent sx={{ textAlign: 'center', p: 4 }}>
                    <Avatar
                        src={profile?.avatar || undefined}
                        sx={{ width: 80, height: 80, mx: 'auto', mb: 2 }}
                    >
                        {profile?.displayName?.charAt(0)?.toUpperCase() || profile?.username?.charAt(0)?.toUpperCase()}
                    </Avatar>
                    <Typography variant="h5" fontWeight={800} sx={{ mb: 0.5 }}>
                        {profile?.displayName}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        {profile?.handle}
                    </Typography>
                    {profile?.summary && (
                        <Typography variant="body1" sx={{ mb: 3, whiteSpace: 'pre-wrap' }}>
                            {profile.summary}
                        </Typography>
                    )}
                    <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, flexWrap: 'wrap' }}>
                        <Button
                            variant="outlined"
                            component="a"
                            href={profile?.url || profile?.profileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            {t('Open in Fediverse')}
                        </Button>
                        {hasToken && (
                            <Button
                                variant={subscribed ? 'contained' : 'outlined'}
                                disabled={subscribing || subscribed}
                                onClick={handleSubscribe}
                            >
                                {subscribed ? t('Added to Federation Timeline') : t('Add to Federation Timeline')}
                            </Button>
                        )}
                    </Box>
                </CardContent>
            </Card>
        </Box>
    );
};

export default FederationProfile;
