import React, { useState, useEffect } from 'react';
import {
    Container, Typography, Box, Paper, Grid, Button, IconButton, 
    Stack, Divider, CircularProgress, Menu, MenuItem, Dialog, DialogContent
} from '@mui/material';
import {
    Cloud as CloudIcon,
    Delete as DeleteIcon,
    Storage as StorageIcon,
    Add as AddIcon,
    Brush as BrushIcon,
    InsertDriveFile as FileIcon
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import ZenSkyPaint from './ZenSkyPaint';

const Cloud = () => {
    const { t } = useTranslation();
    const [files, setFiles] = useState([]);
    const [usage, setUsage] = useState({ total_usage: 0, file_count: 0 });
    const [loading, setLoading] = useState(true);
    
    // UI State
    const [anchorEl, setAnchorEl] = useState(null);
    const [showPaint, setShowPaint] = useState(false);

    useEffect(() => {
        fetchCloudData();
    }, []);

    const fetchCloudData = async () => {
        try {
            const [filesRes, usageRes] = await Promise.all([
                axios.get('/api/cloud/files', {
                    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
                }),
                axios.get('/api/cloud/usage', {
                    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
                })
            ]);
            setFiles(filesRes.data);
            setUsage(usageRes.data);
        } catch (err) {
            console.error('Failed to fetch cloud data:', err);
        } finally {
            setLoading(false);
        }
    };

    const deleteFile = async (id) => {
        if (!window.confirm(t('Are you sure you want to delete this file?'))) return;
        try {
            await axios.delete(`/api/cloud/files/${id}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
            });
            await fetchCloudData();
        } catch (err) {
            console.error('Failed to delete file:', err);
        }
    };

    const formatSize = (bytes) => {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    const handleCreateClick = (event) => {
        setAnchorEl(event.currentTarget);
    };

    const handleCloseMenu = () => {
        setAnchorEl(null);
    };

    const handleOpenPaint = () => {
        handleCloseMenu();
        setShowPaint(true);
    };

    if (showPaint) {
        return (
            <Box sx={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', zIndex: 1200, bgcolor: 'background.default' }}>
                <ZenSkyPaint onClose={() => {
                    setShowPaint(false);
                    fetchCloudData(); // Refresh list after closing paint
                }} />
            </Box>
        );
    }

    return (
        <Container maxWidth="lg" sx={{ py: 4 }}>
            <Box sx={{ mb: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                    <Typography variant="h4" sx={{ fontWeight: 900, display: 'flex', alignItems: 'center', gap: 2 }}>
                        <CloudIcon color="primary" fontSize="large" /> {t('Cloud')}
                    </Typography>
                    <Typography variant="body1" color="text.secondary">
                        {t('Manage your personal data and creative projects.')}
                    </Typography>
                </Box>
                <Paper sx={{ p: 2, borderRadius: 4, display: 'flex', alignItems: 'center', gap: 3 }}>
                    <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="caption" color="text.secondary" display="block">{t('Usage')}</Typography>
                        <Typography variant="h6" sx={{ fontWeight: 800 }}>{formatSize(usage.total_usage)}</Typography>
                    </Box>
                    <Divider orientation="vertical" flexItem />
                    <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="caption" color="text.secondary" display="block">{t('Files')}</Typography>
                        <Typography variant="h6" sx={{ fontWeight: 800 }}>{usage.file_count}</Typography>
                    </Box>
                </Paper>
            </Box>

            <Box sx={{ mb: 4 }}>
                <Button 
                    variant="contained" 
                    startIcon={<AddIcon />} 
                    onClick={handleCreateClick}
                    sx={{ borderRadius: '20px', px: 4, py: 1.5, fontWeight: 700 }}
                >
                    {t('Create New')}
                </Button>
                <Menu
                    anchorEl={anchorEl}
                    open={Boolean(anchorEl)}
                    onClose={handleCloseMenu}
                    PaperProps={{
                        elevation: 4,
                        sx: { borderRadius: 4, minWidth: 200, mt: 1 }
                    }}
                >
                    <MenuItem onClick={handleOpenPaint} sx={{ py: 2, gap: 2 }}>
                        <BrushIcon color="secondary" />
                        <Box>
                            <Typography fontWeight={700}>{t('ZenSky Paint')}</Typography>
                            <Typography variant="caption" color="text.secondary">{t('Create digital art')}</Typography>
                        </Box>
                    </MenuItem>
                    {/* Future: Add Text Editor, etc. */}
                </Menu>
            </Box>

            <Typography variant="h6" sx={{ mb: 3, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1 }}>
                <StorageIcon fontSize="small" /> {t('Your Files')}
            </Typography>

            {loading ? (
                <Box sx={{ textAlign: 'center', py: 8 }}><CircularProgress /></Box>
            ) : files.length === 0 ? (
                <Paper sx={{ p: 8, textAlign: 'center', borderRadius: 6, border: '2px dashed', borderColor: 'divider', bgcolor: 'transparent' }}>
                    <CloudIcon sx={{ fontSize: 60, color: 'text.secondary', opacity: 0.3, mb: 2 }} />
                    <Typography variant="h6" color="text.secondary">{t('No files in cloud.')}</Typography>
                    <Typography variant="body2" color="text.secondary">{t('Create a new file to get started.')}</Typography>
                </Paper>
            ) : (
                <Grid container spacing={3}>
                    {files.map(file => (
                        <Grid item xs={12} sm={6} md={4} lg={3} key={file.id}>
                            <Paper sx={{ 
                                p: 2, 
                                borderRadius: 4,
                                position: 'relative',
                                transition: 'transform 0.2s',
                                '&:hover': { transform: 'translateY(-4px)', boxShadow: 6 }
                            }}>
                                <Box sx={{ 
                                    aspectRatio: '16/9',
                                    borderRadius: 3, 
                                    overflow: 'hidden', 
                                    bgcolor: 'background.default',
                                    mb: 2,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    border: '1px solid',
                                    borderColor: 'divider'
                                }}>
                                    {file.mime_type?.startsWith('image/') ? (
                                        <img 
                                            src={`/api${file.file_path}`} 
                                            alt={file.original_name} 
                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                                        />
                                    ) : (
                                        <FileIcon sx={{ fontSize: 40, color: 'text.secondary' }} />
                                    )}
                                </Box>
                                <Typography variant="subtitle1" sx={{ fontWeight: 700, noWrap: true, mb: 0.5 }}>
                                    {file.original_name}
                                </Typography>
                                <Stack direction="row" justifyContent="space-between" alignItems="center">
                                    <Typography variant="caption" color="text.secondary">
                                        {formatSize(file.file_size)}
                                    </Typography>
                                    <IconButton size="small" color="error" onClick={() => deleteFile(file.id)}>
                                        <DeleteIcon fontSize="small" />
                                    </IconButton>
                                </Stack>
                            </Paper>
                        </Grid>
                    ))}
                </Grid>
            )}
        </Container>
    );
};

export default Cloud;