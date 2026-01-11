import React from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Typography,
    Box,
    Link,
    Divider
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import SecurityIcon from '@mui/icons-material/Security';
import LaunchIcon from '@mui/icons-material/Launch';

const LinkConfirmDialog = ({ open, url, onClose, onConfirm }) => {
    const { t } = useTranslation();

    if (!url) return null;

    let hostname = '';
    try {
        hostname = new URL(url).hostname;
    } catch (e) {
        hostname = url;
    }

    return (
        <Dialog 
            open={open} 
            onClose={onClose}
            PaperProps={{
                sx: {
                    borderRadius: '20px',
                    background: (theme) => theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.95)' : '#ffffff',
                    backdropFilter: 'blur(20px)',
                    border: '1px solid',
                    borderColor: 'divider',
                    maxWidth: '500px',
                    width: '100%'
                }
            }}
        >
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontWeight: 800 }}>
                <SecurityIcon color="warning" />
                {t('External Link Warning')}
            </DialogTitle>
            <DialogContent>
                <Typography variant="body1" sx={{ mb: 2, opacity: 0.9 }}>
                    {t('You are about to leave Space. Are you sure you want to visit this site?')}
                </Typography>
                
                <Box sx={{ 
                    p: 2, 
                    bgcolor: 'rgba(0,0,0,0.2)', 
                    borderRadius: '12px', 
                    border: '1px solid rgba(255,255,255,0.05)',
                    mb: 1,
                    wordBreak: 'break-all'
                }}>
                    <Typography variant="caption" color="primary" sx={{ display: 'block', mb: 0.5, fontWeight: 700, letterSpacing: '0.05em' }}>
                        {t('DESTINATION HOSTNAME')}
                    </Typography>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'warning.light' }}>
                        {hostname}
                    </Typography>
                    <Divider sx={{ my: 1.5, opacity: 0.1 }} />
                    <Typography variant="caption" sx={{ display: 'block', mb: 0.5, opacity: 0.5 }}>
                        {t('FULL URL')}
                    </Typography>
                    <Link href={url} target="_blank" rel="noopener noreferrer" sx={{ color: 'inherit', fontSize: '0.85rem', opacity: 0.7 }}>
                        {url}
                    </Link>
                </Box>
                <Typography variant="caption" sx={{ opacity: 0.5, display: 'block', mt: 1 }}>
                    {t('Please verify that the URL is correct to prevent phishing and malicious sites.')}
                </Typography>
            </DialogContent>
            <DialogActions sx={{ p: 3, pt: 1 }}>
                <Button onClick={onClose} sx={{ borderRadius: '10px', color: 'text.secondary' }}>
                    {t('Cancel')}
                </Button>
                <Button 
                    variant="contained" 
                    color="primary" 
                    onClick={onConfirm}
                    endIcon={<LaunchIcon />}
                    sx={{ borderRadius: '10px', px: 3 }}
                >
                    {t('Proceed to Site')}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default LinkConfirmDialog;
