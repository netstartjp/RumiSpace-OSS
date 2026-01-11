import React, { useState, useEffect } from 'react';
import { 
    Dialog, DialogTitle, DialogContent, DialogActions, 
    Button, List, ListItem, ListItemButton, ListItemIcon, 
    ListItemText, TextField, Box, Typography, Divider, CircularProgress 
} from '@mui/material';
import { AutoAwesome as ConstellationIcon, Add as AddIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import axios from 'axios';

const ConstellationDialog = ({ open, onClose, postId, user }) => {
    const { t } = useTranslation();
    const [constellations, setConstellations] = useState([]);
    const [loading, setLoading] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        if (open && user) {
            fetchConstellations();
        }
    }, [open, user]);

    const fetchConstellations = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`/api/constellations/user/${user.username}`);
            setConstellations(res.data);
        } catch (err) {
            console.error("Error fetching constellations:", err);
        } finally {
            setLoading(false);
        }
    };

    const handleAddToExisting = async (constellationId) => {
        const token = localStorage.getItem('token');
        try {
            await axios.post(`/api/constellations/${constellationId}/items`, 
                { post_id: postId }, 
                { headers: { Authorization: `Bearer ${token}` } }
            );
            onClose();
        } catch (err) {
            console.error("Error adding to constellation:", err);
        }
    };

    const handleCreateAndAdd = async () => {
        if (!newTitle.trim()) return;
        setCreating(true);
        const token = localStorage.getItem('token');
        try {
            const res = await axios.post('/api/constellations', 
                { title: newTitle }, 
                { headers: { Authorization: `Bearer ${token}` } }
            );
            const newId = res.data.id;
            await axios.post(`/api/constellations/${newId}/items`, 
                { post_id: postId }, 
                { headers: { Authorization: `Bearer ${token}` } }
            );
            onClose();
        } catch (err) {
            console.error("Error creating constellation:", err);
        } finally {
            setCreating(false);
        }
    };

    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ConstellationIcon color="primary" /> {t('Add to Constellation')}
            </DialogTitle>
            <DialogContent dividers>
                {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                        <CircularProgress />
                    </Box>
                ) : (
                    <List sx={{ pt: 0 }}>
                        {constellations.map((c) => (
                            <ListItem key={c.id} disablePadding>
                                <ListItemButton onClick={() => handleAddToExisting(c.id)}>
                                    <ListItemIcon>
                                        <ConstellationIcon fontSize="small" />
                                    </ListItemIcon>
                                    <ListItemText primary={c.title} secondary={`${c.item_count || 0} stars`} />
                                </ListItemButton>
                            </ListItem>
                        ))}
                        {constellations.length === 0 && (
                            <Typography variant="body2" sx={{ px: 2, py: 2, opacity: 0.5 }}>
                                {t('No constellations found.')}
                            </Typography>
                        )}
                    </List>
                )}
                
                <Box sx={{ mt: 2, p: 2, bgcolor: 'action.hover', borderRadius: 2 }}>
                    <Typography variant="subtitle2" gutterBottom>{t('Create and Add')}</Typography>
                    <TextField 
                        size="small" 
                        fullWidth 
                        placeholder={t('New Constellation Name')} 
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        sx={{ mb: 1 }}
                    />
                    <Button 
                        fullWidth 
                        variant="contained" 
                        startIcon={<AddIcon />} 
                        onClick={handleCreateAndAdd}
                        disabled={creating || !newTitle.trim()}
                    >
                        {creating ? <CircularProgress size={20} /> : t('Create and Add')}
                    </Button>
                </Box>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>{t('Cancel')}</Button>
            </DialogActions>
        </Dialog>
    );
};

export default ConstellationDialog;
