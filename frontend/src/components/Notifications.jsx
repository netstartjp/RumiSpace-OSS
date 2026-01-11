import React, { useState, useEffect } from 'react';
import {
    Box,
    Typography,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
    IconButton,
    Button,
    Divider,
    CircularProgress,
    Paper
} from '@mui/material';
import {
    Comment as CommentIcon,
    Reply as ReplyIcon,
    CheckCircle as CheckCircleIcon,
    FiberManualRecord as UnreadIcon,
    EmojiEmotionsOutlined as EmojiEmotionsOutlinedIcon
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';

const Notifications = ({ setUnreadCount = () => {} }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchNotifications = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get('/api/notifications', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setNotifications(res.data);
            const unread = res.data.filter(n => !n.is_read).length;
            setUnreadCount(unread);
        } catch (err) {
            console.error('Error fetching notifications:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchNotifications();
    }, []);

    const markAsRead = async (id) => {
        try {
            const token = localStorage.getItem('token');
            await axios.post(`/api/notifications/${id}/read`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const updated = notifications.map(n => n.id === id ? { ...n, is_read: true } : n);
            setNotifications(updated);
            const unread = updated.filter(n => !n.is_read).length;
            setUnreadCount(unread);
        } catch (err) {
            console.error('Error marking as read:', err);
        }
    };

    const markAllAsRead = async () => {
        try {
            const token = localStorage.getItem('token');
            await axios.post('/api/notifications/read-all', {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const updated = notifications.map(n => ({ ...n, is_read: true }));
            setNotifications(updated);
            setUnreadCount(0);
        } catch (err) {
            console.error('Error marking all as read:', err);
        }
    };

    const getTimeAgo = (dateString) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffInSeconds = Math.floor((now - date) / 1000);

        if (diffInSeconds < 60) return t('just now');
        if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
        if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
        return date.toLocaleDateString();
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box sx={{ maxWidth: 800, mx: 'auto', p: { xs: 2, md: 4 } }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>
                    {t('Notifications')}
                </Typography>
                {notifications.some(n => !n.is_read) && (
                    <Button
                        variant="outlined"
                        size="small"
                        onClick={markAllAsRead}
                        startIcon={<CheckCircleIcon />}
                    >
                        {t('Mark all as read')}
                    </Button>
                )}
            </Box>

            {notifications.length === 0 ? (
                <Paper sx={{ p: 4, textAlign: 'center', borderRadius: 4 }}>
                    <Typography color="text.secondary">
                        {t('No notifications yet.')}
                    </Typography>
                </Paper>
            ) : (
                <Paper sx={{ borderRadius: 4, overflow: 'hidden' }}>
                    <List sx={{ p: 0 }}>
                        {notifications.map((notification, index) => (
                            <React.Fragment key={notification.id}>
                                <ListItem
                                    alignItems="flex-start"
                                    sx={{
                                        bgcolor: notification.is_read ? 'transparent' : 'action.hover',
                                        transition: 'all 0.2s',
                                        '&:hover': { bgcolor: 'action.selected' },
                                        cursor: 'pointer'
                                    }}
                                    onClick={() => {
                                        if (!notification.is_read) markAsRead(notification.id);
                                        navigate(`/posts/${notification.post_id}`);
                                    }}
                                >
                                    <ListItemIcon sx={{ mt: 1 }}>
                                        {notification.type === 'comment' ? (
                                            <CommentIcon color="primary" />
                                        ) : notification.type === 'reaction' ? (
                                            <EmojiEmotionsOutlinedIcon color="warning" />
                                        ) : (
                                            <ReplyIcon color="secondary" />
                                        )}
                                    </ListItemIcon>
                                    <ListItemText
                                        primary={
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                                <Typography variant="subtitle1" component="span" sx={{ fontWeight: 600 }}>
                                                    {notification.actor?.display_name || notification.actor?.username || 'Unknown'}
                                                </Typography>
                                                <Typography variant="body2" component="span">
                                                    {notification.type === 'comment'
                                                        ? t('commented on your post')
                                                        : notification.type === 'reaction'
                                                            ? t('reacted to your post')
                                                            : t('replied to your comment')}
                                                </Typography>
                                                {notification.type === 'reaction' && notification.reaction_emoji && (
                                                    <Box
                                                        component="span"
                                                        sx={{
                                                            px: 0.75,
                                                            py: 0.1,
                                                            borderRadius: '999px',
                                                            bgcolor: 'action.selected',
                                                            fontSize: '0.85rem'
                                                        }}
                                                    >
                                                        {notification.reaction_emoji}
                                                    </Box>
                                                )}
                                                {!notification.is_read && (
                                                    <UnreadIcon sx={{ fontSize: 12, color: 'primary.main' }} />
                                                )}
                                            </Box>
                                        }
                                        secondary={
                                            <Typography variant="caption" sx={{ mt: 0.5, display: 'block' }} color="text.secondary">
                                                {getTimeAgo(notification.createdAt)}
                                            </Typography>
                                        }
                                    />
                                    {!notification.is_read && (
                                        <IconButton
                                            size="small"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                markAsRead(notification.id);
                                            }}
                                            sx={{ alignSelf: 'center' }}
                                        >
                                            <CheckCircleIcon fontSize="small" />
                                        </IconButton>
                                    )}
                                </ListItem>
                                {index < notifications.length - 1 && <Divider component="li" />}
                            </React.Fragment>
                        ))}
                    </List>
                </Paper>
            )}
        </Box>
    );
};

export default Notifications;
