import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
    Container, Typography, Box, Grid, Avatar, Card, CardContent,
    Divider, Stack, CircularProgress, Alert, Paper, IconButton, Button, useTheme
} from '@mui/material';
import {
    CalendarMonth as CalendarIcon,
    Language as WebIcon,
    Twitter as TwitterIcon,
    GitHub as GitHubIcon,
    AutoAwesome as ConstellationIcon
} from '@mui/icons-material';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import PostCard from './PostCard';
import RoleBadge from './RoleBadge';
import MarkdownRenderer from './MarkdownRenderer';


const UserProfile = ({ currentUser }) => {
    const { username } = useParams();
    const { t } = useTranslation();
    const theme = useTheme();
    const navigate = useNavigate();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [muteStatus, setMuteStatus] = useState({ loading: false, muted: false });
    const [enableMute, setEnableMute] = useState(() => localStorage.getItem('experimental_mute') === 'true');

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                try {
                    const aliasRes = await axios.get('/api/fediverse-alias/resolve', {
                        params: { alias: username }
                    });
                    const resolved = aliasRes.data?.username;
                    if (resolved && resolved !== username) {
                        navigate(`/users/${resolved}`, { replace: true });
                        return;
                    }
                } catch (resolveErr) { }

                const res = await axios.get(`/api/users/${username}/profile`);
                setProfile(res.data);
            } catch (err) {
                console.error("Error fetching user profile:", err);
                setError(err.response?.status === 404 ? t('User not found') : t('Internal server error'));
            } finally {
                setLoading(false);
            }
        };
        fetchProfile();
    }, [username, t, navigate]);

    useEffect(() => {
        const handleExperimentalChange = () => {
            setEnableMute(localStorage.getItem('experimental_mute') === 'true');
        };
        window.addEventListener('experimental-settings-change', handleExperimentalChange);
        window.addEventListener('storage', handleExperimentalChange);
        return () => {
            window.removeEventListener('experimental-settings-change', handleExperimentalChange);
            window.removeEventListener('storage', handleExperimentalChange);
        };
    }, []);

    useEffect(() => {
        if (!enableMute) return;
        if (!currentUser || !profile?.user) return;
        if (currentUser.id === profile.user.id) return;
        let isMounted = true;
        setMuteStatus((prev) => ({ ...prev, loading: true }));
        axios.get(`/api/mutes/status/${profile.user.id}`)
            .then((res) => {
                if (!isMounted) return;
                setMuteStatus({ loading: false, muted: !!res.data?.muted });
            })
            .catch(() => {
                if (!isMounted) return;
                setMuteStatus({ loading: false, muted: false });
            });
        return () => { isMounted = false; };
    }, [currentUser, profile, enableMute]);

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                <CircularProgress />
            </Box>
        );
    }

    if (error) {
        return (
            <Container maxWidth="md" sx={{ py: 4 }}>
                <Alert severity="error">{error}</Alert>
            </Container>
        );
    }

    if (!profile || !profile.user) {
        return (
            <Container maxWidth="md" sx={{ py: 4 }}>
                <Alert severity="error">{t('Profile not found')}</Alert>
            </Container>
        );
    }

    const { user, posts } = profile;

    const handleDeletePost = (postId) => {
        setProfile(prev => ({
            ...prev,
            posts: prev.posts.filter(p => p.id !== postId)
        }));
    };

    const handleToggleMute = async () => {
        if (!profile?.user || !currentUser) return;
        setMuteStatus((prev) => ({ ...prev, loading: true }));
        try {
            if (muteStatus.muted) {
                await axios.delete(`/api/mutes/${profile.user.id}`);
                setMuteStatus({ loading: false, muted: false });
            } else {
                await axios.post('/api/mutes', { muted_user_id: profile.user.id });
                setMuteStatus({ loading: false, muted: true });
            }
        } catch (err) {
            setMuteStatus((prev) => ({ ...prev, loading: false }));
        }
    };

    return (
        <Container maxWidth="lg" sx={{ pt: { xs: 4, md: 8 }, pb: 4 }}>
            {/* Banner Section */}
            <Box sx={{ position: 'relative', mb: { xs: 6, md: 8 }, pb: { xs: 10, md: 12 } }}>
                <Box sx={{
                    width: '100%', height: { xs: 200, md: 400 },
                    borderRadius: '32px',
                    backgroundImage: user.banner_path
                        ? `url(/api${user.banner_path})`
                        : (theme.palette.mode === 'dark'
                            ? 'linear-gradient(45deg, #1e293b 30%, #334155 90%)'
                            : 'linear-gradient(45deg, #f3f4f6 20%, #e2e8f0 90%)'),
                    backgroundSize: 'cover', backgroundPosition: 'center',
                    border: '1px solid',
                    borderColor: 'divider',
                    boxShadow: theme.palette.mode === 'dark'
                        ? 'inset 0 0 120px rgba(0,0,0,0.6)'
                        : 'inset 0 0 120px rgba(255,255,255,0.6)'
                }} />

                {/* Profile Card (Overlaying) */}
                <Box sx={{
                    position: 'absolute',
                    left: '50%',
                    top: '100%',
                    transform: 'translate(-50%, -50%)',
                    width: '90%',
                    maxWidth: '850px',
                    zIndex: 2
                }}>
                    <Paper sx={{
                        p: { xs: 3, md: 5 },
                        borderRadius: '32px',
                        background: theme.palette.mode === 'dark'
                            ? 'rgba(30, 41, 59, 0.9)'
                            : 'rgba(255, 255, 255, 0.85)',
                        backdropFilter: theme.palette.mode === 'dark' ? 'blur(20px)' : 'blur(14px)',
                        border: '1px solid',
                        borderColor: 'divider',
                        textAlign: 'center',
                        boxShadow: theme.palette.mode === 'dark'
                            ? '0 20px 60px rgba(0,0,0,0.5)'
                            : '0 20px 60px rgba(15, 23, 42, 0.12)'
                    }}>
                        <Avatar
                            src={user.icon_path ? `/api${user.icon_path}` : undefined}
                            sx={{
                                width: { xs: 100, md: 160 },
                                height: { xs: 100, md: 160 },
                                mx: 'auto',
                                mt: { xs: -8, md: -12 },
                                mb: 3,
                                bgcolor: 'primary.main',
                                fontSize: '4.5rem',
                                border: '8px solid',
                                borderColor: theme.palette.mode === 'dark' ? '#1e293b' : '#ffffff',
                                boxShadow: theme.palette.mode === 'dark'
                                    ? '0 8px 32px rgba(0,0,0,0.6)'
                                    : '0 8px 32px rgba(15, 23, 42, 0.2)'
                            }}
                        >
                            {!user.icon_path && user.username?.charAt(0).toUpperCase()}
                        </Avatar>

                        <Typography variant="h3" sx={{ fontWeight: 900, mb: 1, fontSize: { xs: '1.75rem', md: '2.5rem' } }}>
                            {user.display_name || user.username}
                        </Typography>

                        <Stack direction="row" spacing={1} justifyContent="center" alignItems="center" sx={{ mb: 2 }}>
                            <Typography variant="h6" sx={{ opacity: 0.6, fontWeight: 400 }}>
                                @{user.username}
                            </Typography>
                            <Box sx={{ display: 'flex', gap: 0.5 }}>
                                {user.roles?.map(r => (
                                    <RoleBadge key={r.id} role={r} size="small" />
                                ))}
                            </Box>
                        </Stack>
                        <Typography variant="body2" sx={{ opacity: 0.7, mb: 2 }}>
                            {t('Federation Handle')}: @{user.username}@zspick.site
                        </Typography>

                        {user.fediverse_alias && (
                            <Stack direction="row" spacing={1} justifyContent="center" alignItems="center" sx={{ mb: 2 }}>
                                <Typography variant="body2" sx={{ opacity: 0.7 }}>
                                    {t('Fediverse ID')}:
                                </Typography>
                                <Button
                                    component={Link}
                                    to={`/users/${user.fediverse_alias}`}
                                    size="small"
                                    variant="outlined"
                                >
                                    @{user.fediverse_alias}
                                </Button>
                            </Stack>
                        )}

                        <Stack direction="row" spacing={3} justifyContent="center" alignItems="center" sx={{ opacity: 0.7, mb: 3 }}>
                            <Stack direction="row" spacing={0.5} alignItems="center">
                                <CalendarIcon fontSize="small" />
                                <Typography variant="body2">
                                    {t('Joined At')}: {new Date(user.createdAt).toLocaleDateString()}
                                </Typography>
                            </Stack>
                        </Stack>

                        {user.bio && (
                            <Box sx={{ mb: 3, maxWidth: '600px', mx: 'auto' }}>
                                <Box sx={{ opacity: 0.9 }}>
                                    <MarkdownRenderer content={user.bio} fontSize="1rem" />
                                </Box>
                            </Box>
                        )}

                        {user.game_under_lord && (
                            <Box sx={{ mb: 3 }}>
                                <Alert severity="info" sx={{ justifyContent: 'center' }}>
                                    {`このアカウントは ${user.game_under_lord.lord_username || `ID: ${user.game_under_lord.lord_id}`} の支配下に置かれています。`}
                                </Alert>
                            </Box>
                        )}

                        <Box sx={{ mb: 3, display: 'flex', justifyContent: 'center', gap: 1, flexWrap: 'wrap' }}>
                            <Button
                                component={Link}
                                to={`/users/${user.username}/constellations`}
                                startIcon={<ConstellationIcon />}
                                variant="outlined"
                                sx={{
                                    borderRadius: '20px',
                                    color: 'text.primary',
                                    borderColor: 'divider',
                                    '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' }
                                }}
                            >
                                {t('Constellations')}
                            </Button>
                            {enableMute && currentUser && currentUser.id !== user.id && (
                                <Button
                                    onClick={handleToggleMute}
                                    variant={muteStatus.muted ? 'contained' : 'outlined'}
                                    color={muteStatus.muted ? 'error' : 'inherit'}
                                    disabled={muteStatus.loading}
                                    sx={{ borderRadius: '20px' }}
                                >
                                    {muteStatus.muted ? t('Unmute') : t('Mute')}
                                </Button>
                            )}
                        </Box>

                        {user.social_links && (
                            <Stack direction="row" spacing={3} justifyContent="center">
                                {user.social_links.twitter && (
                                    <IconButton component="a" href={`https://x.com/${user.social_links.twitter}`} target="_blank" color="primary" sx={{ bgcolor: 'action.hover' }}>
                                        <TwitterIcon />
                                    </IconButton>
                                )}
                                {user.social_links.github && (
                                    <IconButton component="a" href={`https://github.com/${user.social_links.github}`} target="_blank" color="inherit" sx={{ bgcolor: 'action.hover' }}>
                                        <GitHubIcon />
                                    </IconButton>
                                )}
                                {user.social_links.website && (
                                    <IconButton component="a" href={user.social_links.website} target="_blank" color="secondary" sx={{ bgcolor: 'action.hover' }}>
                                        <WebIcon />
                                    </IconButton>
                                )}
                            </Stack>
                        )}
                    </Paper>
                </Box>
            </Box>
            <Box sx={{ height: { xs: 240, md: 320 } }} />

            {/* User's Posts Feed */}
            <Box sx={{ mt: 0 }}>
                <Typography variant="h5" sx={{ fontWeight: 800, mb: 4 }}>
                    {t('Post List')} <Typography component="span" variant="h5" sx={{ opacity: 0.3 }}>({posts.length})</Typography>
                </Typography>

                {posts.length === 0 ? (
                    <Paper sx={{ p: 6, textAlign: 'center', bgcolor: 'background.paper', borderRadius: '24px', border: '1px dashed', borderColor: 'divider' }}>
                        <Typography sx={{ opacity: 0.5 }}>{t('No posts yet.')}</Typography>
                    </Paper>
                ) : (
                    <Grid container spacing={3}>
                        {posts.map(post => (
                            <Grid item xs={12} md={8} lg={6} key={post.id}>
                                <PostCard post={post} onDelete={handleDeletePost} />
                            </Grid>
                        ))}
                    </Grid>
                )}
            </Box>
        </Container>
    );
};

export default UserProfile;
