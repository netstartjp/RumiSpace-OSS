import React, { useRef, useEffect, useState } from 'react';
import { Box, Typography, Button, Paper, Avatar, CircularProgress, Container, Stack, IconButton, Divider } from '@mui/material';
import html2canvas from 'html2canvas';
import DownloadIcon from '@mui/icons-material/Download';
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import NavigateBeforeIcon from '@mui/icons-material/NavigateBefore';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import RoleBadge from './RoleBadge';

const Passport = ({ currentUser }) => {
    const { t } = useTranslation();
    const passportRef = useRef(null);
    const [user, setUser] = useState(currentUser);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(0);

    const touchStart = useRef(null);
    const touchEnd = useRef(null);
    const minSwipeDistance = 50;

    useEffect(() => {
        const fetchAllData = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem('token');
                const headers = token ? { Authorization: `Bearer ${token}` } : {};

                // 1. 最新のユーザー情報を取得 (createdAt 等を確実に含む)
                const userRes = await axios.get('/api/users/me', { headers });
                const userData = userRes.data;
                setUser(userData);

                // 2. そのユーザーのプロフィールから統計を計算
                if (userData && userData.username) {
                    const profileRes = await axios.get(`/api/users/${userData.username}/profile`, { headers });
                    const posts = profileRes.data.posts || [];
                    setStats({
                        totalPosts: posts.length,
                        imagePosts: posts.filter(p => p.type === 'image').length,
                        musicPosts: posts.filter(p => p.type === 'music' || p.type === 'mix').length,
                        thoughtPosts: posts.filter(p => p.type === 'thought').length
                    });
                }
            } catch (err) {
                console.error("Passport Data Fetch Error:", err);
                // エラー時は空の統計をセットして停止を防ぐ
                setStats({ totalPosts: 0, imagePosts: 0, musicPosts: 0, thoughtPosts: 0 });
            } finally {
                setLoading(false);
            }
        };
        fetchAllData();
    }, []); // マウント時に一度だけ確実に取得

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'ArrowRight') setPage(1);
            if (e.key === 'ArrowLeft') setPage(0);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const onTouchStart = (e) => { touchEnd.current = null; touchStart.current = e.targetTouches[0].clientX; };
    const onTouchMove = (e) => { touchEnd.current = e.targetTouches[0].clientX; };
    const onTouchEnd = () => {
        if (!touchStart.current || !touchEnd.current) return;
        const distance = touchStart.current - touchEnd.current;
        if (distance > minSwipeDistance) setPage(1);
        if (distance < -minSwipeDistance) setPage(0);
    };

    const handleDownload = async () => {
        if (!passportRef.current) return;
        try {
            const canvas = await html2canvas(passportRef.current, {
                backgroundColor: null,
                scale: 3,
                useCORS: true,
                logging: false,
                onclone: (clonedDoc) => {
                    const el = clonedDoc.getElementById('passport-container');
                    if (el) {
                        el.style.fontSize = '16px';
                        el.style.width = '600px';
                        el.style.height = '378px';
                        el.style.position = 'fixed';
                        el.style.top = '0';
                        el.style.left = '0';
                        el.style.zIndex = '9999';

                        // Force visibility if it was hidden (though it shouldn't be for page 0)
                        const paper = el.querySelector('.MuiPaper-root');
                        if (paper) {
                            paper.style.display = 'flex';
                            paper.style.width = '100%';
                            paper.style.height = '100%';
                        }
                    }
                }
            });

            const link = document.createElement('a');
            link.download = `rumi_passport_${user?.username || 'user'}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        } catch (err) {
            console.error("Passport generation failed", err);
            alert("Failed to generate passport image.");
        }
    };

    if (loading && !user) return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}><CircularProgress /></Box>;
    if (!user) return <Typography color="error" align="center" mt={4}>{t('User not found')}</Typography>;

    const joinDate = user.createdAt ? new Date(user.createdAt) : new Date();
    const joinYear = !isNaN(joinDate.getFullYear()) ? joinDate.getFullYear() : '----';
    const joinDateString = !isNaN(joinDate.getTime()) ? joinDate.toLocaleDateString() : 'Unknown';
    const planets = ['Kepler-186f', 'Proxima Centauri b', 'TRAPPIST-1e', 'Gliese 667 Cc', 'Earth-616', 'Andromeda Outpost'];
    const originPlanet = planets[user.id % planets.length] || 'Unknown System';
    const signatureCode = `ZN-${user.id.toString(16).toUpperCase().padStart(4, '0')}-${joinYear}`;

    return (
        <Container maxWidth="md" sx={{
            py: { xs: 2, sm: 8 }, px: { xs: 2, sm: 2 },
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            minHeight: '80vh'
        }}
            onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
        >
            <Box sx={{ mb: { xs: 2, sm: 4 }, textAlign: 'center' }}>
                <Typography variant="h4" sx={{ fontWeight: 800, mb: 1, letterSpacing: '0.1em', fontSize: { xs: '1.5rem', sm: '2.125rem' } }}>
                    {t('Identity Passport')}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: { xs: '0.75rem', sm: '1rem' } }}>
                    {t('Your official identification for the Rumi Space Federation.')}
                </Typography>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, opacity: 0.6 }}>
                <IconButton onClick={() => setPage(0)} disabled={page === 0} size="small"><NavigateBeforeIcon fontSize="small" /></IconButton>
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                    <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: page === 0 ? 'primary.main' : 'rgba(255,255,255,0.2)' }} />
                    <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: page === 1 ? 'primary.main' : 'rgba(255,255,255,0.2)' }} />
                </Box>
                <IconButton onClick={() => setPage(1)} disabled={page === 1} size="small"><NavigateNextIcon fontSize="small" /></IconButton>
            </Box>

            <Box id="passport-container"
                ref={page === 0 ? passportRef : null}
                sx={{
                    width: '100%',
                    maxWidth: '600px',
                    aspectRatio: '1.586',
                    position: 'relative',
                    fontSize: { xs: 'calc((100vw - 40px) / 37.5)', sm: '16px' }
                }}>
                {/* PAGE 1: PASSPORT */}
                <Paper
                    elevation={24}
                    sx={{
                        width: '100%', height: '100%', borderRadius: '1.5em',
                        background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)',
                        position: 'absolute', top: 0, left: 0, overflow: 'hidden',
                        display: page === 0 ? 'flex' : 'none', flexDirection: 'column', color: 'white', border: '0.06em solid rgba(255, 255, 255, 0.1)',
                    }}
                >
                    <Box sx={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: 'radial-gradient(circle at 80% 20%, rgba(129, 140, 248, 0.15) 0%, transparent 40%)', pointerEvents: 'none' }} />
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: '1.5em', borderBottom: '0.06em solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.2)', backdropFilter: 'blur(5px)' }}>
                        <Stack direction="row" alignItems="center" spacing={1}>
                            <RocketLaunchIcon sx={{ color: 'secondary.main', fontSize: '1.5em' }} />
                            <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: '0.15em', fontSize: '0.8em' }}>RUMI SPACE FEDERATION</Typography>
                        </Stack>
                        <Typography variant="caption" sx={{ fontFamily: 'monospace', opacity: 0.6, fontSize: '0.7em' }}>CLASS-A CITIZEN</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', flex: 1, p: '2em', gap: '2em' }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1em' }}>
                            <Box sx={{ p: '0.03em', border: '0.12em dashed rgba(255,255,255,0.3)', borderRadius: '50%' }}>
                                <Avatar
                                    src={user.icon_path ? `/api${user.icon_path}` : undefined}
                                    sx={{ width: '5em', height: '5em', bgcolor: 'primary.main', fontSize: '1.5em', fontWeight: 800 }}
                                >
                                    {!user.icon_path && user.username.charAt(0).toUpperCase()}
                                </Avatar>
                            </Box>
                            <Box sx={{ textAlign: 'center' }}>
                                <Typography variant="caption" sx={{ display: 'block', opacity: 0.5, fontSize: '0.6em' }}>ID NUMBER</Typography>
                                <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'secondary.light', fontSize: '0.8em' }}>{user.id.toString().padStart(8, '0')}</Typography>
                            </Box>
                        </Box>
                        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', overflow: 'hidden' }}>
                            <Box>
                                <Typography variant="caption" sx={{ opacity: 0.5, display: 'block', fontSize: '0.6em' }}>NAME</Typography>
                                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: '0.8em', mb: '1em', flexWrap: 'nowrap' }}>
                                    <Typography sx={{ fontWeight: 800, textTransform: 'uppercase', fontSize: '1.4em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.display_name || user.username}</Typography>
                                    {user.display_name && <Typography sx={{ opacity: 0.6, fontFamily: 'monospace', fontSize: '0.8em', whiteSpace: 'nowrap' }}>@{user.username}</Typography>}
                                </Box>
                                <Stack direction="row" spacing={4} sx={{ mb: '1em' }}>
                                    <Box><Typography variant="caption" sx={{ opacity: 0.5, display: 'block', fontSize: '0.6em' }}>ORIGIN</Typography><Typography sx={{ fontWeight: 600, fontSize: '0.8em' }}>{originPlanet}</Typography></Box>
                                    <Box><Typography variant="caption" sx={{ opacity: 0.5, display: 'block', fontSize: '0.6em' }}>JOINED</Typography><Typography sx={{ fontWeight: 600, fontSize: '0.8em' }}>{joinDateString}</Typography></Box>
                                </Stack>
                                <Box>
                                    <Typography variant="caption" sx={{ opacity: 0.5, display: 'block', mb: '0.3em', fontSize: '0.6em' }}>ROLES & CLEARANCE</Typography>
                                    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>{user.roles?.length > 0 ? user.roles.map(r => <RoleBadge key={r.id} role={r} />) : <RoleBadge role={{ name: 'Traveler', color: '#94a3b8' }} />}</Box>
                                </Box>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                                <Box><Typography sx={{ fontFamily: 'monospace', fontSize: '0.5em', opacity: 0.4, display: 'block' }}>DIGITAL SIGNATURE</Typography><Typography sx={{ fontFamily: 'monospace', color: 'secondary.main', fontSize: '0.7em' }}>{signatureCode}</Typography></Box>
                            </Box>
                        </Box>
                    </Box>
                </Paper>

                {/* PAGE 2: STATISTICS */}
                <Paper
                    elevation={24}
                    sx={{
                        width: '100%', height: '100%', borderRadius: '1.5em',
                        background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
                        position: 'absolute', top: 0, left: 0, overflow: 'hidden',
                        display: page === 1 ? 'flex' : 'none', flexDirection: 'column', color: 'white', border: '0.06em solid rgba(255, 255, 255, 0.1)',
                    }}
                >
                    <Box sx={{ p: '1.5em', borderBottom: '0.06em solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.2)' }}>
                        <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: '0.2em', color: 'primary.main', fontSize: '0.8em' }}>MISSION STATISTICS</Typography>
                    </Box>
                    <Box sx={{ flex: 1, p: '2.5em', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                        {stats ? (
                            <Stack spacing={2.5}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Typography sx={{ opacity: 0.7, fontSize: '1em' }}>Total Transmissions</Typography>
                                    <Typography sx={{ fontWeight: 800, fontFamily: 'monospace', fontSize: '2em' }}>{stats.totalPosts}</Typography>
                                </Box>
                                <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)' }} />
                                <Box sx={{ display: 'flex', gap: '1em' }}>
                                    {[
                                        { label: 'IMAGES', val: stats.imagePosts, color: 'secondary.main' },
                                        { label: 'AUDIO', val: stats.musicPosts, color: 'primary.light' },
                                        { label: 'THOUGHTS', val: stats.thoughtPosts, color: 'white' }
                                    ].map(s => (
                                        <Box key={s.label} sx={{ flex: 1, p: '1em', bgcolor: 'rgba(255,255,255,0.03)', borderRadius: '0.75em', textAlign: 'center', border: '0.06em solid rgba(255,255,255,0.05)' }}>
                                            <Typography sx={{ fontWeight: 700, color: s.color, fontSize: '1.2em' }}>{s.val}</Typography>
                                            <Typography sx={{ opacity: 0.6, fontSize: '0.6em', fontWeight: 700 }}>{s.label}</Typography>
                                        </Box>
                                    ))}
                                </Box>
                                <Box sx={{ mt: '0.5em' }}>
                                    <Typography sx={{ opacity: 0.5, display: 'block', mb: '0.3em', textAlign: 'center', fontWeight: 700, fontSize: '0.65em' }}>CONTRIBUTION LEVEL</Typography>
                                    <Box sx={{ width: '100%', height: '0.4em', bgcolor: 'rgba(255,255,255,0.1)', borderRadius: '0.2em', overflow: 'hidden' }}>
                                        <Box sx={{ width: `${Math.min(stats.totalPosts * 5, 100)}%`, height: '100%', bgcolor: 'secondary.main', boxShadow: '0 0 0.6em #2dd4bf' }} />
                                    </Box>
                                </Box>
                            </Stack>
                        ) : (
                            <Box sx={{ textAlign: 'center' }}><CircularProgress size="2.5em" /><Typography sx={{ display: 'block', mt: 1, opacity: 0.5, fontSize: '0.8em' }}>Scanning Data...</Typography></Box>
                        )}
                    </Box>
                </Paper>
            </Box>

            <Box sx={{ mt: 4, visibility: page === 0 ? 'visible' : 'hidden' }}>
                <Button
                    variant="contained" size="large" startIcon={<DownloadIcon />} onClick={handleDownload}
                    sx={{
                        borderRadius: '30px', px: 5, py: 1.5,
                        background: 'linear-gradient(45deg, #4f46e5 30%, #ec4899 90%)',
                        boxShadow: '0 8px 20px rgba(79, 70, 229, 0.4)',
                        fontSize: '1.1rem', fontWeight: 700
                    }}
                >
                    {t('Download Passport')}
                </Button>
            </Box>
        </Container>
    );
};

export default Passport;