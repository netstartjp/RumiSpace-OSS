import React, { useState, useEffect } from 'react';
import {
    Box, TextField, Button, MenuItem, Typography, Paper, 
    Divider, Stack, Alert, CircularProgress, IconButton, Grid
} from '@mui/material';
import { Delete as DeleteIcon, Save as SaveIcon, ArrowBack as BackIcon } from '@mui/icons-material';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import MarkdownRenderer from './MarkdownRenderer';

const PortfolioPageEditor = ({ pageId, onSave, onCancel }) => {
    const { t } = useTranslation();
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [template, setTemplate] = useState('default');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    useEffect(() => {
        if (pageId) {
            fetchPage();
        }
    }, [pageId]);

    const fetchPage = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`/api/portfolio/pages/${pageId}`);
            setTitle(res.data.title);
            setContent(res.data.content);
            setTemplate(res.data.template_id);
        } catch (err) {
            setMessage({ type: 'error', text: t('Failed to load page') });
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        if (!title.trim()) {
            setMessage({ type: 'error', text: t('Title is required') });
            return;
        }
        setSaving(true);
        try {
            const token = localStorage.getItem('token');
            const payload = { title, content, template_id: template };
            let res;
            if (pageId) {
                res = await axios.put(`/api/portfolio/pages/${pageId}`, payload, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            } else {
                res = await axios.post('/api/portfolio/pages', payload, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            }
            setMessage({ type: 'success', text: t('Page saved successfully!') });
            if (onSave) onSave(res.data);
        } catch (err) {
            setMessage({ type: 'error', text: t('Failed to save page') });
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>;

    return (
        <Box>
            <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3 }}>
                <IconButton onClick={onCancel}><BackIcon /></IconButton>
                <Typography variant="h5" sx={{ fontWeight: 800 }}>
                    {pageId ? t('Edit Page') : t('Create Page')}
                </Typography>
            </Stack>

            {message.text && <Alert severity={message.type} sx={{ mb: 3 }}>{message.text}</Alert>}

            <Grid container spacing={3}>
                <Grid item xs={12} md={7}>
                    <Paper sx={{ p: 3, borderRadius: '16px', mb: 3 }}>
                        <TextField
                            fullWidth
                            label={t('Page Title')}
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            variant="outlined"
                            sx={{ mb: 3 }}
                        />
                        <TextField
                            fullWidth
                            select
                            label={t('Template')}
                            value={template}
                            onChange={(e) => setTemplate(e.target.value)}
                            sx={{ mb: 3 }}
                        >
                            <MenuItem value="default">{t('Normal')}</MenuItem>
                            <MenuItem value="minimal">{t('Minimalist')}</MenuItem>
                            <MenuItem value="glass">{t('Glassmorphism')}</MenuItem>
                            <MenuItem value="cyber">{t('Cyberpunk')}</MenuItem>
                            <MenuItem value="magazine">{t('Magazine')}</MenuItem>
                            <MenuItem value="retro">{t('Retro')}</MenuItem>
                        </TextField>
                        <TextField
                            fullWidth
                            multiline
                            rows={15}
                            label={t('Page Content')}
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            variant="outlined"
                            helperText={t('Supports Markdown')}
                        />
                        <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
                            <Button
                                variant="contained"
                                startIcon={<SaveIcon />}
                                onClick={handleSave}
                                disabled={saving}
                                fullWidth
                                sx={{ borderRadius: '12px', py: 1.5 }}
                            >
                                {t('Save Page')}
                            </Button>
                        </Box>
                    </Paper>
                </Grid>

                <Grid item xs={12} md={5}>
                    <Typography variant="subtitle2" sx={{ mb: 1, opacity: 0.5, textTransform: 'uppercase' }}>{t('Preview')}</Typography>
                    <Paper sx={{ p: 3, borderRadius: '16px', minHeight: '400px', maxHeight: '600px', overflowY: 'auto', border: '1px solid rgba(255,255,255,0.05)' }}>
                        <Typography variant="h4" sx={{ mb: 3, fontWeight: 'bold' }}>{title || t('Untitled')}</Typography>
                        <Divider sx={{ mb: 3 }} />
                        <MarkdownRenderer content={content} />
                    </Paper>
                </Grid>
            </Grid>
        </Box>
    );
};

export default PortfolioPageEditor;
