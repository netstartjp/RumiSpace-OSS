import React from 'react';
import { Card, Box, Avatar, Typography, Stack, Fade, Chip } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { keyframes } from '@mui/system';

const pulse = keyframes`
  0% { opacity: 0.6; transform: scale(0.98); }
  50% { opacity: 1; transform: scale(1); }
  100% { opacity: 0.6; transform: scale(0.98); }
`;

const LiveTypingCard = ({ typers }) => {
    const { t } = useTranslation();
    const activeTypers = Object.values(typers || {});

    if (activeTypers.length === 0) return null;

    return (
        <Fade in={activeTypers.length > 0}>
            <Card
                sx={{
                    mb: 2,
                    p: 2,
                    background: 'linear-gradient(45deg, rgba(255, 105, 180, 0.1), rgba(135, 206, 250, 0.1))',
                    border: '1px solid rgba(255, 105, 180, 0.3)',
                    borderRadius: 3
                }}
            >
                <Stack spacing={2}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="caption" sx={{ fontWeight: 'bold', color: 'error.main', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <Box sx={{ width: 8, height: 8, bgcolor: 'error.main', borderRadius: '50%', animation: `${pulse} 1.5s infinite` }} />
                            LIVE TYPING
                        </Typography>
                        <Typography variant="caption" sx={{ opacity: 0.6 }}>
                            {t('Real-time feeds from active users')}
                        </Typography>
                    </Box>

                    <Stack spacing={2}>
                        {activeTypers.map((typer) => (
                            <Box key={typer.user.id} sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                                <Avatar
                                    src={typer.user.icon_path ? `/api${typer.user.icon_path}` : undefined}
                                    sx={{ width: 40, height: 40, border: '2px solid rgba(255,105,180,0.5)' }}
                                >
                                    {typer.user.username?.charAt(0).toUpperCase()}
                                </Avatar>
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography variant="caption" sx={{ fontWeight: 'bold', display: 'block', mb: 0.5 }}>
                                        {typer.user.display_name || typer.user.username}
                                    </Typography>
                                    <Box
                                        sx={{
                                            p: 1.5,
                                            bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.7)',
                                            borderRadius: '4px 16px 16px 16px',
                                            position: 'relative'
                                        }}
                                    >
                                        <Typography variant="body2" sx={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                            {typer.text}
                                            <span style={{ display: 'inline-block', width: '2px', height: '1em', backgroundColor: 'currentColor', marginLeft: '2px', animation: `${pulse} 0.8s infinite` }} />
                                        </Typography>
                                    </Box>
                                </Box>
                            </Box>
                        ))}
                    </Stack>
                </Stack>
            </Card>
        </Fade>
    );
};

export default LiveTypingCard;
