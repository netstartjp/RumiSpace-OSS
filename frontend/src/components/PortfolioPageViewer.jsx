import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
    Box, Typography, Container, CircularProgress, 
    Paper, Button, IconButton, Divider, AppBar, Toolbar
} from '@mui/material';
import { ArrowBack as BackIcon, Share as ShareIcon } from '@mui/icons-material';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import MarkdownRenderer from './MarkdownRenderer';

const PortfolioPageViewer = () => {
    const { pageId } = useParams();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const [page, setPage] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchPage = async () => {
            try {
                const res = await axios.get(`/api/portfolio/pages/${pageId}`);
                setPage(res.data);
            } catch (err) {
                console.error("Error fetching page:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchPage();
    }, [pageId]);

    if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;
    if (!page) return <Box sx={{ textAlign: 'center', py: 8 }}><Typography>{t('Page not found')}</Typography></Box>;

    const renderTemplate = () => {
        switch (page.template_id) {
            case 'minimal':
                return (
                    <Container maxWidth="sm" sx={{ py: { xs: 4, md: 10 } }}>
                        <Typography variant="h2" sx={{ fontWeight: 300, mb: 4, textAlign: 'center', color: '#fff' }}>
                            {page.title}
                        </Typography>
                        <Divider sx={{ mb: 6, opacity: 0.1 }} />
                        <Box sx={{ color: 'rgba(255,255,255,0.8)', lineHeight: 1.8 }}>
                            <MarkdownRenderer content={page.content} fontSize="1.1rem" />
                        </Box>
                    </Container>
                );
            case 'glass':
                return (
                    <Box sx={{ 
                        minHeight: '100vh', 
                        background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
                        py: { xs: 4, md: 8 }
                    }}>
                        <Container maxWidth="md">
                            <Paper sx={{ 
                                p: { xs: 3, md: 8 }, 
                                borderRadius: '40px',
                                background: 'rgba(255, 255, 255, 0.03)',
                                backdropFilter: 'blur(30px)',
                                border: '1px solid rgba(255, 255, 255, 0.1)',
                                boxShadow: '0 20px 50px rgba(0,0,0,0.4)'
                            }}>
                                <Typography variant="h3" sx={{ fontWeight: 900, mb: 4, background: 'linear-gradient(to right, #818cf8, #2dd4bf)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                                    {page.title}
                                </Typography>
                                <MarkdownRenderer content={page.content} />
                            </Paper>
                        </Container>
                    </Box>
                );
            case 'cyber':
                return (
                    <Box sx={{ bgcolor: '#000', color: '#00ff41', minHeight: '100vh', py: 8, fontFamily: 'monospace' }}>
                        <Container maxWidth="md">
                            <Box sx={{ border: '2px solid #00ff41', p: 4, boxShadow: '0 0 15px #00ff41' }}>
                                <Typography variant="h3" sx={{ fontWeight: 'bold', mb: 2, textTransform: 'uppercase', textShadow: '2px 2px #ff00ff' }}>
                                    {`> ${page.title}`}
                                </Typography>
                                <Divider sx={{ bgcolor: '#00ff41', mb: 4 }} />
                                <MarkdownRenderer content={page.content} />
                            </Box>
                        </Container>
                    </Box>
                );
            case 'magazine':
                return (
                    <Box sx={{ bgcolor: '#f4f4f4', color: '#1a1a1a', minHeight: '100vh', py: 0 }}>
                        <Box sx={{ height: '400px', bgcolor: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', px: 2, textAlign: 'center' }}>
                            <Typography variant="h1" sx={{ fontWeight: 900, textTransform: 'uppercase', letterSpacing: '-0.05em' }}>{page.title}</Typography>
                        </Box>
                        <Container maxWidth="md" sx={{ py: 8, bgcolor: '#fff', mt: -10, boxShadow: '0 30px 60px rgba(0,0,0,0.1)', mb: 8 }}>
                            <Box sx={{ columnCount: { md: 2 }, columnGap: 4, textAlign: 'justify' }}>
                                <MarkdownRenderer content={page.content} />
                            </Box>
                        </Container>
                    </Box>
                );
            case 'retro':
                return (
                    <Box sx={{ bgcolor: '#1a1a1a', color: '#33ff33', minHeight: '100vh', py: 4, fontFamily: '"Courier New", Courier, monospace' }}>
                        <Container maxWidth="md">
                            <Paper sx={{ bgcolor: '#000', p: 4, border: '4px double #33ff33', borderRadius: 0 }}>
                                <Typography variant="h4" sx={{ mb: 2 }}>{`*** ${page.title.toUpperCase()} ***`}</Typography>
                                <Divider sx={{ bgcolor: '#33ff33', mb: 4 }} />
                                <MarkdownRenderer content={page.content} />
                                <Box sx={{ mt: 4, textAlign: 'center', opacity: 0.5 }}>- EOF -</Box>
                            </Paper>
                        </Container>
                    </Box>
                );
            default:
                return (
                    <Container maxWidth="md" sx={{ py: 8 }}>
                        <Typography variant="h3" gutterBottom sx={{ fontWeight: 'bold' }}>{page.title}</Typography>
                        <Divider sx={{ mb: 4 }} />
                        <MarkdownRenderer content={page.content} />
                    </Container>
                );
        }
    };

    return (
        <Box sx={{ flexGrow: 1 }}>
            <AppBar position="static" color="transparent" elevation={0} sx={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <Toolbar>
                    <IconButton edge="start" color="inherit" onClick={() => navigate(-1)} sx={{ mr: 2 }}>
                        <BackIcon />
                    </IconButton>
                    <Typography variant="h6" sx={{ flexGrow: 1, opacity: 0.7 }}>{page.title}</Typography>
                    <IconButton color="inherit">
                        <ShareIcon />
                    </IconButton>
                </Toolbar>
            </AppBar>
            {renderTemplate()}
            <Box sx={{ py: 4, textAlign: 'center', opacity: 0.3 }}>
                <Link to={`/users/${page.user_id}/portfolio`} style={{ color: 'inherit', textDecoration: 'none' }}>
                    {t('Back to Portfolio')}
                </Link>
            </Box>
        </Box>
    );
};

export default PortfolioPageViewer;
