import React from 'react';
import { Box, Typography, IconButton, Paper, Slider } from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import CloseIcon from '@mui/icons-material/Close';
import RepeatIcon from '@mui/icons-material/Repeat';
import RepeatOneIcon from '@mui/icons-material/RepeatOne';
import { usePlayer } from '../contexts/PlayerContext';
import { useLocation } from 'react-router-dom';

const GlobalPlayer = () => {
    const { currentTrack, isPlaying, isPlayerVisible, isLooping, togglePlay, toggleLoop, closePlayer, audioRef } = usePlayer();
    const location = useLocation();

    if (!isPlayerVisible || !currentTrack) return null;

    // Hide global player on Mix page to avoid UI clutter/duplication if Mix handles its own view
    // However, user requested "continuous playback across pages".
    // If we are on Mix page, we might want to let Mix control the experience.
    // BUT, if the user starts a song in Mix and then navigates away, it should persist.
    // If the user starts a song elsewhere and navigates TO Mix, Mix usually auto-plays its own stuff.
    // So usually Mix will override the global player. 
    // For now, let's keep it visible everywhere EXCEPT perhaps if Mix is active and taking over.
    // But let's start simple: Visible everywhere.

    return (
        <Paper
            elevation={6}
            sx={{
                position: 'fixed',
                bottom: 20,
                right: 20,
                width: 300,
                p: 2,
                borderRadius: '16px',
                bgcolor: 'rgba(30, 41, 59, 0.95)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                display: 'flex',
                flexDirection: 'column',
                zIndex: 9999, // Ensure it's on top
                transition: 'all 0.3s ease'
            }}
        >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <Box sx={{ overflow: 'hidden', mr: 1 }}>
                    <Typography variant="subtitle2" noWrap sx={{ fontWeight: 'bold' }}>
                        {currentTrack.title || 'Untitled Track'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                        {currentTrack.user?.username || 'Unknown Artist'}
                    </Typography>
                </Box>
                <IconButton size="small" onClick={closePlayer} sx={{ mt: -0.5, mr: -0.5 }}>
                    <CloseIcon fontSize="small" />
                </IconButton>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                 {/* 
                   We could add a progress bar here if we listen to timeupdate on audioRef.
                   For MVP, simple play/pause is enough.
                 */}
                <IconButton 
                    onClick={togglePlay} 
                    sx={{ 
                        bgcolor: 'primary.main', 
                        color: 'white',
                        '&:hover': { bgcolor: 'primary.dark' },
                        width: 40,
                        height: 40
                    }}
                >
                    {isPlaying ? <PauseIcon /> : <PlayArrowIcon />}
                </IconButton>
                
                {/* Visualizer placeholder or simplified wave */}
                <Box sx={{ flexGrow: 1, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {isPlaying && (
                        <Box sx={{ display: 'flex', gap: '3px', alignItems: 'flex-end', height: '100%' }}>
                            {[...Array(5)].map((_, i) => (
                                <Box 
                                    key={i} 
                                    sx={{ 
                                        width: 4, 
                                        bgcolor: 'secondary.main', 
                                        animation: 'bounce 1s infinite ease-in-out',
                                        animationDelay: `${i * 0.1}s`,
                                        height: '40%',
                                        '@keyframes bounce': {
                                            '0%, 100%': { height: '20%' },
                                            '50%': { height: '100%' }
                                        }
                                    }} 
                                />
                            ))}
                        </Box>
                    )}
                </Box>

                {/* Loop button */}
                <IconButton 
                    onClick={toggleLoop} 
                    sx={{ 
                        color: isLooping ? 'secondary.main' : 'text.secondary',
                        '&:hover': { color: 'secondary.main' }
                    }}
                    title={isLooping ? 'Loop enabled' : 'Loop disabled'}
                >
                    {isLooping ? <RepeatOneIcon /> : <RepeatIcon />}
                </IconButton>
            </Box>
        </Paper>
    );
};

export default GlobalPlayer;
