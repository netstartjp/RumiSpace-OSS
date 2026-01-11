import React, { useState, useEffect } from 'react';
import { 
    Container, Typography, Box, Grid, Card, CardContent, 
    CardActionArea, CircularProgress, Button, Stack, Paper,
    Dialog, DialogTitle, DialogContent, DialogActions, TextField, useTheme
} from '@mui/material';
import { AutoAwesome as ConstellationIcon, Add as AddIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { jwtDecode } from "jwt-decode";

const Constellations = () => {
    const { t } = useTranslation();
    const { username } = useParams();
    const theme = useTheme();
    const [constellations, setConstellations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [openCreate, setOpenCreate] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [newDesc, setNewDesc] = useState('');
    const [creating, setCreating] = useState(false);

    // Check ownership
    const token = localStorage.getItem('token');
    let isOwner = false;
    if (token) {
        try {
            const decoded = jwtDecode(token);
            if (decoded.username === username) isOwner = true;
        } catch (e) {}
    }

    const fetchConstellations = async () => {
        try {
            const res = await axios.get(`/api/constellations/user/${username}`);
            setConstellations(res.data);
        } catch (err) {
            console.error("Error fetching constellations:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchConstellations();
    }, [username]);

    const handleCreate = async () => {
        if (!newTitle.trim()) return;
        setCreating(true);
        try {
            await axios.post('/api/constellations', 
                { title: newTitle, description: newDesc }, 
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setOpenCreate(false);
            setNewTitle('');
            setNewDesc('');
            fetchConstellations();
        } catch (err) {
            console.error("Error creating constellation:", err);
        } finally {
            setCreating(false);
        }
    };

    if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>;

    return (
        <Container maxWidth="lg" sx={{ py: 4 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 4 }}>
                <Typography variant="h4" sx={{ fontWeight: 900, display: 'flex', alignItems: 'center', gap: 2 }}>
                    <ConstellationIcon color="primary" fontSize="large" /> {t('Constellations')}
                </Typography>
                {isOwner && (
                    <Button 
                        variant="contained" 
                        startIcon={<AddIcon />} 
                        onClick={() => setOpenCreate(true)}
                        sx={{ borderRadius: '20px' }}
                    >
                        {t('Create Constellation')}
                    </Button>
                )}
            </Stack>

            {constellations.length === 0 ? (
                <Paper sx={{ p: 10, textAlign: 'center', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)', borderRadius: 8, border: '1px dashed', borderColor: 'divider' }}>
                    <Typography sx={{ opacity: 0.5 }}>{t('No constellations found.')}</Typography>
                </Paper>
            ) : (
                <Grid container spacing={3}>
                    {constellations.map((c) => (
                        <Grid item xs={12} sm={6} md={4} key={c.id}>
                            <Card sx={{ 
                                borderRadius: 4, 
                                background: theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.4)' : '#ffffff', 
                                backdropFilter: theme.palette.mode === 'dark' ? 'blur(10px)' : 'none',
                                border: '1px solid',
                                borderColor: 'divider',
                                transition: 'all 0.3s',
                                '&:hover': { transform: 'translateY(-5px)', borderColor: 'primary.main', boxShadow: '0 8px 24px rgba(99, 102, 241, 0.12)' }
                            }}>
                                <CardActionArea component={Link} to={`/constellations/${c.id}`}>
                                    <CardContent sx={{ p: 3 }}>
                                        <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>{c.title}</Typography>
                                        <Typography variant="body2" sx={{ opacity: 0.6, mb: 2, height: '3em', overflow: 'hidden' }}>
                                            {c.description || t('No description.')}
                                        </Typography>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <ConstellationIcon fontSize="small" color="primary" />
                                            <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                                {c.item_count} Stars
                                            </Typography>
                                        </Box>
                                    </CardContent>
                                </CardActionArea>
                            </Card>
                        </Grid>
                    ))}
                </Grid>
            )}

            {/* Create Dialog */}
            <Dialog open={openCreate} onClose={() => setOpenCreate(false)} fullWidth maxWidth="sm">
                <DialogTitle>{t('Create Constellation')}</DialogTitle>
                <DialogContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                        <TextField 
                            label={t('Constellation Title')} 
                            fullWidth 
                            value={newTitle} 
                            onChange={(e) => setNewTitle(e.target.value)} 
                            autoFocus
                        />
                        <TextField 
                            label={t('Constellation Description')} 
                            fullWidth 
                            multiline 
                            rows={3} 
                            value={newDesc} 
                            onChange={(e) => setNewDesc(e.target.value)} 
                        />
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenCreate(false)}>{t('Cancel')}</Button>
                    <Button onClick={handleCreate} variant="contained" disabled={creating || !newTitle.trim()}>
                        {creating ? <CircularProgress size={24} /> : t('Create')}
                    </Button>
                </DialogActions>
            </Dialog>
        </Container>
    );
};

export default Constellations;