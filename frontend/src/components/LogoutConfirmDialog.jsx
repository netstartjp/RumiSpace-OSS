import React from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Typography,
    Box
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import LogoutIcon from '@mui/icons-material/ExitToApp';

const LogoutConfirmDialog = ({ open, onClose, onConfirm }) => {
    const { t } = useTranslation();

    return (
        <Dialog 
            open={open} 
            onClose={onClose}
            PaperProps={{
                sx: {
                    borderRadius: '24px',
                    background: 'rgba(30, 41, 59, 0.95)',
                    backdropFilter: 'blur(20px)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    maxWidth: '400px',
                    width: '100%',
                    textAlign: 'center'
                }
            }}
        >
            <DialogTitle sx={{ pt: 4 }}>
                <Box sx={{ 
                    width: 64, 
                    height: 64, 
                    borderRadius: '50%', 
                    bgcolor: 'rgba(239, 68, 68, 0.1)', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    mx: 'auto',
                    mb: 2
                }}>
                    <LogoutIcon sx={{ color: 'error.main', fontSize: 32 }} />
                </Box>
                <Typography variant="h5" sx={{ fontWeight: 800 }}>
                    {t('Logout')}
                </Typography>
            </DialogTitle>
            <DialogContent sx={{ pb: 3 }}>
                <Typography variant="body1" sx={{ opacity: 0.7 }}>
                    {t('Are you sure you want to logout?')}
                </Typography>
            </DialogContent>
            <DialogActions sx={{ p: 3, gap: 2 }}>
                <Button 
                    fullWidth 
                    onClick={onClose} 
                    sx={{ 
                        borderRadius: '12px', 
                        color: 'text.secondary',
                        py: 1.5,
                        fontWeight: 700
                    }}
                >
                    {t('Cancel')}
                </Button>
                <Button 
                    fullWidth 
                    variant="contained" 
                    color="error" 
                    onClick={onConfirm}
                    sx={{ 
                        borderRadius: '12px',
                        py: 1.5,
                        fontWeight: 800,
                        boxShadow: '0 8px 20px rgba(239, 68, 68, 0.3)'
                    }}
                >
                    {t('Logout')}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default LogoutConfirmDialog;
