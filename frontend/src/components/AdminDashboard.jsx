import React, { useState, useEffect } from 'react';
import {
    Container, Typography, Box, Paper, Grid, Card, CardContent,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Button, Chip, IconButton, TextField, Dialog, DialogTitle,
    DialogContent, DialogActions, Select, MenuItem, InputLabel, FormControl, FormControlLabel,
    Tabs, Tab, Snackbar, Alert, Checkbox, ListItemText, OutlinedInput,
    CardMedia, Divider, Switch, Stack
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import ArchiveIcon from '@mui/icons-material/Archive';
import UnarchiveIcon from '@mui/icons-material/Unarchive';
import AddIcon from '@mui/icons-material/Add';
import SecurityIcon from '@mui/icons-material/Security';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';

const AdminDashboard = () => {
    const { t } = useTranslation();
    const [tabValue, setTabValue] = useState(0);
    const [stats, setStats] = useState({});
    const [users, setUsers] = useState([]);
    const [posts, setPosts] = useState([]);
    const [roles, setRoles] = useState([]);
    const [newsList, setNewsList] = useState([]);
    const [reportList, setReportList] = useState([]);
    const [tvPrograms, setTvPrograms] = useState([]);
    const [tvAssets, setTvAssets] = useState([]);
    const [ads, setAds] = useState([]);
    const [aiLabData, setAILabData] = useState([]);
    const [contentReports, setContentReports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [tvAssetFile, setTvAssetFile] = useState(null);
    const [tvAssetUploading, setTvAssetUploading] = useState(false);
    const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
    const [maintenanceUpdating, setMaintenanceUpdating] = useState(false);

    // Dialog States
    const [roleDialogOpen, setRoleDialogOpen] = useState(false);
    const [newsDialogOpen, setNewsDialogOpen] = useState(false);
    const [reportDialogOpen, setReportDialogOpen] = useState(false);
    const [tvProgramDialogOpen, setTvProgramDialogOpen] = useState(false);
    const [tvAssetDialogOpen, setTvAssetDialogOpen] = useState(false);
    const [timeoutDialogOpen, setTimeoutDialogOpen] = useState(false);
    const [assignRoleDialogOpen, setAssignRoleDialogOpen] = useState(false);
    const [aiLabDialogOpen, setAILabDialogOpen] = useState(false);

    // Form States
    const [currentRole, setCurrentRole] = useState({ name: '', color: '#818cf8' });
    const [currentNews, setCurrentNews] = useState({ title: '', content: '', importance: 'normal', status: 'active' });
    const [currentReport, setCurrentReport] = useState({ title: '', content: '', importance: 'normal', status: 'active' });
    const [currentTVProgram, setCurrentTVProgram] = useState({
        title: '',
        description: '',
        thumbnail_path: '',
        category: '',
        schedule_start: '',
        schedule_end: '',
        visibility: 'public',
        status: 'active'
    });
    const [currentTVAsset, setCurrentTVAsset] = useState({
        program_id: '',
        asset_type: 'video',
        storage_path_or_url: '',
        duration: '',
        bitrate: '',
        sort_order: 0
    });
    const [currentAIEntry, setCurrentAIEntry] = useState({ keywords: '', content: '' });
    const [editingAIIndex, setEditingAIIndex] = useState(null);
    const [selectedUser, setSelectedUser] = useState(null);
    const [selectedRoleIds, setSelectedRoleIds] = useState([]);
    const [timeoutDuration, setTimeoutDuration] = useState(0);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };

            // Use settlement to prevent one failure from breaking everything
            const results = await Promise.allSettled([
                axios.get('/api/admin/stats', { headers }),
                axios.get('/api/admin/users', { headers }),
                axios.get('/api/admin/posts', { headers }),
                axios.get('/api/admin/roles', { headers }),
                axios.get('/api/news'),
                axios.get('/api/reports/admin', { headers }),
                axios.get('/api/tv/programs/admin', { headers }),
                axios.get('/api/tv/assets/admin', { headers }),
                axios.get('/api/admin/ads', { headers }),
                axios.get('/api/admin/ai-lab', { headers }),
                axios.get('/api/maintenance'),
                axios.get('/api/admin/content-reports', { headers })
            ]);

            if (results[0].status === 'fulfilled') setStats(results[0].value.data);
            if (results[1].status === 'fulfilled') setUsers(results[1].value.data);
            if (results[2].status === 'fulfilled') setPosts(results[2].value.data);
            if (results[3].status === 'fulfilled') setRoles(results[3].value.data);
            if (results[4].status === 'fulfilled') setNewsList(results[4].value.data);
            if (results[5].status === 'fulfilled') setReportList(results[5].value.data);
            if (results[6].status === 'fulfilled') setTvPrograms(results[6].value.data);
            if (results[7].status === 'fulfilled') setTvAssets(results[7].value.data);
            if (results[8].status === 'fulfilled') setAds(results[8].value.data);
            if (results[9].status === 'fulfilled') setAILabData(results[9].value.data);
            if (results[10].status === 'fulfilled') setMaintenanceEnabled(!!results[10].value.data?.enabled);
            if (results[11].status === 'fulfilled') setContentReports(results[11].value.data);

            const failures = results.filter(r => r.status === 'rejected');
            if (failures.length > 0) {
                console.warn("Partial admin data load failure", failures);
            }
        } catch (err) {
            console.error("Failed to fetch admin data", err);
            showSnackbar(t('Failed to load data'), 'error');
        } finally {
            setLoading(false);
        }
    };

    const showSnackbar = (message, severity = 'success') => {
        setSnackbar({ open: true, message, severity });
    };

    const handleUpdateContentReportStatus = async (reportId, status) => {
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            const res = await axios.put(`/api/admin/content-reports/${reportId}`, { status }, { headers });
            setContentReports(prev => prev.map(r => (r.id === reportId ? res.data : r)));
            showSnackbar(t('Report status updated'));
        } catch (err) {
            showSnackbar(t('Failed to update report status'), 'error');
        }
    };

    const handleToggleMaintenance = async () => {
        const nextValue = !maintenanceEnabled;
        setMaintenanceUpdating(true);
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            await axios.put('/api/admin/maintenance', { enabled: nextValue }, { headers });
            setMaintenanceEnabled(nextValue);
            showSnackbar(nextValue ? t('Maintenance mode is enabled') : t('Maintenance mode is disabled'));
        } catch (err) {
            showSnackbar(t('Failed to update maintenance mode'), 'error');
        } finally {
            setMaintenanceUpdating(false);
        }
    };

    const handleTabChange = (event, newValue) => {
        setTabValue(newValue);
    };

    // --- News Management ---
    const handleOpenNewsDialog = (newsItem = null) => {
        if (newsItem) {
            setCurrentNews(newsItem);
        } else {
            setCurrentNews({ title: '', content: '', importance: 'normal', status: 'active' });
        }
        setNewsDialogOpen(true);
    };

    const handleSaveNews = async () => {
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };

            if (currentNews.id) {
                await axios.put(`/api/news/${currentNews.id}`, currentNews, { headers });
                showSnackbar(t('News updated successfully'));
            } else {
                await axios.post('/api/news', currentNews, { headers });
                showSnackbar(t('News created successfully'));
            }
            fetchData();
            setNewsDialogOpen(false);
        } catch (err) {
            showSnackbar(t('Failed to save news'), 'error');
        }
    };

    const handleDeleteNews = async (id) => {
        if (!window.confirm(t('Are you sure?'))) return;
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            await axios.delete(`/api/news/${id}`, { headers });
            showSnackbar(t('News deleted successfully'));
            fetchData();
        } catch (err) {
            showSnackbar(t('Failed to delete news'), 'error');
        }
    };

    const handleToggleArchiveNews = async (news) => {
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            const newStatus = news.status === 'active' ? 'archived' : 'active';
            await axios.put(`/api/news/${news.id}`, { status: newStatus }, { headers });
            showSnackbar(t('News status updated'));
            fetchData();
        } catch (err) {
            showSnackbar(t('Failed to update status'), 'error');
        }
    };

    
    // --- Report Management ---
    const handleOpenReportDialog = (reportItem = null) => {
        if (reportItem) {
            setCurrentReport(reportItem);
        } else {
            setCurrentReport({ title: '', content: '', importance: 'normal', status: 'active' });
        }
        setReportDialogOpen(true);
    };

    const handleSaveReport = async () => {
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };

            if (currentReport.id) {
                await axios.put(`/api/reports/${currentReport.id}`, currentReport, { headers });
                showSnackbar(t('Report updated successfully'));
            } else {
                await axios.post('/api/reports', currentReport, { headers });
                showSnackbar(t('Report created successfully'));
            }
            fetchData();
            setReportDialogOpen(false);
        } catch (err) {
            showSnackbar(t('Failed to save report'), 'error');
        }
    };

    const handleDeleteReport = async (id) => {
        if (!window.confirm(t('Are you sure?'))) return;
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            await axios.delete(`/api/reports/${id}`, { headers });
            showSnackbar(t('Report deleted successfully'));
            fetchData();
        } catch (err) {
            showSnackbar(t('Failed to delete report'), 'error');
        }
    };

    const handleToggleArchiveReport = async (report) => {
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            const newStatus = report.status === 'active' ? 'archived' : 'active';
            await axios.put(`/api/reports/${report.id}`, { status: newStatus }, { headers });
            showSnackbar(t('Report status updated'));
            fetchData();
        } catch (err) {
            showSnackbar(t('Failed to update report status'), 'error');
        }
    };

    // --- TV Management ---
    const handleOpenTVProgramDialog = (program = null) => {
        if (program) {
            setCurrentTVProgram({
                ...program,
                schedule_start: program.schedule_start ? new Date(program.schedule_start).toISOString().slice(0, 19) : '',
                schedule_end: program.schedule_end ? new Date(program.schedule_end).toISOString().slice(0, 19) : ''
            });
        } else {
            setCurrentTVProgram({
                title: '',
                description: '',
                thumbnail_path: '',
                category: '',
                schedule_start: '',
                schedule_end: '',
                visibility: 'public',
                status: 'active'
            });
        }
        setTvProgramDialogOpen(true);
    };

    const handleSaveTVProgram = async () => {
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };

            const payload = {
                ...currentTVProgram,
                schedule_start: currentTVProgram.schedule_start || null,
                schedule_end: currentTVProgram.schedule_end || null
            };

            if (currentTVProgram.id) {
                await axios.put(`/api/tv/programs/${currentTVProgram.id}`, payload, { headers });
                showSnackbar(t('TV program updated successfully'));
            } else {
                await axios.post('/api/tv/programs', payload, { headers });
                showSnackbar(t('TV program created successfully'));
            }
            fetchData();
            setTvProgramDialogOpen(false);
        } catch (err) {
            showSnackbar(t('Failed to save TV program'), 'error');
        }
    };

    const handleDeleteTVProgram = async (id) => {
        if (!window.confirm(t('Are you sure?'))) return;
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            await axios.delete(`/api/tv/programs/${id}`, { headers });
            showSnackbar(t('TV program deleted successfully'));
            fetchData();
        } catch (err) {
            showSnackbar(t('Failed to delete TV program'), 'error');
        }
    };

    const handleToggleTVProgramStatus = async (program) => {
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            const newStatus = program.status === 'active' ? 'archived' : 'active';
            await axios.put(`/api/tv/programs/${program.id}`, { status: newStatus }, { headers });
            showSnackbar(t('TV program status updated'));
            fetchData();
        } catch (err) {
            showSnackbar(t('Failed to update TV program status'), 'error');
        }
    };

    const handleOpenTVAssetDialog = (asset = null) => {
        if (asset) {
            setCurrentTVAsset({ ...asset });
        } else {
            setCurrentTVAsset({
                program_id: '',
                asset_type: 'video',
                storage_path_or_url: '',
                duration: '',
                bitrate: '',
                sort_order: 0
            });
        }
        setTvAssetFile(null);
        setTvAssetDialogOpen(true);
    };

    const handleSaveTVAsset = async () => {
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };

            if (currentTVAsset.id) {
                await axios.put(`/api/tv/assets/${currentTVAsset.id}`, currentTVAsset, { headers });
                showSnackbar(t('TV asset updated successfully'));
            } else {
                await axios.post('/api/tv/assets', currentTVAsset, { headers });
                showSnackbar(t('TV asset created successfully'));
            }
            fetchData();
            setTvAssetDialogOpen(false);
        } catch (err) {
            showSnackbar(t('Failed to save TV asset'), 'error');
        }
    };

    const handleDeleteTVAsset = async (id) => {
        if (!window.confirm(t('Are you sure?'))) return;
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            await axios.delete(`/api/tv/assets/${id}`, { headers });
            showSnackbar(t('TV asset deleted successfully'));
            fetchData();
        } catch (err) {
            showSnackbar(t('Failed to delete TV asset'), 'error');
        }
    };

    const handleUploadTVAsset = async () => {
        if (!tvAssetFile || !currentTVAsset.program_id) {
            showSnackbar(t('Select a program and file'), 'error');
            return;
        }
        try {
            setTvAssetUploading(true);
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            const formData = new FormData();
            formData.append('file', tvAssetFile);
            formData.append('program_id', currentTVAsset.program_id);
            formData.append('asset_type', currentTVAsset.asset_type || 'video');
            formData.append('sort_order', currentTVAsset.sort_order || 0);

            await axios.post('/api/tv/assets/upload', formData, {
                headers: { ...headers, 'Content-Type': 'multipart/form-data' }
            });
            showSnackbar(t('Upload started'));
            fetchData();
            setTvAssetDialogOpen(false);
            setTvAssetFile(null);
        } catch (err) {
            showSnackbar(t('Failed to upload TV asset'), 'error');
        } finally {
            setTvAssetUploading(false);
        }
    };

    const tvProgramMap = tvPrograms.reduce((acc, program) => {
        acc[program.id] = program;
        return acc;
    }, {});

    const handleScheduleNext = async (program) => {
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            const now = Date.now();
            const others = tvPrograms.filter(p => p.id !== program.id);

            const live = others.find(p => {
                if (!p.schedule_start) return false;
                const start = new Date(p.schedule_start).getTime();
                const end = p.schedule_end ? new Date(p.schedule_end).getTime() : null;
                return start <= now && (end === null || end >= now);
            });

            let targetMs = null;
            if (live && live.schedule_end) {
                targetMs = new Date(live.schedule_end).getTime() + 1000;
            } else {
                const candidates = others
                    .map(p => p.schedule_end ? new Date(p.schedule_end).getTime() : p.schedule_start ? new Date(p.schedule_start).getTime() : null)
                    .filter(v => v !== null);
                if (candidates.length) {
                    targetMs = Math.max(...candidates) + 1000;
                }
            }

            if (!targetMs) {
                targetMs = now + 1000;
            }

            const scheduleStart = new Date(targetMs).toISOString();
            await axios.put(`/api/tv/programs/${program.id}`, { schedule_start: scheduleStart }, { headers });
            showSnackbar(t('Schedule updated'));
            fetchData();
        } catch (err) {
            showSnackbar(t('Failed to update schedule'), 'error');
        }
    };

// --- Role Management ---
    const handleCreateRole = async () => {
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            await axios.post('/api/admin/roles', currentRole, { headers }); // Fixed path
            setRoleDialogOpen(false);
            setCurrentRole({ name: '', color: '#818cf8' });
            fetchData();
            showSnackbar(t('Role created successfully'));
        } catch (err) {
            if (err.response && err.response.status === 409) {
                showSnackbar(t('Role name already exists'), 'error');
            } else {
                showSnackbar(t('Failed to create role'), 'error');
            }
        }
    };

    const handleDeleteRole = async (roleId) => {
        if (!window.confirm(t('Are you sure?'))) return;
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            await axios.delete(`/api/admin/roles/${roleId}`, { headers }); // Fixed path
            fetchData();
            showSnackbar(t('Role deleted successfully'));
        } catch (err) {
            showSnackbar(t('Failed to delete role'), 'error');
        }
    };

    // --- User Management ---
    const handleDeleteUser = async (userId) => {
        if (window.confirm(t('Are you sure you want to delete this user?'))) {
            try {
                const token = localStorage.getItem('token');
                const headers = { Authorization: `Bearer ${token}` };
                await axios.delete(`/api/admin/users/${userId}`, { headers }); // Fixed path
                fetchData();
                showSnackbar(t('User deleted successfully'));
            } catch (err) {
                showSnackbar(t('Failed to delete user'), 'error');
            }
        }
    };

    const handleTimeoutUser = async () => {
        if (!selectedUser) return;
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            await axios.put(`/api/admin/users/${selectedUser.id}/timeout`, { // Fixed path and method
                minutes: timeoutDuration
            }, { headers });
            setTimeoutDialogOpen(false);
            fetchData();
            showSnackbar(t('User timeout updated'));
        } catch (err) {
            showSnackbar(t('Failed to update timeout'), 'error');
        }
    };

    const handleOpenAssignRoleDialog = (user) => {
        setSelectedUser(user);
        setSelectedRoleIds(user.roles ? user.roles.map(r => r.id) : []);
        setAssignRoleDialogOpen(true);
    };

    const handleAssignRoles = async () => {
        if (!selectedUser) return;
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            await axios.put(`/api/admin/users/${selectedUser.id}/roles`, {
                roleIds: selectedRoleIds
            }, { headers });
            setAssignRoleDialogOpen(false);
            fetchData();
            showSnackbar(t('User roles updated'));
        } catch (err) {
            showSnackbar(t('Failed to assign roles'), 'error');
        }
    };

    // --- Post Management ---
    const handleToggleBlockPost = async (post) => {
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            await axios.put(`/api/admin/posts/${post.id}/block`, { // Fixed path
                is_blocked: !post.is_blocked
            }, { headers });

            // Update local state
            setPosts(prev => prev.map(p => p.id === post.id ? { ...p, is_blocked: !p.is_blocked } : p));
            showSnackbar(t(post.is_blocked ? 'Unblocked' : 'Blocked'));
        } catch (err) {
            showSnackbar(t('Failed to update status'), 'error');
        }
    };

    const handleDeletePost = async (postId) => {
        if (!window.confirm(t('Are you sure?'))) return;
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            await axios.delete(`/api/admin/posts/${postId}`, { headers });
            fetchData();
            showSnackbar(t('Post deleted successfully'));
        } catch (err) {
            showSnackbar(t('Failed to delete post'), 'error');
        }
    };

    const handleAdAction = async (adId, action) => {
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            await axios.put(`/api/admin/ads/${adId}/${action}`, {}, { headers });
            showSnackbar(t(action === 'approve' ? 'Ad approved' : 'Ad rejected and refunded'));
            fetchData();
        } catch (err) {
            showSnackbar(t('Failed to process ad'), 'error');
        }
    };

    // --- AI Lab Management ---
    const handleOpenAIDialog = (entry = null, index = null) => {
        if (entry) {
            setCurrentAIEntry({
                keywords: entry.keywords.join(', '),
                content: entry.content
            });
            setEditingAIIndex(index);
        } else {
            setCurrentAIEntry({ keywords: '', content: '' });
            setEditingAIIndex(null);
        }
        setAILabDialogOpen(true);
    };

    const handleSaveAIEntry = async () => {
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };

            const payload = {
                keywords: currentAIEntry.keywords.split(',').map(k => k.trim()).filter(k => k),
                content: currentAIEntry.content
            };

            if (editingAIIndex !== null) {
                await axios.put(`/api/admin/ai-lab/${editingAIIndex}`, payload, { headers });
                showSnackbar(t('Entry updated successfully'));
            } else {
                await axios.post('/api/admin/ai-lab', payload, { headers });
                showSnackbar(t('Entry created successfully'));
            }
            fetchData();
            setAILabDialogOpen(false);
        } catch (err) {
            showSnackbar(t('Failed to save entry'), 'error');
        }
    };

    const handleDeleteAIEntry = async (index) => {
        if (!window.confirm(t('Are you sure?'))) return;
        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            await axios.delete(`/api/admin/ai-lab/${index}`, { headers });
            showSnackbar(t('Entry deleted successfully'));
            fetchData();
        } catch (err) {
            showSnackbar(t('Failed to delete entry'), 'error');
        }
    };

    return (
        <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
            <Typography variant="h4" gutterBottom sx={{ fontWeight: 700, mb: 4 }}>
                {t('Admin Dashboard')}
            </Typography>

            {/* Stats Cards */}
            <Grid container spacing={3} sx={{ mb: 4 }}>
                <Grid item xs={12} sm={4}>
                    <Card sx={{ bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.6)' : '#ffffff', backdropFilter: 'blur(10px)', border: '1px solid', borderColor: 'divider' }}>
                        <CardContent>
                            <Typography color="textSecondary" gutterBottom>{t('Total Users')}</Typography>
                            <Typography variant="h3">{stats.userCount || 0}</Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={12} sm={4}>
                    <Card sx={{ bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.6)' : '#ffffff', backdropFilter: 'blur(10px)', border: '1px solid', borderColor: 'divider' }}>
                        <CardContent>
                            <Typography color="textSecondary" gutterBottom>{t('Total Posts')}</Typography>
                            <Typography variant="h3">{stats.postCount || 0}</Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={12} sm={4}>
                    <Card sx={{ bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.6)' : '#ffffff', backdropFilter: 'blur(10px)', border: '1px solid', borderColor: 'divider' }}>
                        <CardContent>
                            <Typography color="textSecondary" gutterBottom>{t('Total Comments')}</Typography>
                            <Typography variant="h3">{stats.commentCount || 0}</Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            <Paper sx={{ p: 3, mb: 4, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} justifyContent="space-between">
                    <Box>
                        <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
                            {t('Maintenance Mode')}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            {t('Only admins can access while enabled.')}
                        </Typography>
                    </Box>
                    <FormControlLabel
                        control={
                            <Switch
                                checked={maintenanceEnabled}
                                onChange={handleToggleMaintenance}
                                disabled={maintenanceUpdating}
                                color="warning"
                            />
                        }
                        label={maintenanceEnabled ? t('Maintenance mode is enabled') : t('Maintenance mode is disabled')}
                    />
                </Stack>
            </Paper>

            <Paper sx={{ width: '100%', mb: 2, bgcolor: 'background.paper' }}>
                <Tabs value={tabValue} onChange={handleTabChange} centered sx={{ borderBottom: 1, borderColor: 'divider' }}>
                    <Tab label={t('Users')} />
                    <Tab label={t('Posts')} />
                    <Tab label={t('Moderation')} />
                    <Tab label={t('Roles')} />
                    <Tab label={t('News')} />
                    <Tab label={t('Reports')} />
                    <Tab label={t('User Reports')} />
                    <Tab label={t('TV')} />
                    <Tab label={t('Ads')} />
                    <Tab label={t('AI Lab')} />
                </Tabs>

                {/* Users Tab */}
                <Box role="tabpanel" hidden={tabValue !== 0} sx={{ p: 3 }}>
                    {tabValue === 0 && (
                        <TableContainer>
                            <Table>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>ID</TableCell>
                                        <TableCell>{t('Username')}</TableCell>
                                        <TableCell>{t('Role')}</TableCell>
                                        <TableCell>{t('Roles')}</TableCell>
                                        <TableCell>{t('Joined At')}</TableCell>
                                        <TableCell align="right">{t('Actions')}</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {users.map((user) => (
                                        <TableRow key={user.id}>
                                            <TableCell>{user.id}</TableCell>
                                            <TableCell>
                                                {user.username}
                                                {user.timeout_until && new Date(user.timeout_until) > new Date() && (
                                                    <Chip label={t('In Timeout')} color="warning" size="small" sx={{ ml: 1 }} />
                                                )}
                                            </TableCell>
                                            <TableCell>{user.role}</TableCell>
                                            <TableCell>
                                                {user.roles && user.roles.map(r => (
                                                    <Chip key={r.id} label={r.name} size="small" sx={{ bgcolor: r.color + '44', color: r.color, mr: 0.5 }} />
                                                ))}
                                            </TableCell>
                                            <TableCell>{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '-'}</TableCell>
                                            <TableCell align="right">
                                                <IconButton color="primary" onClick={() => handleOpenAssignRoleDialog(user)} title={t('Assign Roles')}>
                                                    <SecurityIcon />
                                                </IconButton>
                                                <Button size="small" color="warning" onClick={() => {
                                                    setSelectedUser(user);
                                                    setTimeoutDialogOpen(true);
                                                }}>
                                                    {t('Timeout')}
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    )}
                </Box>

                {/* Posts Tab */}
                <Box role="tabpanel" hidden={tabValue !== 1} sx={{ p: 3 }}>
                    {tabValue === 1 && (
                        <TableContainer>
                            <Table>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>ID</TableCell>
                                        <TableCell>{t('Author')}</TableCell>
                                        <TableCell>{t('Type')}</TableCell>
                                        <TableCell>{t('Title')}</TableCell>
                                        <TableCell>{t('Posted At')}</TableCell>
                                        <TableCell>{t('Status')}</TableCell>
                                        <TableCell align="right">{t('Actions')}</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {posts.map((post) => (
                                        <TableRow key={post.id}>
                                            <TableCell>{post.id}</TableCell>
                                            <TableCell>{post.user?.username || t('Unknown')}</TableCell>
                                            <TableCell>{post.type}</TableCell>
                                            <TableCell>{post.title || '-'}</TableCell>
                                            <TableCell>{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : '-'}</TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={post.is_blocked ? t('Blocked') : t('Active')}
                                                    color={post.is_blocked ? 'error' : 'success'}
                                                    size="small"
                                                />
                                            </TableCell>
                                            <TableCell align="right">
                                                <Button
                                                    size="small"
                                                    color={post.is_blocked ? "success" : "error"}
                                                    onClick={() => handleToggleBlockPost(post)}
                                                    sx={{ mr: 1 }}
                                                >
                                                    {post.is_blocked ? t('Unblock') : t('Block')}
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    )}
                </Box>

                {/* Moderation Tab (Bulk Review) */}
                <Box role="tabpanel" hidden={tabValue !== 2} sx={{ p: 3 }}>
                    {tabValue === 2 && (
                        <Grid container spacing={2}>
                            {posts.map((post) => (
                                <Grid item xs={12} sm={6} md={4} key={post.id}>
                                    <Card sx={{
                                        position: 'relative',
                                        border: post.is_blocked ? '2px solid red' : '1px solid rgba(255,255,255,0.1)',
                                        opacity: post.is_blocked ? 0.6 : 1
                                    }}>
                                        {post.type === 'image' && (post.thumbnail_path || post.file_path) ? (
                                            <CardMedia
                                                component="img"
                                                height="200"
                                                image={`/api${post.thumbnail_path || post.file_path}`}
                                                alt={post.title}
                                            />
                                        ) : (
                                            <Box sx={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'rgba(0,0,0,0.3)' }}>
                                                <Typography variant="h6">{t(post.type)}</Typography>
                                            </Box>
                                        )}
                                        <CardContent sx={{ p: 1 }}>
                                            <Typography variant="subtitle2" noWrap>{post.title || 'Untitled'}</Typography>
                                            <Typography variant="caption" color="text.secondary">@{post.user?.username || t('Unknown')}</Typography>
                                            <Box sx={{ mt: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <IconButton
                                                    size="small"
                                                    color={post.is_blocked ? "success" : "error"}
                                                    onClick={() => handleToggleBlockPost(post)}
                                                >
                                                    {post.is_blocked ? <CheckCircleIcon /> : <BlockIcon />}
                                                </IconButton>
                                                <IconButton size="small" color="error" onClick={() => handleDeletePost(post.id)}>
                                                    <DeleteIcon />
                                                </IconButton>
                                            </Box>
                                        </CardContent>
                                    </Card>
                                </Grid>
                            ))}
                        </Grid>
                    )}
                </Box>

                {/* Roles Tab */}
                <Box role="tabpanel" hidden={tabValue !== 3} sx={{ p: 3 }}>
                    {tabValue === 3 && (
                        <Box>
                            <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
                                <Button variant="contained" startIcon={<AddIcon />} onClick={() => setRoleDialogOpen(true)}>
                                    {t('Add Role')}
                                </Button>
                            </Box>
                            <TableContainer>
                                <Table>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>ID</TableCell>
                                            <TableCell>{t('Name')}</TableCell>
                                            <TableCell>{t('Color')}</TableCell>
                                            <TableCell>{t('Preview')}</TableCell>
                                            <TableCell align="right">{t('Actions')}</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {roles.map((role) => (
                                            <TableRow key={role.id}>
                                                <TableCell>{role.id}</TableCell>
                                                <TableCell>{role.name}</TableCell>
                                                <TableCell>
                                                    <Box sx={{ width: 24, height: 24, bgcolor: role.color, borderRadius: '50%', border: '1px solid #fff' }} />
                                                </TableCell>
                                                <TableCell>
                                                    <Chip label={role.name} sx={{ bgcolor: role.color + '22', color: role.color, fontWeight: 'bold' }} size="small" />
                                                </TableCell>
                                                <TableCell align="right">
                                                    <IconButton color="error" onClick={() => handleDeleteRole(role.id)}>
                                                        <DeleteIcon />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Box>
                    )}
                </Box>

                {/* News Tab */}
                <Box role="tabpanel" hidden={tabValue !== 4} sx={{ p: 3 }}>
                    {tabValue === 4 && (
                        <Box>
                            <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
                                <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenNewsDialog()}>
                                    {t('Add News')}
                                </Button>
                            </Box>
                            <TableContainer>
                                <Table>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>ID</TableCell>
                                            <TableCell>{t('Date')}</TableCell>
                                            <TableCell>{t('Title')}</TableCell>
                                            <TableCell>{t('Importance')}</TableCell>
                                            <TableCell>{t('Status')}</TableCell>
                                            <TableCell align="right">{t('Actions')}</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {newsList.map((item) => (
                                            <TableRow key={item.id}>
                                                <TableCell>{item.id}</TableCell>
                                                <TableCell>{item.createdAt ? format(new Date(item.createdAt), 'yyyy-MM-dd') : '-'}</TableCell>
                                                <TableCell sx={{ maxWidth: 300, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                    {item.title}
                                                </TableCell>
                                                <TableCell>
                                                    {item.importance === 'high' && <Chip label={t('Important')} color="error" size="small" />}
                                                </TableCell>
                                                <TableCell>
                                                    <Chip
                                                        label={t(item.status)}
                                                        color={item.status === 'active' ? 'success' : 'default'}
                                                        size="small"
                                                    />
                                                </TableCell>
                                                <TableCell align="right">
                                                    <IconButton onClick={() => handleOpenNewsDialog(item)} color="primary">
                                                        <EditIcon />
                                                    </IconButton>
                                                    <IconButton onClick={() => handleToggleArchiveNews(item)} color={item.status === 'active' ? 'default' : 'secondary'}>
                                                        {item.status === 'active' ? <ArchiveIcon /> : <UnarchiveIcon />}
                                                    </IconButton>
                                                    <IconButton onClick={() => handleDeleteNews(item.id)} color="error">
                                                        <DeleteIcon />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Box>
                    )}
                </Box>

                {/* Reports Tab */}
                <Box role="tabpanel" hidden={tabValue !== 5} sx={{ p: 3 }}>
                    {tabValue === 5 && (
                        <Box>
                            <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
                                <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenReportDialog()}>
                                    {t('Add Report')}
                                </Button>
                            </Box>
                            <TableContainer>
                                <Table>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>ID</TableCell>
                                            <TableCell>{t('Date')}</TableCell>
                                            <TableCell>{t('Title')}</TableCell>
                                            <TableCell>{t('Importance')}</TableCell>
                                            <TableCell>{t('Status')}</TableCell>
                                            <TableCell align="right">{t('Actions')}</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {reportList.map((item) => (
                                            <TableRow key={item.id}>
                                                <TableCell>{item.id}</TableCell>
                                                <TableCell>{item.createdAt ? format(new Date(item.createdAt), 'yyyy-MM-dd') : '-'}</TableCell>
                                                <TableCell sx={{ maxWidth: 300, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                    {item.title}
                                                </TableCell>
                                                <TableCell>
                                                    {item.importance === 'high' && <Chip label={t('Important')} color="error" size="small" />}
                                                </TableCell>
                                                <TableCell>
                                                    <Chip
                                                        label={t(item.status)}
                                                        color={item.status === 'active' ? 'success' : 'default'}
                                                        size="small"
                                                    />
                                                </TableCell>
                                                <TableCell align="right">
                                                    <IconButton onClick={() => handleOpenReportDialog(item)} color="primary">
                                                        <EditIcon />
                                                    </IconButton>
                                                    <IconButton onClick={() => handleToggleArchiveReport(item)} color={item.status === 'active' ? 'default' : 'secondary'}>
                                                        {item.status === 'active' ? <ArchiveIcon /> : <UnarchiveIcon />}
                                                    </IconButton>
                                                    <IconButton onClick={() => handleDeleteReport(item.id)} color="error">
                                                        <DeleteIcon />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Box>
                    )}
                </Box>

                {/* User Reports Tab */}
                <Box role="tabpanel" hidden={tabValue !== 6} sx={{ p: 3 }}>
                    {tabValue === 6 && (
                        <TableContainer>
                            <Table>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>ID</TableCell>
                                        <TableCell>{t('Post')}</TableCell>
                                        <TableCell>{t('Category')}</TableCell>
                                        <TableCell>{t('Status')}</TableCell>
                                        <TableCell>{t('Reporter')}</TableCell>
                                        <TableCell>{t('Details')}</TableCell>
                                        <TableCell>{t('Date')}</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {contentReports.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell>{item.id}</TableCell>
                                            <TableCell>#{item.post_id}</TableCell>
                                            <TableCell>{item.category}</TableCell>
                                            <TableCell>
                                                <Select
                                                    size="small"
                                                    value={item.status}
                                                    onChange={(e) => handleUpdateContentReportStatus(item.id, e.target.value)}
                                                >
                                                    <MenuItem value="new">{t('New')}</MenuItem>
                                                    <MenuItem value="reviewing">{t('Reviewing')}</MenuItem>
                                                    <MenuItem value="resolved">{t('Resolved')}</MenuItem>
                                                </Select>
                                            </TableCell>
                                            <TableCell>{item.reporter_username || t('Anonymous')}</TableCell>
                                            <TableCell sx={{ maxWidth: 260, whiteSpace: 'pre-wrap' }}>{item.details}</TableCell>
                                            <TableCell>{item.createdAt ? format(new Date(item.createdAt), 'yyyy-MM-dd') : '-'}</TableCell>
                                        </TableRow>
                                    ))}
                                    {contentReports.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={7}>
                                                <Typography color="text.secondary" align="center">
                                                    {t('No reports')}
                                                </Typography>
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    )}
                </Box>

                {/* TV Tab */}
                <Box role="tabpanel" hidden={tabValue !== 7} sx={{ p: 3 }}>
                    {tabValue === 7 && (
                        <Box>
                            <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="h6" sx={{ fontWeight: 800 }}>{t('TV Programs')}</Typography>
                                <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenTVProgramDialog()}>
                                    {t('Add TV Program')}
                                </Button>
                            </Box>
                            <TableContainer sx={{ mb: 3 }}>
                                <Table>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>ID</TableCell>
                                            <TableCell>{t('Title')}</TableCell>
                                            <TableCell>{t('Category')}</TableCell>
                                            <TableCell>{t('Schedule')}</TableCell>
                                            <TableCell>{t('Status')}</TableCell>
                                            <TableCell align="right">{t('Actions')}</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {tvPrograms.map((item) => (
                                            <TableRow key={item.id}>
                                                <TableCell>{item.id}</TableCell>
                                                <TableCell sx={{ maxWidth: 260, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                    {item.title}
                                                </TableCell>
                                                <TableCell>{item.category || '-'}</TableCell>
                                                <TableCell>
                                            {item.schedule_start ? format(new Date(item.schedule_start), 'yyyy-MM-dd HH:mm:ss') : t('Anytime')}
                                            {item.schedule_end ? ` - ${format(new Date(item.schedule_end), 'yyyy-MM-dd HH:mm:ss')}` : ''}
                                        </TableCell>
                                                <TableCell>
                                                    <Chip
                                                        label={t(item.status)}
                                                        color={item.status === 'active' ? 'success' : 'default'}
                                                        size="small"
                                                    />
                                                </TableCell>
                                                <TableCell align="right">
                                                    <IconButton onClick={() => handleOpenTVProgramDialog(item)} color="primary">
                                                        <EditIcon />
                                                    </IconButton>
                                                    <IconButton onClick={() => handleToggleTVProgramStatus(item)} color={item.status === 'active' ? 'default' : 'secondary'}>
                                                        {item.status === 'active' ? <ArchiveIcon /> : <UnarchiveIcon />}
                                                    </IconButton>
                                                    <Button size="small" onClick={() => handleScheduleNext(item)}>
                                                        {t('Schedule Next')}
                                                    </Button>
                                                    <IconButton onClick={() => handleDeleteTVProgram(item.id)} color="error">
                                                        <DeleteIcon />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>

                            <Divider sx={{ my: 2 }} />

                            <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="h6" sx={{ fontWeight: 800 }}>{t('TV Assets')}</Typography>
                                <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenTVAssetDialog()}>
                                    {t('Add TV Asset')}
                                </Button>
                            </Box>
                            <TableContainer>
                                <Table>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>ID</TableCell>
                                            <TableCell>{t('Program')}</TableCell>
                                            <TableCell>{t('Type')}</TableCell>
                                        <TableCell>{t('URL')}</TableCell>
                                        <TableCell>{t('Encode Status')}</TableCell>
                                        <TableCell>{t('Sort')}</TableCell>
                                        <TableCell align="right">{t('Actions')}</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {tvAssets.map((item) => (
                                            <TableRow key={item.id}>
                                                <TableCell>{item.id}</TableCell>
                                                <TableCell>
                                                    {tvProgramMap[item.program_id]?.title || item.program_id}
                                                </TableCell>
                                                <TableCell>{item.asset_type}</TableCell>
                                                <TableCell sx={{ maxWidth: 300, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                    {item.storage_path_or_url}
                                                </TableCell>
                                                <TableCell>
                                                    <Chip
                                                        label={t(item.encode_status || 'pending')}
                                                        color={item.encode_status === 'ready' ? 'success' : item.encode_status === 'failed' ? 'error' : 'default'}
                                                        size="small"
                                                    />
                                                </TableCell>
                                                <TableCell>{item.sort_order}</TableCell>
                                                <TableCell align="right">
                                                    <IconButton onClick={() => handleOpenTVAssetDialog(item)} color="primary">
                                                        <EditIcon />
                                                    </IconButton>
                                                    <IconButton onClick={() => handleDeleteTVAsset(item.id)} color="error">
                                                        <DeleteIcon />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Box>
                    )}
                </Box>

                {/* Ads Tab */}
                <Box role="tabpanel" hidden={tabValue !== 8} sx={{ p: 3 }}>
                    {tabValue === 8 && (
                        <Grid container spacing={3}>
                            {ads.length === 0 ? (
                                <Grid item xs={12}>
                                    <Typography align="center" color="textSecondary">{t('No pending ads')}</Typography>
                                </Grid>
                            ) : (
                                ads.map((ad) => (
                                    <Grid item xs={12} sm={6} md={4} key={ad.id}>
                                        <Card sx={{ border: '1px solid rgba(129, 140, 248, 0.3)' }}>
                                            {ad.post?.type === 'image' && (ad.post.thumbnail_path || ad.post.file_path) && (
                                                <CardMedia
                                                    component="img"
                                                    height="140"
                                                    image={`/api${ad.post.thumbnail_path || ad.post.file_path}`}
                                                />
                                            )}
                                            <CardContent>
                                                <Typography variant="h6" gutterBottom noWrap>{ad.post?.title || 'Untitled'}</Typography>
                                                <Typography variant="body2" color="textSecondary" paragraph sx={{ height: '3em', overflow: 'hidden' }}>
                                                    {ad.post?.description}
                                                </Typography>
                                                <Divider sx={{ my: 1 }} />
                                                <Typography variant="caption" display="block">
                                                    {t('Author')}: @{ad.post?.user?.username}
                                                </Typography>
                                                <Typography variant="caption" display="block">
                                                    {t('Duration')}: {ad.duration_days} {t('Days')}
                                                </Typography>
                                                <Typography variant="caption" display="block" sx={{ fontWeight: 'bold', color: 'primary.main' }}>
                                                    {t('Cost')}: {ad.cost} ZSC
                                                </Typography>
                                                <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
                                                    <Button
                                                        fullWidth
                                                        variant="contained"
                                                        color="success"
                                                        size="small"
                                                        onClick={() => handleAdAction(ad.id, 'approve')}
                                                    >
                                                        {t('Approve')}
                                                    </Button>
                                                    <Button
                                                        fullWidth
                                                        variant="outlined"
                                                        color="error"
                                                        size="small"
                                                        onClick={() => handleAdAction(ad.id, 'reject')}
                                                    >
                                                        {t('Reject')}
                                                    </Button>
                                                </Box>
                                            </CardContent>
                                        </Card>
                                    </Grid>
                                ))
                            )}
                        </Grid>
                    )}
                </Box>

                {/* AI Lab Tab */}
                <Box role="tabpanel" hidden={tabValue !== 9} sx={{ p: 3 }}>
                    {tabValue === 9 && (
                        <Box>
                            <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
                                <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenAIDialog()}>
                                    {t('Add Entry')}
                                </Button>
                            </Box>
                            <TableContainer>
                                <Table>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Index</TableCell>
                                            <TableCell>{t('Keywords')}</TableCell>
                                            <TableCell>{t('Content')}</TableCell>
                                            <TableCell align="right">{t('Actions')}</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {aiLabData.map((entry, index) => (
                                            <TableRow key={index}>
                                                <TableCell>{index}</TableCell>
                                                <TableCell sx={{ maxWidth: 300 }}>
                                                    {entry.keywords.map(k => (
                                                        <Chip key={k} label={k} size="small" sx={{ mr: 0.5, mb: 0.5 }} />
                                                    ))}
                                                </TableCell>
                                                <TableCell sx={{ maxWidth: 400, whiteSpace: 'pre-wrap' }}>
                                                    {entry.content}
                                                </TableCell>
                                                <TableCell align="right">
                                                    <IconButton onClick={() => handleOpenAIDialog(entry, index)} color="primary">
                                                        <EditIcon />
                                                    </IconButton>
                                                    <IconButton onClick={() => handleDeleteAIEntry(index)} color="error">
                                                        <DeleteIcon />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Box>
                    )}
                </Box>

            </Paper>

            {/* Timeout Dialog */}
            <Dialog open={timeoutDialogOpen} onClose={() => setTimeoutDialogOpen(false)}>
                <DialogTitle>{t('Set User Timeout')}</DialogTitle>
                <DialogContent>
                    <TextField
                        autoFocus
                        margin="dense"
                        label={t('Minutes to timeout (0 to clear)')}
                        type="number"
                        fullWidth
                        value={timeoutDuration}
                        onChange={(e) => setTimeoutDuration(e.target.value)}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setTimeoutDialogOpen(false)}>{t('Cancel')}</Button>
                    <Button onClick={handleTimeoutUser} color="warning">{t('Apply')}</Button>
                </DialogActions>
            </Dialog>

            {/* Assign Roles Dialog */}
            <Dialog open={assignRoleDialogOpen} onClose={() => setAssignRoleDialogOpen(false)}>
                <DialogTitle>{t('Assign Roles to')} {selectedUser?.username}</DialogTitle>
                <DialogContent sx={{ width: 400 }}>
                    <FormControl sx={{ m: 1, width: 350 }}>
                        <InputLabel>{t('Roles')}</InputLabel>
                        <Select
                            multiple
                            value={selectedRoleIds}
                            onChange={(e) => setSelectedRoleIds(typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value)}
                            input={<OutlinedInput label={t('Roles')} />}
                            renderValue={(selected) => (
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                    {selected.map((value) => {
                                        const role = roles.find(r => r.id === value);
                                        return role ? (
                                            <Chip key={value} label={role.name} size="small" sx={{ bgcolor: role.color + '44', color: role.color }} />
                                        ) : null;
                                    })}
                                </Box>
                            )}
                        >
                            {roles.length === 0 ? (
                                <MenuItem disabled>
                                    <ListItemText primary={t('No roles created yet')} />
                                </MenuItem>
                            ) : (
                                roles.map((role) => (
                                    <MenuItem key={role.id} value={role.id}>
                                        <Checkbox checked={selectedRoleIds.indexOf(role.id) > -1} />
                                        <ListItemText primary={role.name} />
                                    </MenuItem>
                                ))
                            )}
                        </Select>
                    </FormControl>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setAssignRoleDialogOpen(false)}>{t('Cancel')}</Button>
                    <Button onClick={handleAssignRoles} color="primary">{t('Save')}</Button>
                </DialogActions>
            </Dialog>


            {/* Role Dialog */}
            <Dialog open={roleDialogOpen} onClose={() => setRoleDialogOpen(false)}>
                <DialogTitle>{t('Add Role')}</DialogTitle>
                <DialogContent>
                    <TextField
                        margin="dense"
                        label={t('Role Name')}
                        fullWidth
                        value={currentRole.name}
                        onChange={(e) => setCurrentRole({ ...currentRole, name: e.target.value })}
                        sx={{ mb: 2 }}
                    />
                    <TextField
                        margin="dense"
                        label={t('Role Color')}
                        type="color"
                        fullWidth
                        value={currentRole.color}
                        onChange={(e) => setCurrentRole({ ...currentRole, color: e.target.value })}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setRoleDialogOpen(false)}>{t('Cancel')}</Button>
                    <Button onClick={handleCreateRole} color="primary">{t('Create')}</Button>
                </DialogActions>
            </Dialog>

            {/* News Dialog */}
            <Dialog open={newsDialogOpen} onClose={() => setNewsDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>{currentNews.id ? t('Edit News') : t('Create News')}</DialogTitle>
                <DialogContent>
                    <TextField
                        margin="dense"
                        label={t('Title')}
                        fullWidth
                        value={currentNews.title}
                        onChange={(e) => setCurrentNews({ ...currentNews, title: e.target.value })}
                        sx={{ mb: 2 }}
                    />
                    <FormControl fullWidth sx={{ mb: 2 }}>
                        <InputLabel>{t('Importance')}</InputLabel>
                        <Select
                            value={currentNews.importance || 'normal'}
                            label={t('Importance')}
                            onChange={(e) => setCurrentNews({ ...currentNews, importance: e.target.value })}
                        >
                            <MenuItem value="normal">{t('Normal')}</MenuItem>
                            <MenuItem value="high">{t('High')}</MenuItem>
                        </Select>
                    </FormControl>
                    <TextField
                        margin="dense"
                        label={t('Content')}
                        fullWidth
                        multiline
                        rows={6}
                        value={currentNews.content}
                        onChange={(e) => setCurrentNews({ ...currentNews, content: e.target.value })}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setNewsDialogOpen(false)}>{t('Cancel')}</Button>
                    <Button onClick={handleSaveNews} color="primary">{t('Save')}</Button>
                </DialogActions>
            </Dialog>

            
            {/* Report Dialog */}
            <Dialog open={reportDialogOpen} onClose={() => setReportDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>{currentReport.id ? t('Edit Report') : t('Create Report')}</DialogTitle>
                <DialogContent>
                    <TextField
                        margin="dense"
                        label={t('Title')}
                        fullWidth
                        value={currentReport.title}
                        onChange={(e) => setCurrentReport({ ...currentReport, title: e.target.value })}
                        sx={{ mb: 2 }}
                    />
                    <FormControl fullWidth sx={{ mb: 2 }}>
                        <InputLabel>{t('Importance')}</InputLabel>
                        <Select
                            value={currentReport.importance || 'normal'}
                            label={t('Importance')}
                            onChange={(e) => setCurrentReport({ ...currentReport, importance: e.target.value })}
                        >
                            <MenuItem value="normal">{t('Normal')}</MenuItem>
                            <MenuItem value="high">{t('High')}</MenuItem>
                        </Select>
                    </FormControl>
                    <TextField
                        margin="dense"
                        label={t('Content')}
                        fullWidth
                        multiline
                        rows={6}
                        value={currentReport.content}
                        onChange={(e) => setCurrentReport({ ...currentReport, content: e.target.value })}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setReportDialogOpen(false)}>{t('Cancel')}</Button>
                    <Button onClick={handleSaveReport} color="primary">{t('Save')}</Button>
                </DialogActions>
            </Dialog>

            {/* TV Program Dialog */}
            <Dialog open={tvProgramDialogOpen} onClose={() => setTvProgramDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>{currentTVProgram.id ? t('Edit TV Program') : t('Create TV Program')}</DialogTitle>
                <DialogContent>
                    <TextField
                        margin="dense"
                        label={t('Title')}
                        fullWidth
                        value={currentTVProgram.title}
                        onChange={(e) => setCurrentTVProgram({ ...currentTVProgram, title: e.target.value })}
                        sx={{ mb: 2 }}
                    />
                    <TextField
                        margin="dense"
                        label={t('Category')}
                        fullWidth
                        value={currentTVProgram.category}
                        onChange={(e) => setCurrentTVProgram({ ...currentTVProgram, category: e.target.value })}
                        sx={{ mb: 2 }}
                    />
                    <TextField
                        margin="dense"
                        label={t('Thumbnail URL or Path')}
                        fullWidth
                        value={currentTVProgram.thumbnail_path}
                        onChange={(e) => setCurrentTVProgram({ ...currentTVProgram, thumbnail_path: e.target.value })}
                        sx={{ mb: 2 }}
                    />
                    <TextField
                        margin="dense"
                        label={t('Description')}
                        fullWidth
                        multiline
                        rows={4}
                        value={currentTVProgram.description}
                        onChange={(e) => setCurrentTVProgram({ ...currentTVProgram, description: e.target.value })}
                        sx={{ mb: 2 }}
                    />
                    <TextField
                        margin="dense"
                        label={t('Schedule Start')}
                        type="datetime-local"
                        fullWidth
                        value={currentTVProgram.schedule_start || ''}
                        onChange={(e) => setCurrentTVProgram({ ...currentTVProgram, schedule_start: e.target.value })}
                        sx={{ mb: 2 }}
                        InputLabelProps={{ shrink: true }}
                        inputProps={{ step: 1 }}
                    />
                    <TextField
                        margin="dense"
                        label={t('Schedule End')}
                        type="datetime-local"
                        fullWidth
                        value={currentTVProgram.schedule_end || ''}
                        onChange={(e) => setCurrentTVProgram({ ...currentTVProgram, schedule_end: e.target.value })}
                        sx={{ mb: 2 }}
                        InputLabelProps={{ shrink: true }}
                        inputProps={{ step: 1 }}
                    />
                    <FormControl fullWidth sx={{ mb: 2 }}>
                        <InputLabel>{t('Visibility')}</InputLabel>
                        <Select
                            value={currentTVProgram.visibility || 'public'}
                            label={t('Visibility')}
                            onChange={(e) => setCurrentTVProgram({ ...currentTVProgram, visibility: e.target.value })}
                        >
                            <MenuItem value="public">{t('Public')}</MenuItem>
                            <MenuItem value="private">{t('Private')}</MenuItem>
                            <MenuItem value="unlisted">{t('Unlisted')}</MenuItem>
                        </Select>
                    </FormControl>
                    <FormControl fullWidth>
                        <InputLabel>{t('Status')}</InputLabel>
                        <Select
                            value={currentTVProgram.status || 'active'}
                            label={t('Status')}
                            onChange={(e) => setCurrentTVProgram({ ...currentTVProgram, status: e.target.value })}
                        >
                            <MenuItem value="active">{t('active')}</MenuItem>
                            <MenuItem value="archived">{t('archived')}</MenuItem>
                        </Select>
                    </FormControl>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setTvProgramDialogOpen(false)}>{t('Cancel')}</Button>
                    <Button onClick={handleSaveTVProgram} color="primary">{t('Save')}</Button>
                </DialogActions>
            </Dialog>

            {/* TV Asset Dialog */}
            <Dialog open={tvAssetDialogOpen} onClose={() => setTvAssetDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>{currentTVAsset.id ? t('Edit TV Asset') : t('Create TV Asset')}</DialogTitle>
                <DialogContent>
                    <FormControl fullWidth sx={{ mb: 2 }}>
                        <InputLabel>{t('Program')}</InputLabel>
                        <Select
                            value={currentTVAsset.program_id || ''}
                            label={t('Program')}
                            onChange={(e) => setCurrentTVAsset({ ...currentTVAsset, program_id: e.target.value })}
                        >
                            {tvPrograms.map((program) => (
                                <MenuItem key={program.id} value={program.id}>
                                    {program.title}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                    <FormControl fullWidth sx={{ mb: 2 }}>
                        <InputLabel>{t('Type')}</InputLabel>
                        <Select
                            value={currentTVAsset.asset_type || 'video'}
                            label={t('Type')}
                            onChange={(e) => setCurrentTVAsset({ ...currentTVAsset, asset_type: e.target.value })}
                        >
                            <MenuItem value="video">{t('Video')}</MenuItem>
                            <MenuItem value="audio">{t('Audio')}</MenuItem>
                        </Select>
                    </FormControl>
                    <TextField
                        margin="dense"
                        label={t('HLS URL or Path')}
                        fullWidth
                        value={currentTVAsset.storage_path_or_url}
                        onChange={(e) => setCurrentTVAsset({ ...currentTVAsset, storage_path_or_url: e.target.value })}
                        sx={{ mb: 2 }}
                    />
                    <Box sx={{ mb: 2 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                            {t('Upload file to encode')}
                        </Typography>
                        <Button variant="outlined" component="label">
                            {tvAssetFile ? t('File selected') : t('Select File')}
                            <input
                                type="file"
                                hidden
                                accept="video/*"
                                onChange={(e) => setTvAssetFile(e.target.files?.[0] || null)}
                            />
                        </Button>
                        {tvAssetFile && (
                            <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }}>
                                {tvAssetFile.name}
                            </Typography>
                        )}
                        <Button
                            variant="contained"
                            sx={{ mt: 1 }}
                            disabled={tvAssetUploading || !tvAssetFile}
                            onClick={handleUploadTVAsset}
                        >
                            {tvAssetUploading ? t('Uploading...') : t('Upload & Encode')}
                        </Button>
                        {!currentTVAsset.program_id && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                                {t('Select a program and file')}
                            </Typography>
                        )}
                    </Box>
                    <TextField
                        margin="dense"
                        label={t('Duration (sec)')}
                        type="number"
                        fullWidth
                        value={currentTVAsset.duration}
                        onChange={(e) => setCurrentTVAsset({ ...currentTVAsset, duration: e.target.value })}
                        sx={{ mb: 2 }}
                    />
                    <TextField
                        margin="dense"
                        label={t('Bitrate')}
                        type="number"
                        fullWidth
                        value={currentTVAsset.bitrate}
                        onChange={(e) => setCurrentTVAsset({ ...currentTVAsset, bitrate: e.target.value })}
                        sx={{ mb: 2 }}
                    />
                    <TextField
                        margin="dense"
                        label={t('Sort')}
                        type="number"
                        fullWidth
                        value={currentTVAsset.sort_order}
                        onChange={(e) => setCurrentTVAsset({ ...currentTVAsset, sort_order: Number(e.target.value) })}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setTvAssetDialogOpen(false)}>{t('Cancel')}</Button>
                    <Button onClick={handleSaveTVAsset} color="primary">{t('Save')}</Button>
                </DialogActions>
            </Dialog>

{/* AI Lab Dialog */}
            <Dialog open={aiLabDialogOpen} onClose={() => setAILabDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>{editingAIIndex !== null ? t('Edit Entry') : t('Add Entry')}</DialogTitle>
                <DialogContent>
                    <TextField
                        margin="dense"
                        label={t('Keywords (comma separated)')}
                        fullWidth
                        value={currentAIEntry.keywords}
                        onChange={(e) => setCurrentAIEntry({ ...currentAIEntry, keywords: e.target.value })}
                        sx={{ mb: 2 }}
                        helperText={t('e.g. login, password, security')}
                    />
                    <TextField
                        margin="dense"
                        label={t('Content')}
                        fullWidth
                        multiline
                        rows={4}
                        value={currentAIEntry.content}
                        onChange={(e) => setCurrentAIEntry({ ...currentAIEntry, content: e.target.value })}
                        helperText={t('The AI answer to display')}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setAILabDialogOpen(false)}>{t('Cancel')}</Button>
                    <Button onClick={handleSaveAIEntry} color="primary">{t('Save')}</Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={() => setSnackbar({ ...snackbar, open: false })}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert severity={snackbar.severity} sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Container>
    );
};

export default AdminDashboard;
