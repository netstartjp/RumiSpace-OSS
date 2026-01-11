import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from '../axiosConfig';
import { Box, Typography, Container, CircularProgress, Paper, Avatar, Stack, Button } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import MarkdownRenderer from './MarkdownRenderer';
import { useTranslation } from 'react-i18next';

const NovelViewer = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const [novel, setNovel] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [savedProgress, setSavedProgress] = useState(0);
    const progressKey = `novel_progress_${id}`;
    const hasRestored = useRef(false);

    useEffect(() => {
        const fetchNovel = async () => {
            setLoading(true);
            try {
                const res = await axios.get(`/api/novels/${id}`);
                setNovel(res.data);
            } catch (err) {
                setError(err.response?.data?.message || t('Failed to load novel'));
            } finally {
                setLoading(false);
            }
        };
        fetchNovel();
    }, [id, t]);

    // Restore scroll position
    useEffect(() => {
        if (!novel) return;
        const saved = parseInt(localStorage.getItem(progressKey) || '0', 10);
        if (!isNaN(saved) && saved > 0) {
            setSavedProgress(saved);
            setTimeout(() => {
                window.scrollTo({ top: saved, behavior: 'smooth' });
                hasRestored.current = true;
            }, 100);
        }
    }, [novel, progressKey]);

    // Save reading progress
    useEffect(() => {
        if (!novel) return;
        const handler = () => {
            localStorage.setItem(progressKey, Math.max(window.scrollY, 0).toString());
        };
        window.addEventListener('scroll', handler);
        return () => {
            handler();
            window.removeEventListener('scroll', handler);
        };
    }, [novel, progressKey]);

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    if (error || !novel) {
        return (
            <Container maxWidth="md" sx={{ py: 4 }}>
                <Typography color="error">{error || t('Novel not found')}</Typography>
                <Button startIcon={<ArrowBackIcon />} sx={{ mt: 2 }} onClick={() => navigate(-1)}>
                    {t('Back')}
                </Button>
            </Container>
        );
    }

    return (
        <Container maxWidth="md" sx={{ py: 4 }}>
            <Button startIcon={<ArrowBackIcon />} sx={{ mb: 2 }} onClick={() => navigate(-1)}>
                {t('Back')}
            </Button>
            {savedProgress > 0 && (
                <Button
                    variant="outlined"
                    size="small"
                    sx={{ mb: 2, ml: 1 }}
                    onClick={() => window.scrollTo({ top: savedProgress, behavior: 'smooth' })}
                >
                    {t('Resume Reading')}
                </Button>
            )}
            <Paper sx={{ p: { xs: 2, md: 4 }, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
                <Typography variant="h4" sx={{ fontWeight: 800, mb: 1 }}>
                    {novel.title}
                </Typography>
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }}>
                    <Avatar src={novel.user?.icon_path ? `/api${novel.user.icon_path}` : undefined} />
                    <Box>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                            {novel.user?.display_name || novel.user?.username || 'Unknown'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            @{novel.user?.username || 'unknown'} ・ {new Date(novel.createdAt).toLocaleString()}
                        </Typography>
                    </Box>
                </Stack>

                {novel.cover_image && (
                    <Box
                        component="img"
                        src={`/api${novel.cover_image}`}
                        alt={novel.title}
                        sx={{ width: '100%', borderRadius: 2, mb: 3 }}
                    />
                )}

                {novel.summary && (
                    <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: 'background.default' }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                            {t('Summary')}
                        </Typography>
                        <Typography variant="body1" color="text.secondary">
                            {novel.summary}
                        </Typography>
                    </Paper>
                )}

                <MarkdownRenderer content={novel.body} fontSize="1.05rem" />
            </Paper>
        </Container>
    );
};

export default NovelViewer;
