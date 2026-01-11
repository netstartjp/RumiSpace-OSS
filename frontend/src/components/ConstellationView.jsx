import React, { useState, useEffect, useRef } from 'react';
import { 
    Container, Typography, Box, Avatar, CircularProgress, 
    Paper, Stack, IconButton, Button, Tooltip 
} from '@mui/material';
import { 
    AutoAwesome as ConstellationIcon, 
    ArrowBack as BackIcon,
    Delete as DeleteIcon
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import PostCard from './PostCard';

const ConstellationView = () => {
    const { t } = useTranslation();
    const { id } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const containerRef = useRef(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const res = await axios.get(`/api/constellations/${id}`);
                setData(res.data);
            } catch (err) {
                console.error("Error fetching constellation:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [id]);

    if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>;
    if (!data) return <Container sx={{ py: 10 }}><Typography color="error">{t('Constellation not found')}</Typography></Container>;

    const handleDeleteConstellation = async () => {
        if (!window.confirm(t('Are you sure you want to delete this constellation?'))) return;
        const token = localStorage.getItem('token');
        try {
            await axios.delete(`/api/constellations/${id}`, { headers: { Authorization: `Bearer ${token}` } });
            navigate(`/users/${data.user.username}/constellations`);
        } catch (err) {}
    };

    const stars = data.items || [];

    return (
        <Box sx={{ 
            minHeight: '100vh', 
            bgcolor: '#0f172a', // Darker space background
            backgroundImage: 'radial-gradient(circle at 50% 50%, #1e293b 0%, #0f172a 100%)',
            color: 'white',
            pb: 10
        }}>
            <Container maxWidth="md" sx={{ pt: 4 }}>
                <Button 
                    startIcon={<BackIcon />} 
                    component={Link} 
                    to={`/users/${data.user.username}/constellations`}
                    sx={{ color: 'white', opacity: 0.6, mb: 4 }}
                >
                    {t('Back')}
                </Button>

                <Box sx={{ textAlign: 'center', mb: 8 }}>
                    <ConstellationIcon sx={{ fontSize: 60, color: 'primary.main', mb: 2, filter: 'drop-shadow(0 0 15px #818cf8)' }} />
                    <Typography variant="h3" sx={{ fontWeight: 900, mb: 2 }}>{data.title}</Typography>
                    {data.description && <Typography variant="h6" sx={{ opacity: 0.7, maxWidth: '600px', mx: 'auto' }}>{data.description}</Typography>}
                    
                    <Box sx={{ mt: 4, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2 }}>
                        <Avatar src={data.user.icon_path ? `/api${data.user.icon_path}` : undefined} sx={{ width: 32, height: 32 }}>
                            {data.user.username.charAt(0).toUpperCase()}
                        </Avatar>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{data.user.display_name || data.user.username}</Typography>
                        
                        {/* Owner Actions */}
                        {localStorage.getItem('token') && (
                            <IconButton onClick={handleDeleteConstellation} color="error" size="small">
                                <DeleteIcon fontSize="small" />
                            </IconButton>
                        )}
                    </Box>
                </Box>

                {/* Star Chart Rendering */}
                <Box ref={containerRef} sx={{ position: 'relative', py: 10 }}>
                    {stars.length === 0 ? (
                        <Typography align="center" sx={{ opacity: 0.3 }}>{t('No stars in this constellation yet.')}</Typography>
                    ) : (
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                            {stars.map((item, index) => {
                                const isEven = index % 2 === 0;
                                return (
                                    <Box 
                                        key={item.id} 
                                        sx={{ 
                                            display: 'flex', 
                                            justifyContent: isEven ? 'flex-start' : 'flex-end',
                                            position: 'relative',
                                            zIndex: 2
                                        }}
                                    >
                                        <Box sx={{ maxWidth: { xs: '100%', sm: '70%' }, position: 'relative' }}>
                                            {/* Connection Line (SVG) to next star */}
                                            {index < stars.length - 1 && (
                                                <Box sx={{ 
                                                    position: 'absolute', 
                                                    top: '100%', 
                                                    left: isEven ? '50%' : 'auto',
                                                    right: isEven ? 'auto' : '50%',
                                                    width: '200px',
                                                    height: '160px',
                                                    zIndex: -1,
                                                    pointerEvents: 'none'
                                                }}>
                                                    <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                                                        <path 
                                                            d={isEven ? "M 50 0 Q 80 50, 50 100" : "M 50 0 Q 20 50, 50 100"} 
                                                            fill="none" 
                                                            stroke="rgba(129, 140, 248, 0.3)" 
                                                            strokeWidth="2" 
                                                            strokeDasharray="5,5"
                                                        />
                                                    </svg>
                                                </Box>
                                            )}
                                            
                                            {/* Star Glow Effect */}
                                            <Box sx={{ 
                                                position: 'absolute', 
                                                top: -20, left: -20, right: -20, bottom: -20, 
                                                background: 'radial-gradient(circle, rgba(129, 140, 248, 0.15) 0%, transparent 70%)',
                                                zIndex: -1,
                                                borderRadius: '50%'
                                            }} />

                                            <PostCard post={item.post} />
                                        </Box>
                                    </Box>
                                );
                            })}
                        </Box>
                    )}
                </Box>
            </Container>
        </Box>
    );
};

export default ConstellationView;
