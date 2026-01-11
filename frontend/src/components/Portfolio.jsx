import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
    Container, Typography, Box, Grid, Avatar, Card, CardContent,
    CircularProgress, Button, Stack, Divider, IconButton, Paper
} from '@mui/material';
import {
    Twitter as TwitterIcon,
    GitHub as GitHubIcon,
    Language as WebIcon,
    MusicNote as MusicIcon,
    Brush as ArtIcon,
    ChatBubbleOutline as ThoughtIcon,
    RocketLaunch as RocketLaunchIcon
} from '@mui/icons-material';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import PostCard from './PostCard';
import MarkdownRenderer from './MarkdownRenderer';

const Portfolio = () => {
    const { username } = useParams();
    const { t } = useTranslation();
    const [data, setData] = useState(null);
    const [pages, setPages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchPortfolio = async () => {
            try {
                const profileRes = await axios.get(`/api/users/${username}/profile`);
                const portfolioRes = await axios.get(`/api/portfolio/${username}`);
                const pagesRes = await axios.get(`/api/portfolio/${username}/pages`);
                
                const user = profileRes.data.user;
                if (user && typeof user.social_links === 'string') {
                    try { user.social_links = JSON.parse(user.social_links); } catch(e) { user.social_links = {}; }
                }

                const portfolioData = {
                    user: user,
                    settings: portfolioRes.data.settings || {},
                    items: portfolioRes.data.items || []
                };
                setData(portfolioData);
                setPages(pagesRes.data);

                // Update Page Title
                const name = user.display_name || user.username;
                const portfolioTitle = portfolioData.settings.title || t('Portfolio');
                document.title = `${portfolioTitle} | ${name}`;

            } catch (err) {
                console.error("Portfolio Fetch Error:", err);
                setError(t('Failed to load portfolio'));
            } finally {
                setLoading(false);
            }
        };
        fetchPortfolio();

        // Cleanup title on unmount
        return () => {
            document.title = 'ZenSky Space';
        };
    }, [username, t]);

    if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 10, bgcolor: 'background.default', minHeight: '100vh' }}><CircularProgress /></Box>;
    if (error || !data) return <Container sx={{ py: 10 }}><Typography color="error">{error}</Typography></Container>;

    const { user, settings, items } = data;
    const themeColor = settings.theme_color || '#818cf8';

    return (
        <Box sx={{ 
            minHeight: '100vh', 
            bgcolor: 'background.default',
            backgroundImage: `radial-gradient(circle at 50% 0%, ${themeColor}20 0%, transparent 70%), 
                             radial-gradient(circle at 0% 100%, ${themeColor}10 0%, transparent 40%)`,
            pb: 10,
            color: 'text.primary'
        }}>
            {/* Minimal Back Navigation */}
            <Box sx={{ position: 'fixed', top: 20, left: 20, zIndex: 100 }}>
                <Button 
                    component={Link} to="/" 
                    variant="text" 
                    sx={{ 
                        color: 'white', 
                        opacity: 0.3, 
                        '&:hover': { opacity: 1, bgcolor: 'rgba(255,255,255,0.05)' },
                        borderRadius: '20px',
                        backdropFilter: 'blur(10px)'
                    }}
                >
                    ← ZenSky Space
                </Button>
            </Box>

            {/* Header / Cover */}
            <Box sx={{ 
                pt: { xs: 12, md: 15 }, pb: 8, 
                textAlign: 'center',
            }}>
                <Container maxWidth="md">
                    <Avatar 
                        src={user.icon_path ? `/api${user.icon_path}` : undefined}
                        sx={{ 
                            width: { xs: 100, md: 140 }, 
                            height: { xs: 100, md: 140 }, 
                            mx: 'auto', mb: 4, 
                            bgcolor: themeColor, fontSize: '4rem', fontWeight: 900,
                            boxShadow: `0 0 50px ${themeColor}50`,
                            border: `4px solid rgba(255,255,255,0.1)`
                        }}
                    >
                        {!user.icon_path && user.username.charAt(0).toUpperCase()}
                    </Avatar>
                    
                    <Typography variant="h2" sx={{ 
                        fontWeight: 900, 
                        mb: 1, 
                        letterSpacing: '-0.04em',
                        fontSize: { xs: '2.5rem', md: '4rem' }
                    }}>
                        {settings.title || (user.display_name || user.username)}
                    </Typography>
                    
                    {(settings.title && user.display_name) && (
                        <Typography variant="h6" sx={{ opacity: 0.6, mb: 4, fontWeight: 500, letterSpacing: '0.1em' }}>
                            BY {user.display_name}
                        </Typography>
                    )}

                    {settings.description && (
                        <Box sx={{ maxWidth: '700px', mx: 'auto', mb: 5 }}>
                            <MarkdownRenderer content={settings.description} fontSize="1.2rem" color="text.secondary" />
                        </Box>
                    )}

                    <Stack direction="row" spacing={2} justifyContent="center">
                        {user.social_links?.twitter && (
                            <IconButton component="a" href={`https://x.com/${user.social_links.twitter}`} target="_blank" sx={{ color: themeColor, border: `1px solid ${themeColor}40` }}>
                                <TwitterIcon />
                            </IconButton>
                        )}
                        {user.social_links?.github && (
                            <IconButton component="a" href={`https://github.com/${user.social_links.github}`} target="_blank" sx={{ color: themeColor, border: `1px solid ${themeColor}40` }}>
                                <GitHubIcon />
                            </IconButton>
                        )}
                        {user.social_links?.website && (
                            <IconButton component="a" href={user.social_links.website} target="_blank" sx={{ color: themeColor, border: `1px solid ${themeColor}40` }}>
                                <WebIcon />
                            </IconButton>
                        )}
                    </Stack>
                </Container>
            </Box>

            {/* Pages Section */}
            {pages.length > 0 && (
                <Container maxWidth="md" sx={{ mt: 2, mb: 10 }}>
                    <Typography variant="h6" sx={{ 
                        color: themeColor, fontWeight: 900, mb: 4, letterSpacing: '0.2em', textAlign: 'center'
                    }}>
                        {t('Pages').toUpperCase()}
                    </Typography>
                    <Stack spacing={2}>
                        {pages.map(page => (
                            <Paper 
                                key={page.id} 
                                component={Link} 
                                to={`/portfolio/pages/${page.id}`}
                                sx={{ 
                                    p: 3, 
                                    bgcolor: 'rgba(255,255,255,0.02)', 
                                    borderRadius: '16px',
                                    border: '1px solid rgba(255,255,255,0.05)',
                                    textDecoration: 'none',
                                    color: 'inherit',
                                    transition: 'all 0.3s ease',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    '&:hover': {
                                        bgcolor: 'rgba(255,255,255,0.05)',
                                        borderColor: themeColor,
                                        transform: 'translateX(10px)'
                                    }
                                }}
                            >
                                <Typography variant="h6" sx={{ fontWeight: 700 }}>{page.title}</Typography>
                                <Typography variant="caption" sx={{ opacity: 0.3 }}>{new Date(page.createdAt).toLocaleDateString()}</Typography>
                            </Paper>
                        ))}
                    </Stack>
                </Container>
            )}

            {/* Gallery Section */}
            <Container maxWidth="lg" sx={{ mt: 4 }}>
                {items.length === 0 ? (
                    <Paper sx={{ p: 10, textAlign: 'center', bgcolor: 'rgba(255,255,255,0.01)', borderRadius: 8, border: '1px dashed rgba(255,255,255,0.05)' }}>
                        <Typography sx={{ opacity: 0.3, letterSpacing: '0.2em' }}>VOID</Typography>
                    </Paper>
                ) : (
                    <Grid container spacing={6}>
                        {items.map((item) => (
                            <Grid item xs={12} sm={item.post.type === 'thought' ? 12 : 6} md={item.post.type === 'thought' ? 12 : 4} key={item.id}>
                                <Box sx={{ transition: 'transform 0.4s ease', '&:hover': { transform: 'translateY(-10px)' } }}>
                                    {item.category_name && item.category_name !== 'General' && (
                                        <Typography variant="overline" sx={{ 
                                            color: themeColor, fontWeight: 900, ml: 1, opacity: 0.8
                                        }}>
                                            {item.category_name}
                                        </Typography>
                                    )}
                                    <PostCard post={item.post} />
                                </Box>
                            </Grid>
                        ))}
                    </Grid>
                )}
            </Container>

            {/* Subfooter */}
            <Container maxWidth="md" sx={{ mt: 20, mb: 10, textAlign: 'center' }}>
                <Box sx={{ mb: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                    <Divider sx={{ flex: 1, opacity: 0.1 }} />
                    <RocketLaunchIcon sx={{ opacity: 0.2 }} />
                    <Divider sx={{ flex: 1, opacity: 0.1 }} />
                </Box>
                
                <Typography variant="body2" sx={{ opacity: 0.4, mb: 2 }}>
                    {t('Created with ZenSky Space')}
                </Typography>
                
                <Stack direction="row" spacing={3} justifyContent="center">
                    <Button 
                        component={Link} to={`/users/${user.username}`} 
                        variant="outlined" 
                        sx={{ borderColor: 'rgba(255,255,255,0.1)', color: 'white', borderRadius: '30px', px: 4 }}
                    >
                        {t('Connect on ZenSky')}
                    </Button>
                </Stack>
            </Container>
        </Box>
    );
};

export default Portfolio;
