import React, { useEffect, useState } from 'react';
import { Box, Button, Card, CardContent, CircularProgress, Container, Typography, Alert } from '@mui/material';
import { useTranslation } from 'react-i18next';
import axios from 'axios';

const Gacha = () => {
    const { t } = useTranslation();
    const [status, setStatus] = useState(null);
    const [loading, setLoading] = useState(true);
    const [drawingKey, setDrawingKey] = useState(null);
    const [results, setResults] = useState({});
    const [errors, setErrors] = useState({});
    const [error, setError] = useState('');

    const getJstParts = () => {
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Tokyo',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        }).formatToParts(new Date());
        const map = {};
        parts.forEach((part) => {
            if (part.type !== 'literal') {
                map[part.type] = parseInt(part.value, 10);
            }
        });
        return map;
    };

    const isNearWindow = (windowInfo) => {
        if (!windowInfo) return false;
        const info = windowInfo;
        const now = getJstParts();
        if (now.month !== info.month || now.day !== info.day) return false;
        const startParts = info.start.split(':').map(Number);
        const endParts = info.end.split(':').map(Number);
        const startMinutes = startParts[0] * 60 + startParts[1];
        const endMinutes = endParts[0] * 60 + endParts[1];
        const nowMinutes = now.hour * 60 + now.minute;
        return nowMinutes >= startMinutes - 60 && nowMinutes <= endMinutes + 60;
    };

    const fetchStatus = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get('/api/gacha/status', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setStatus(response.data);
        } catch (err) {
            console.error('Error fetching gacha status:', err);
            setError(err.response?.data?.message || t('Failed to load gacha status.'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchStatus();
    }, []);

    const handleDraw = async (eventKey) => {
        setDrawingKey(eventKey);
        setError('');
        setErrors((prev) => ({ ...prev, [eventKey]: '' }));
        setResults((prev) => ({ ...prev, [eventKey]: null }));
        try {
            const token = localStorage.getItem('token');
            const response = await axios.post('/api/gacha/draw', { eventKey }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setResults((prev) => ({ ...prev, [eventKey]: response.data.reward }));
            await fetchStatus();
        } catch (err) {
            const message = err.response?.data?.message || t('Failed to draw gacha.');
            setErrors((prev) => ({ ...prev, [eventKey]: message }));
        } finally {
            setDrawingKey(null);
        }
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                <CircularProgress />
            </Box>
        );
    }

    const events = status?.events || [];
    const eventsToShow = events.filter((event) => event.open || isNearWindow(event.window));
    const eventTitles = {
        daily_free: t('Daily Free Gacha'),
        year_end_free: t('Year-end Free Gacha'),
        new_year_three_days: t('New Year Free Gacha')
    };
    const eventDescriptions = {
        daily_free: t('Daily gacha description.'),
        year_end_free: t('Year-end gacha description.'),
        new_year_three_days: t('New year gacha description.')
    };

    return (
        <Container maxWidth="sm" sx={{ py: 4 }}>
            {eventsToShow.length > 0 ? (
                eventsToShow.map((event) => (
                    <Card key={event.key} sx={{ borderRadius: 4, overflow: 'hidden', bgcolor: 'background.paper', mb: 3 }}>
                        <CardContent sx={{ p: 4, textAlign: 'center' }}>
                            <Typography variant="h4" fontWeight={900} sx={{ mb: 1 }}>
                                {eventTitles[event.key] || event.title}
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                                {eventDescriptions[event.key]}
                            </Typography>

                            {event.open ? (
                                <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
                                    {t('Remaining draws')}: {event.remaining}
                                </Typography>
                            ) : (
                                <Alert severity="info" sx={{ mb: 2 }}>
                                    {t('Gacha is not available right now.')}
                                </Alert>
                            )}

                            {results[event.key] !== null && results[event.key] !== undefined && (
                                <Alert severity="success" sx={{ mb: 2 }}>
                                    {t('You won')} {results[event.key]} ZSCoin!
                                </Alert>
                            )}

                            {errors[event.key] && (
                                <Alert severity="error" sx={{ mb: 2 }}>
                                    {errors[event.key]}
                                </Alert>
                            )}

                            <Button
                                variant="contained"
                                size="large"
                                disabled={!event.open || event.remaining <= 0 || drawingKey === event.key}
                                onClick={() => handleDraw(event.key)}
                                sx={{ px: 5, borderRadius: '999px', fontWeight: 800 }}
                            >
                                {drawingKey === event.key ? t('Drawing...') : t('Draw')}
                            </Button>
                        </CardContent>
                    </Card>
                ))
            ) : (
                <Alert severity="info">
                    {t('No gacha is available right now.')}
                </Alert>
            )}
            {error && (
                <Alert severity="error" sx={{ mt: 2 }}>
                    {error}
                </Alert>
            )}
        </Container>
    );
};

export default Gacha;
