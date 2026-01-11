import React, { useState, useEffect } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions,
    Button, Tabs, Tab, Box, Typography, Accordion,
    AccordionSummary, AccordionDetails, Chip, CircularProgress,
    IconButton
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CloseIcon from '@mui/icons-material/Close';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import MfmRenderer from './MfmRenderer';


const NewsDialog = ({ open, onClose }) => {
    const { t } = useTranslation();
    const [tabValue, setTabValue] = useState(0);
    const [news, setNews] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            fetchNews();
        }
    }, [open]);

    const fetchNews = async () => {
        setLoading(true);
        try {
            const res = await axios.get('/api/news');
            setNews(res.data);
        } catch (err) {
            console.error("Failed to fetch news", err);
        } finally {
            setLoading(false);
        }
    };

    const handleTabChange = (event, newValue) => {
        setTabValue(newValue);
    };

    const activeNews = news.filter(n => n.status === 'active');
    const archivedNews = news.filter(n => n.status === 'archived');
    const currentList = tabValue === 0 ? activeNews : archivedNews;

    return (
        <Dialog
            open={open}
            onClose={onClose}
            fullWidth
            maxWidth="md"
            PaperProps={{
                sx: {
                    bgcolor: 'background.paper',
                    backgroundImage: 'none',
                    borderRadius: '16px',
                    border: '1px solid rgba(255, 255, 255, 0.1)'
                }
            }}
        >
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                {t('News & Updates')}
                <IconButton onClick={onClose} size="small">
                    <CloseIcon />
                </IconButton>
            </DialogTitle>
            <DialogContent dividers sx={{ minHeight: '400px', p: 0 }}>
                <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2, bgcolor: 'rgba(0,0,0,0.1)' }}>
                    <Tabs value={tabValue} onChange={handleTabChange} aria-label="news tabs">
                        <Tab label={t('Active')} />
                        <Tab label={t('Archived')} />
                    </Tabs>
                </Box>

                <Box sx={{ p: 2 }}>
                    {loading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                            <CircularProgress />
                        </Box>
                    ) : currentList.length === 0 ? (
                        <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center', mt: 4 }}>
                            {t('No news found.')}
                        </Typography>
                    ) : (
                        currentList.map((item) => (
                            <Accordion
                                key={item.id}
                                sx={{
                                    bgcolor: 'rgba(255, 255, 255, 0.03)',
                                    mb: 1,
                                    '&:before': { display: 'none' },
                                    boxShadow: 'none',
                                    border: '1px solid rgba(255,255,255,0.05)',
                                    borderRadius: '8px !important'
                                }}
                            >
                                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                                    <Box sx={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                                            {item.importance === 'high' && (
                                                <Chip label={t('Important')} color="error" size="small" sx={{ height: 20, fontSize: '0.65rem' }} />
                                            )}
                                            <Typography variant="caption" color="text.secondary">
                                                {format(new Date(item.createdAt), 'yyyy-MM-dd')}
                                            </Typography>
                                        </Box>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                                            {item.title}
                                        </Typography>
                                    </Box>
                                </AccordionSummary>
                                <AccordionDetails sx={{ borderTop: '1px solid rgba(255,255,255,0.05)', bgcolor: 'rgba(0,0,0,0.1)' }}>
                                    <MfmRenderer text={item.content} />
                                </AccordionDetails>
                            </Accordion>
                        ))
                    )}
                </Box>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>{t('Close')}</Button>
            </DialogActions>
        </Dialog>
    );
};

export default NewsDialog;
