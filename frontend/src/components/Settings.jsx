import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
    Container, TextField, Button, Typography, Box, Alert, Card, CardContent,
    Tabs, Tab, IconButton, Stack, Switch, FormControlLabel, MenuItem,
    Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Divider, Avatar,
    Chip, Paper, Grid
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import PersonIcon from '@mui/icons-material/Person';
import SecurityIcon from '@mui/icons-material/Security';
import NotificationsIcon from '@mui/icons-material/Notifications';
import PrivacyTipIcon from '@mui/icons-material/PrivacyTip';
import ColorLensIcon from '@mui/icons-material/ColorLens';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import ListIcon from '@mui/icons-material/List';
import FingerprintIcon from '@mui/icons-material/Fingerprint';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import DevicesIcon from '@mui/icons-material/Devices';
import DownloadIcon from '@mui/icons-material/Download';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import PhotoIcon from '@mui/icons-material/Photo';
import AddIcon from '@mui/icons-material/Add';
import ArticleIcon from '@mui/icons-material/Article';
import PaletteIcon from '@mui/icons-material/Palette';
import FavoriteIcon from '@mui/icons-material/Favorite';
import AcUnitIcon from '@mui/icons-material/AcUnit';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import ScienceIcon from '@mui/icons-material/Science';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { startRegistration } from '@simplewebauthn/browser';
import PushNotificationManager from './PushNotificationManager';
import PortfolioPageEditor from './PortfolioPageEditor';
import FediverseAliasDialog from './FediverseAliasDialog';

const Settings = ({ user, setUser, themeMode, setThemeMode }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const tabKeys = ['profile', 'security', 'privacy', 'notifications', 'customization', 'portfolio', 'experimental'];
    const getTabIndexFromSearch = (search) => {
        const params = new URLSearchParams(search || '');
        const item = params.get('item');
        const index = tabKeys.indexOf(item || '');
        return index >= 0 ? index : 0;
    };
    const [tabValue, setTabValue] = useState(() => getTabIndexFromSearch(location.search));
    const [message, setMessage] = useState({ type: '', text: '' });
    const [passkeys, setPasskeys] = useState([]);
    const [sessions, setSessions] = useState([]);
    const [editingPasskeyId, setEditingPasskeyId] = useState(null);
    const [newPasskeyName, setNewPasskeyName] = useState('');
    const [migrationId, setMigrationId] = useState('');
    const [migrationError, setMigrationError] = useState('');
    const [migrationLoading, setMigrationLoading] = useState(false);

    const [forcePasswordless, setForcePasswordless] = useState(user?.force_passwordless || false);
    const [warningOpen, setWarningOpen] = useState(false);
    const [liveTypingWarningOpen, setLiveTypingWarningOpen] = useState(false);
    const [deleteDialogOpen, setDeleteOpen] = useState(false);
    const [deletePassword, setDeletePassword] = useState('');
    const [deleteError, setDeleteError] = useState('');

    const [portfolioData, setPortfolioData] = useState({ title: '', description: '', theme_color: '#818cf8' });
    const [myPosts, setMyPosts] = useState([]);
    const [portfolioItemIds, setPortfolioItemIds] = useState(new Set());
    const [portfolioPages, setPortfolioPages] = useState([]);
    const [editingPageId, setEditingPageId] = useState(null);
    const [isCreatingPage, setIsCreatingPage] = useState(false);

    const [fediverseAlias, setFediverseAlias] = useState(null);
    const [fediverseDialogOpen, setFediverseDialogOpen] = useState(false);

    const [experimentalFeatures, setExperimentalFeatures] = useState(() => ({
        // sharedGalleryInfinite is now standard
        disableGalleryView: localStorage.getItem('experimental_disable_gallery_view') === 'true',
        enableRecommendedTimeline: localStorage.getItem('experimental_recommended_timeline') === 'true',
        enableMute: localStorage.getItem('experimental_mute') === 'true',
        enableFederationTimeline: localStorage.getItem('experimental_federation_timeline') === 'true',
        enablePostMotion: localStorage.getItem('experimental_post_motion') === 'true',
        enableLiveTyping: localStorage.getItem('experimental_live_typing') === 'true'
    }));

    const [themeSchedule, setThemeSchedule] = useState(() => ({
        enabled: localStorage.getItem('theme_schedule_enabled') === 'true',
        start: localStorage.getItem('theme_schedule_start') || '18:00',
        end: localStorage.getItem('theme_schedule_end') || '06:00',
        theme: localStorage.getItem('theme_schedule_theme') || 'illumination',
        fallback: localStorage.getItem('theme_schedule_fallback') || 'light'
    }));

    const scheduleThemeOptions = [
        { id: 'light', label: t('Light Mode') },
        { id: 'dark', label: t('Dark Mode') },
        { id: 'kawaii', label: t('Kawaii Mode') },
        { id: 'cool', label: t('Cool Mode') },
        { id: 'illumination', label: t('Illumination Mode') }
    ];

    const handleMigrateUsername = async () => {
        const nextId = (migrationId || '').trim();
        if (!nextId) {
            setMigrationError(t('Please enter a new user ID.'));
            return;
        }
        if (!/^[A-Za-z0-9]+$/.test(nextId)) {
            setMigrationError(t('User ID must be alphanumeric only.'));
            return;
        }
        if (nextId.toLowerCase() === 'new_federation_relay') {
            setMigrationError(t('This username is reserved for the federation relay account. Please choose another.'));
            return;
        }
        setMigrationLoading(true);
        setMigrationError('');
        try {
            const token = localStorage.getItem('token');
            const res = await axios.post('/api/users/me/migrate-username', { username: nextId }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setUser(res.data.user);
            setProfileData((prev) => ({ ...prev, username: res.data.user.username }));
            setMigrationId('');
            setMessage({ type: 'success', text: t('Username updated successfully') });
        } catch (err) {
            setMigrationError(t(err.response?.data?.message || 'Failed to update settings.'));
        } finally {
            setMigrationLoading(false);
        }
    };

    const [profileData, setProfileData] = useState({
        username: user?.username || '',
        display_name: user?.display_name || '',
        bio: user?.bio || '',
        twitter: user?.social_links?.twitter || '',
        github: user?.social_links?.github || '',
        website: user?.social_links?.website || ''
    });
    const needsMigration = /[^A-Za-z0-9]/.test(profileData.username || '');

    const [securityData, setSecurityData] = useState({ email: user?.email || '', password: '', confirmPassword: '' });
    const [notifyComment, setNotifyComment] = useState(user?.notify_comment !== false);
    const [notifyReply, setNotifyReply] = useState(user?.notify_reply !== false);
    const [nostrLinkLoading, setNostrLinkLoading] = useState(false);
    const [miAuthLinkLoading, setMiAuthLinkLoading] = useState(false);
    const [sauthClients, setSauthClients] = useState([]);
    const [sauthForm, setSauthForm] = useState({ name: '', redirectUris: '' });
    const [sauthCreating, setSauthCreating] = useState(false);
    const [sauthSecret, setSauthSecret] = useState(null);

    const saveExperimentalFeatures = (nextFeatures) => {
        setExperimentalFeatures(nextFeatures);
        // localStorage.setItem('experimental_gallery_infinite_shared', String(nextFeatures.sharedGalleryInfinite));
        localStorage.setItem('experimental_disable_gallery_view', String(nextFeatures.disableGalleryView));
        localStorage.setItem('experimental_recommended_timeline', String(nextFeatures.enableRecommendedTimeline));
        localStorage.setItem('experimental_mute', String(nextFeatures.enableMute));
        localStorage.setItem('experimental_federation_timeline', String(nextFeatures.enableFederationTimeline));
        localStorage.setItem('experimental_post_motion', String(nextFeatures.enablePostMotion));
        localStorage.setItem('experimental_live_typing', String(nextFeatures.enableLiveTyping));
        window.dispatchEvent(new Event('experimental-settings-change'));
    };

    const saveThemeSchedule = (nextSchedule) => {
        setThemeSchedule(nextSchedule);
        localStorage.setItem('theme_schedule_enabled', String(nextSchedule.enabled));
        localStorage.setItem('theme_schedule_start', nextSchedule.start);
        localStorage.setItem('theme_schedule_end', nextSchedule.end);
        localStorage.setItem('theme_schedule_theme', nextSchedule.theme);
        localStorage.setItem('theme_schedule_fallback', nextSchedule.fallback);
        window.dispatchEvent(new Event('theme-schedule-change'));
    };

    useEffect(() => {
        if (user) {
            setProfileData({
                username: user.username,
                display_name: user.display_name || '',
                bio: user.bio || '',
                twitter: user.social_links?.twitter || '',
                github: user.social_links?.github || '',
                website: user.social_links?.website || ''
            });
            setSecurityData(prev => ({ ...prev, email: user.email }));
            setForcePasswordless(!!user.force_passwordless);
            setNotifyComment(user.notify_comment !== false);
            setNotifyReply(user.notify_reply !== false);
            fetchPasskeys();
            fetchSessions();
            fetchPortfolioSettings();
            fetchMyPosts();
            fetchFediverseAlias();
            fetchSAuthClients();
        }
    }, [user]);

    const fetchFediverseAlias = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get('/api/users/me/fediverse-alias', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setFediverseAlias(res.data?.alias || null);
        } catch (e) {
            setFediverseAlias(null);
        }
    };

    const fetchMyPosts = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`/api/users/${user.username}/profile`);
            setMyPosts(res.data.posts || []);
        } catch (e) { }
    };

    const fetchPortfolioSettings = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`/api/portfolio/${user.username}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.data.settings) {
                setPortfolioData({
                    title: res.data.settings.title || '',
                    description: res.data.settings.description || '',
                    theme_color: res.data.settings.theme_color || '#818cf8'
                });
            }
            if (res.data.items) {
                setPortfolioItemIds(new Set(res.data.items.map(i => i.post_id)));
            }

            // Fetch pages
            const pagesRes = await axios.get(`/api/portfolio/${user.username}/pages`);
            setPortfolioPages(pagesRes.data);
        } catch (e) { }
    };

    const handleDeletePage = async (pageId) => {
        if (!window.confirm(t('Are you sure you want to delete this page?'))) return;
        try {
            const token = localStorage.getItem('token');
            await axios.delete(`/api/portfolio/pages/${pageId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setPortfolioPages(portfolioPages.filter(p => p.id !== pageId));
            setMessage({ type: 'success', text: t('Page deleted successfully') });
        } catch (e) {
            setMessage({ type: 'error', text: t('Failed to delete page') });
        }
    };

    const togglePortfolioItem = async (postId) => {
        const token = localStorage.getItem('token');
        const isIn = portfolioItemIds.has(postId);
        try {
            if (isIn) {
                await axios.delete(`/api/portfolio/items/${postId}`, { headers: { Authorization: `Bearer ${token}` } });
                setPortfolioItemIds(prev => { const next = new Set(prev); next.delete(postId); return next; });
            } else {
                await axios.post('/api/portfolio/items', { post_id: postId }, { headers: { Authorization: `Bearer ${token}` } });
                setPortfolioItemIds(prev => new Set([...prev, postId]));
            }
        } catch (e) { }
    };

    const handleSavePortfolioSettings = async (e) => {
        e.preventDefault();
        setMessage({ type: '', text: '' });
        try {
            const token = localStorage.getItem('token');
            await axios.put('/api/portfolio/settings', portfolioData, { headers: { Authorization: `Bearer ${token}` } });
            setMessage({ type: 'success', text: t('Portfolio settings updated!') });
        } catch (err) {
            setMessage({ type: 'error', text: t('Failed to update portfolio settings.') });
        }
    };

    const fetchPasskeys = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get('/api/passkey/list', { headers: { Authorization: `Bearer ${token}` } });
            setPasskeys(res.data);
        } catch (err) { }
    };

    const fetchSessions = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get('/api/sessions', { headers: { Authorization: `Bearer ${token}` } });
            setSessions(res.data);
        } catch (err) { }
    };

    const fetchSAuthClients = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get('/api/sauth/clients', { headers: { Authorization: `Bearer ${token}` } });
            const data = res.data;
            const clients = Array.isArray(data) ? data : Array.isArray(data?.clients) ? data.clients : [];
            setSauthClients(clients);
        } catch (err) {
            setSauthClients([]);
        }
    };

    const handleCreateSAuthClient = async (e) => {
        if (e?.preventDefault) e.preventDefault();
        if (sauthCreating) return;
        const name = sauthForm.name.trim();
        const redirectUris = sauthForm.redirectUris
            .split(/[\n,]/)
            .map((value) => value.trim())
            .filter(Boolean);
        if (!name || redirectUris.length === 0) {
            setMessage({ type: 'error', text: t('Please provide a client name and at least one redirect URI.') });
            return;
        }
        setSauthCreating(true);
        setMessage({ type: '', text: '' });
        try {
            const token = localStorage.getItem('token');
            const res = await axios.post('/api/sauth/clients', {
                name,
                redirect_uris: redirectUris
            }, { headers: { Authorization: `Bearer ${token}` } });
            setSauthSecret({
                client_id: res.data.client_id,
                client_secret: res.data.client_secret
            });
            const createdClient = {
                id: res.data.id || res.data.client_id,
                name: res.data.name || name,
                client_id: res.data.client_id,
                redirect_uris: res.data.redirect_uris || redirectUris
            };
            setSauthClients((prev) => {
                const next = prev.filter((client) => client.client_id !== createdClient.client_id);
                return [createdClient, ...next];
            });
            setSauthForm({ name: '', redirectUris: '' });
            fetchSAuthClients();
        } catch (err) {
            setMessage({ type: 'error', text: t(err.response?.data?.message || 'Failed to create client.') });
        } finally {
            setSauthCreating(false);
        }
    };

    const handleCopySAuthValue = async (value) => {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            setMessage({ type: 'success', text: t('Copied to clipboard.') });
        } catch (err) {
            setMessage({ type: 'error', text: t('Failed to copy.') });
        }
    };

    const handleRevokeSession = async (sessionId) => {
        if (!window.confirm(t('Are you sure you want to log out this device?'))) return;
        try {
            const token = localStorage.getItem('token');
            await axios.delete(`/api/sessions/${sessionId}`, { headers: { Authorization: `Bearer ${token}` } });
            fetchSessions();
        } catch (err) { }
    };

    const handleRevokeAllOtherSessions = async () => {
        if (!window.confirm(t('Are you sure you want to log out all other devices?'))) return;
        try {
            const token = localStorage.getItem('token');
            await axios.delete('/api/sessions', { headers: { Authorization: `Bearer ${token}` } });
            fetchSessions();
        } catch (err) { }
    };

    const handleTabChange = (event, newValue) => {
        setTabValue(newValue);
        setMessage({ type: '', text: '' });
        const params = new URLSearchParams(location.search || '');
        params.set('item', tabKeys[newValue] || tabKeys[0]);
        navigate({ pathname: location.pathname, search: params.toString() }, { replace: true });
    };

    useEffect(() => {
        const nextIndex = getTabIndexFromSearch(location.search);
        if (nextIndex !== tabValue) {
            setTabValue(nextIndex);
            setMessage({ type: '', text: '' });
        }
    }, [location.search, tabValue]);

    useEffect(() => {
        const params = new URLSearchParams(location.search || '');
        if (!params.get('item')) {
            params.set('item', tabKeys[tabValue] || tabKeys[0]);
            navigate({ pathname: location.pathname, search: params.toString() }, { replace: true });
        }
    }, [location.pathname, location.search, navigate, tabKeys, tabValue]);

    const handleDownloadData = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get('/api/users/me/export', { headers: { Authorization: `Bearer ${token}` }, responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `zensky_export_${user.username}.json`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (err) {
            setMessage({ type: 'error', text: t('Failed to download data.') });
        }
    };

    const handleDeleteAccount = async () => {
        if (!deletePassword.trim()) {
            setDeleteError('削除にはパスワード確認が必要です。');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            await axios.delete('/api/users/me', {
                headers: { Authorization: `Bearer ${token}` },
                data: { password: deletePassword }
            });
            localStorage.removeItem('token');
            setUser(null);
            navigate('/login');
        } catch (err) {
            const serverMessage = err.response?.data?.message;
            if (serverMessage === 'Password is required') {
                setDeleteError('削除にはパスワード確認が必要です。');
            } else if (serverMessage === 'Invalid password') {
                setDeleteError('パスワードが正しくありません。');
            } else {
                setMessage({ type: 'error', text: t('Failed to delete account.') });
            }
        }
    };

    const handleSaveProfile = async (e) => {

        e.preventDefault();

        setMessage({ type: '', text: '' });

        try {

            const token = localStorage.getItem('token');

            const clean = (val) => val ? val.replace('@', '').split('/').pop() : '';

            const social_links = { twitter: clean(profileData.twitter), github: clean(profileData.github), website: profileData.website };

            const res = await axios.put('/api/users/me', { display_name: profileData.display_name, bio: profileData.bio, social_links }, { headers: { Authorization: `Bearer ${token}` } });

            setUser(prev => ({ ...prev, ...res.data.user }));

            setMessage({ type: 'success', text: t('Profile updated successfully') });

        } catch (err) {

            setMessage({ type: 'error', text: t('Failed to update profile') });

        }

    };



    const handleIconUpload = async (e) => {

        const file = e.target.files[0];

        if (!file) return;

        const formData = new FormData();

        formData.append('icon', file);

        try {

            const token = localStorage.getItem('token');

            const res = await axios.post('/api/users/me/icon', formData, {

                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }

            });

            setUser({ ...user, icon_path: res.data.icon_path });

            setMessage({ type: 'success', text: t('Icon updated successfully!') });

        } catch (err) {

            setMessage({ type: 'error', text: t('Failed to upload icon.') });

        }

    };



    const handleBannerUpload = async (e) => {

        const file = e.target.files[0];

        if (!file) return;

        const formData = new FormData();

        formData.append('banner', file);

        try {

            const token = localStorage.getItem('token');

            const res = await axios.post('/api/users/me/banner', formData, {

                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }

            });

            setUser({ ...user, banner_path: res.data.banner_path });

            setMessage({ type: 'success', text: t('Banner updated successfully!') });

        } catch (err) {

            setMessage({ type: 'error', text: t('Failed to upload banner.') });

        }

    };

    const handleSaveSecurity = async (e) => {
        e.preventDefault();
        setMessage({ type: '', text: '' });
        if (securityData.password && securityData.password !== securityData.confirmPassword) {
            setMessage({ type: 'error', text: t('Passwords do not match') });
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const payload = { email: securityData.email };
            if (securityData.password) payload.password = securityData.password;
            const res = await axios.put('/api/users/me', payload, { headers: { Authorization: `Bearer ${token}` } });
            setUser(prev => ({ ...prev, ...res.data.user }));
            setSecurityData(prev => ({ ...prev, password: '', confirmPassword: '' }));
            setMessage({ type: 'success', text: t('Security settings updated') });
        } catch (err) {
            setMessage({ type: 'error', text: t('Failed to update settings') });
        }
    };

    const handleRegisterPasskey = async () => {
        setMessage({ type: '', text: '' });
        try {
            const token = localStorage.getItem('token');
            const optionsRes = await axios.post('/api/passkey/register-options', {}, { headers: { Authorization: `Bearer ${token}` } });
            const attResp = await startRegistration(optionsRes.data);
            const verifyRes = await axios.post('/api/passkey/register-verify', attResp, { headers: { Authorization: `Bearer ${token}` } });
            if (verifyRes.data.verified) {
                setMessage({ type: 'success', text: t('Passkey registered successfully!') });
                fetchPasskeys();
            } else {
                setMessage({ type: 'error', text: t('Passkey verification failed.') });
            }
        } catch (err) {
            setMessage({ type: 'error', text: t('Failed to register Passkey. Please try again.') });
        }
    };

    const handleDeletePasskey = async (credentialId) => {
        if (!window.confirm(t('Are you sure you want to delete this passkey?'))) return;
        try {
            const token = localStorage.getItem('token');
            await axios.delete(`/api/passkey/${encodeURIComponent(credentialId)}`, { headers: { Authorization: `Bearer ${token}` } });
            setMessage({ type: 'success', text: t('Passkey deleted successfully.') });
            fetchPasskeys();
        } catch (err) {
            setMessage({ type: 'error', text: t('Failed to delete passkey.') });
        }
    };

    const handleRenamePasskey = async (credentialId) => {
        if (!newPasskeyName.trim()) return;
        try {
            const token = localStorage.getItem('token');
            await axios.put(`/api/passkey/${encodeURIComponent(credentialId)}`, { name: newPasskeyName }, { headers: { Authorization: `Bearer ${token}` } });
            setEditingPasskeyId(null);
            setNewPasskeyName('');
            fetchPasskeys();
        } catch (err) {
            setMessage({ type: 'error', text: t('Failed to rename passkey.') });
        }
    };

    const handleToggleForcePasswordless = (e) => { if (e.target.checked) setWarningOpen(true); else saveForcePasswordless(false); };
    const confirmForcePasswordless = () => { setWarningOpen(false); saveForcePasswordless(true); };
    const saveForcePasswordless = async (value) => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.put('/api/users/me', { force_passwordless: value }, { headers: { Authorization: `Bearer ${token}` } });
            setUser(prev => ({ ...prev, ...res.data.user }));
            setForcePasswordless(value);
            setMessage({ type: 'success', text: value ? t('Password login disabled. Passkey is now required.') : t('Password login re-enabled.') });
        } catch (err) {
            setMessage({ type: 'error', text: t('Failed to update settings.') });
        }
    };

    const handleNotificationToggle = async (field, value) => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.put('/api/users/me', { [field]: value }, { headers: { Authorization: `Bearer ${token}` } });
            setUser(prev => ({ ...prev, ...res.data.user }));
            if (field === 'notify_comment') setNotifyComment(value);
            if (field === 'notify_reply') setNotifyReply(value);
        } catch (err) { }
    };

    const handleLinkMiAuth = async () => {
        setMessage({ type: '', text: '' });
        const host = prompt('MiAuthで接続するMisskeyサーバーのホスト名を入力してください（例: misskey.io）');
        if (!host) return;
        setMiAuthLinkLoading(true);
        try {
            const token = localStorage.getItem('token');
            const startRes = await axios.post('/api/auth/miauth/link-start', { host }, { headers: { Authorization: `Bearer ${token}` } });
            window.open(startRes.data.auth_url, '_blank', 'noopener');

            let success = false;
            let lastError = null;
            for (let i = 0; i < 10; i++) {
                try {
                    await axios.post('/api/auth/miauth/link-verify', { host, session: startRes.data.session }, { headers: { Authorization: `Bearer ${token}` } });
                    success = true;
                    break;
                } catch (err) {
                    lastError = err;
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            }

            if (!success) {
                throw lastError || new Error('MiAuth link failed');
            }

            // Refresh user info
            const me = await axios.get('/api/users/me', { headers: { Authorization: `Bearer ${token}` } });
            setUser(me.data);
            setMessage({ type: 'success', text: 'MiAuthアカウントをリンクしました。' });
        } catch (err) {
            console.error('MiAuth link error:', err);
            if (err.response?.data?.message) {
                setMessage({ type: 'error', text: err.response.data.message });
            } else {
                setMessage({ type: 'error', text: 'MiAuth連携に失敗しました。' });
            }
        } finally {
            setMiAuthLinkLoading(false);
        }
    };

    const handleLinkNostr = async () => {
        setMessage({ type: '', text: '' });
        if (!window.nostr) {
            setMessage({ type: 'error', text: 'Nostr拡張（NIP-07）が見つかりません。ブラウザにインストールしてください。' });
            return;
        }
        setNostrLinkLoading(true);
        try {
            const token = localStorage.getItem('token');
            const pubkey = await window.nostr.getPublicKey();
            const challengeRes = await axios.post('/api/auth/nostr/link-challenge', { pubkey_hint: pubkey }, { headers: { Authorization: `Bearer ${token}` } });
            const { challenge_id, challenge } = challengeRes.data;

            const event = {
                kind: 27235,
                created_at: Math.floor(Date.now() / 1000),
                tags: [['challenge', challenge]],
                content: challenge,
                pubkey
            };
            const signedEvent = await window.nostr.signEvent(event);
            await axios.post('/api/auth/nostr/link-verify', { challenge_id, event: signedEvent }, { headers: { Authorization: `Bearer ${token}` } });

            setUser(prev => ({ ...prev, nostr_pubkey: pubkey }));
            setMessage({ type: 'success', text: 'Nostr pubkeyをリンクしました。' });
        } catch (err) {
            console.error('Nostr link error:', err);
            if (err.response?.data?.message) {
                setMessage({ type: 'error', text: err.response.data.message });
            } else {
                setMessage({ type: 'error', text: 'Nostr連携に失敗しました。' });
            }
        } finally {
            setNostrLinkLoading(false);
        }
    };

    return (
        <Container maxWidth="md" sx={{ mt: 4, mb: 8 }}>
            <Typography variant="h4" gutterBottom sx={{ mb: 4, fontWeight: 'bold' }}>{t('Settings')}</Typography>
            <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
                <Tabs
                    value={tabValue}
                    onChange={handleTabChange}
                    variant="scrollable"
                    scrollButtons="auto"
                    allowScrollButtonsMobile
                    sx={{
                        maxWidth: '100%',
                        '& .MuiTabs-scroller': { overflowX: 'auto' },
                        '& .MuiTabs-flexContainer': { flexWrap: { xs: 'wrap', sm: 'nowrap' } }
                    }}
                >
                    <Tab icon={<PersonIcon />} iconPosition="start" label={t('Profile')} />
                    <Tab icon={<SecurityIcon />} iconPosition="start" label={t('Security')} />
                    <Tab icon={<PrivacyTipIcon />} iconPosition="start" label={t('Privacy')} />
                    <Tab icon={<NotificationsIcon />} iconPosition="start" label={t('Notifications')} />
                    <Tab icon={<PaletteIcon />} iconPosition="start" label={t('Customization')} />
                    <Tab icon={<ColorLensIcon />} iconPosition="start" label={t('Portfolio')} />
                    <Tab icon={<ScienceIcon />} iconPosition="start" label={t('Experimental Features')} />
                </Tabs>
            </Box>

            {message.text && <Alert severity={message.type} sx={{ mb: 3 }}>{message.text}</Alert>}

            <Card sx={{
                background: (theme) => theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.4)' : 'rgba(255, 255, 255, 0.9)',
                backdropFilter: 'blur(10px)',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: '24px'
            }}>
                <CardContent sx={{ p: { xs: 2, md: 4 } }}>
                    {tabValue === 0 && (
                        <Box component="form" onSubmit={handleSaveProfile} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            {/* Banner & Icon Preview/Upload */}
                            <Box sx={{ position: 'relative', mb: 6 }}>
                                <Box sx={{
                                    width: '100%', height: '150px', borderRadius: 3, bgcolor: 'action.selected',
                                    backgroundImage: user?.banner_path ? `url(/api${user.banner_path})` : 'none',
                                    backgroundSize: 'cover', backgroundPosition: 'center',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', border: '1px solid', borderColor: 'divider'
                                }}>
                                    <Button component="label" variant="contained" size="small" startIcon={<PhotoIcon />} sx={{ bgcolor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(5px)', '&:hover': { bgcolor: 'rgba(0,0,0,0.8)' } }}>
                                        {t('Change Banner')}
                                        <input type="file" hidden accept="image/*" onChange={handleBannerUpload} />
                                    </Button>
                                </Box>
                                <Box sx={{
                                    position: 'absolute', bottom: -40, left: 20, width: 80, height: 80,
                                    borderRadius: '50%', border: '4px solid', borderColor: 'background.paper', bgcolor: 'primary.main',
                                    backgroundImage: user?.icon_path ? `url(/api${user.icon_path})` : 'none',
                                    backgroundSize: 'cover', backgroundPosition: 'center',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
                                }}>
                                    {!user?.icon_path && <Typography variant="h4" sx={{ fontWeight: 800, color: '#fff' }}>{user?.username?.charAt(0).toUpperCase()}</Typography>}
                                    <IconButton component="label" size="small" sx={{ position: 'absolute', bottom: 0, right: 0, bgcolor: 'secondary.main', color: 'background.default', '&:hover': { bgcolor: 'secondary.light' }, p: 0.5, border: '2px solid', borderColor: 'background.paper' }}>
                                        <CameraAltIcon sx={{ fontSize: 16 }} />
                                        <input type="file" hidden accept="image/*" onChange={handleIconUpload} />
                                    </IconButton>
                                </Box>
                            </Box>

                            <TextField label={t('Display Name')} name="display_name" value={profileData.display_name} onChange={(e) => setProfileData({ ...profileData, display_name: e.target.value })} fullWidth variant="outlined" placeholder={profileData.username} helperText={t('Used for display. If empty, username is used.')} />
                            <TextField
                                label={t('Username')}
                                name="username"
                                value={profileData.username}
                                fullWidth
                                variant="outlined"
                                disabled
                                helperText={t('Username cannot be changed as it is your permanent ID in the Federation.')}
                            />
                            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5, alignItems: { sm: 'center' } }}>
                                <TextField
                                    label={t('Fediverse ID')}
                                    value={fediverseAlias || ''}
                                    fullWidth
                                    variant="outlined"
                                    disabled
                                />
                                {fediverseAlias ? (
                                    <Button
                                        component={Link}
                                        to={`/users/${fediverseAlias}`}
                                        variant="outlined"
                                        sx={{ minWidth: 160 }}
                                    >
                                        {t('Open Fediverse Profile')}
                                    </Button>
                                ) : (
                                    <Button
                                        variant="contained"
                                        onClick={() => setFediverseDialogOpen(true)}
                                        sx={{ minWidth: 160 }}
                                    >
                                        {t('Set Fediverse ID')}
                                    </Button>
                                )}
                            </Box>
                            {needsMigration && (
                                <Box sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'warning.main', bgcolor: 'action.hover' }}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                                        {t('Federation ID Migration')}
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                                        {t('Your current user ID contains non-alphanumeric characters, which prevents Fediverse federation. Use this wizard to change to an alphanumeric ID.')}
                                    </Typography>
                                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                                        <TextField
                                            label={t('New User ID')}
                                            value={migrationId}
                                            onChange={(e) => setMigrationId(e.target.value)}
                                            placeholder="example123"
                                            error={Boolean(migrationError)}
                                            helperText={migrationError || t('User ID must be alphanumeric only.')}
                                            fullWidth
                                        />
                                        <Button
                                            variant="contained"
                                            onClick={handleMigrateUsername}
                                            disabled={migrationLoading}
                                            sx={{ minWidth: 160 }}
                                        >
                                            {migrationLoading ? t('Updating...') : t('Migrate User ID')}
                                        </Button>
                                    </Stack>
                                </Box>
                            )}
                            <TextField label={t('Bio')} name="bio" value={profileData.bio} onChange={(e) => setProfileData({ ...profileData, bio: e.target.value })} fullWidth multiline rows={4} placeholder={t('Tell us about yourself...')} variant="outlined" />
                            <Typography variant="h6" sx={{ mt: 2 }}>{t('Social Links')}</Typography>
                            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                                <TextField label={t('Twitter (X)')} name="twitter" value={profileData.twitter} onChange={(e) => setProfileData({ ...profileData, twitter: e.target.value })} variant="outlined" placeholder="@username" />
                                <TextField label={t('GitHub')} name="github" value={profileData.github} onChange={(e) => setProfileData({ ...profileData, github: e.target.value })} variant="outlined" placeholder="username" />
                                <TextField label={t('Website')} name="website" value={profileData.website} onChange={(e) => setProfileData({ ...profileData, website: e.target.value })} variant="outlined" placeholder="https://" fullWidth sx={{ gridColumn: '1 / -1' }} />
                            </Box>

                            <Typography variant="h6" sx={{ mt: 3 }}>Nostr 連携</Typography>
                            {user?.nostr_pubkey ? (
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                    <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
                                        連携中のpubkey: {user.nostr_pubkey}
                                    </Typography>
                                    <Button variant="outlined" size="small" onClick={handleLinkNostr} disabled={nostrLinkLoading}>
                                        {nostrLinkLoading ? '確認中...' : '別の鍵で更新'}
                                    </Button>
                                </Box>
                            ) : (
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                    <Typography variant="body2">未連携です。NIP-07拡張で署名して連携してください。</Typography>
                                    <Button variant="contained" size="small" onClick={handleLinkNostr} disabled={nostrLinkLoading}>
                                        {nostrLinkLoading ? '連携中...' : 'Nostrを連携'}
                                    </Button>
                                </Box>
                            )}

                            <Typography variant="h6" sx={{ mt: 3 }}>MiAuth 連携（Misskey）</Typography>
                            {user?.miauth_user_id ? (
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                    <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
                                        連携中: {user.miauth_host} / ユーザーID: {user.miauth_user_id}
                                    </Typography>
                                    <Button variant="outlined" size="small" onClick={handleLinkMiAuth} disabled={miAuthLinkLoading}>
                                        {miAuthLinkLoading ? '確認中...' : '別のアカウントで更新'}
                                    </Button>
                                </Box>
                            ) : (
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                    <Typography variant="body2">未連携です。MiAuthで承認すると紐付けされます。</Typography>
                                    <Button variant="contained" size="small" onClick={handleLinkMiAuth} disabled={miAuthLinkLoading}>
                                        {miAuthLinkLoading ? '連携中...' : 'MiAuthを連携'}
                                    </Button>
                                </Box>
                            )}
                            <Button type="submit" variant="contained" size="large" sx={{ mt: 2, alignSelf: 'flex-start' }}>{t('Save Profile')}</Button>
                        </Box>
                    )}

                    {tabValue === 1 && (
                        <Box component="form" onSubmit={handleSaveSecurity} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <TextField label={t('Email Address')} name="email" type="email" value={securityData.email} onChange={(e) => setSecurityData({ ...securityData, email: e.target.value })} fullWidth variant="outlined" />
                            <Box sx={{ mt: 2, p: 3, border: '1px solid', borderColor: 'divider', borderRadius: 3, bgcolor: 'action.hover' }}>
                                <Typography variant="h6" gutterBottom>{t('Change Password')}</Typography>
                                <Typography variant="caption" color="text.secondary" paragraph>{t('Leave specific fields blank to keep current password.')}</Typography>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                    <TextField label={t('New Password')} name="password" type="password" value={securityData.password} onChange={(e) => setSecurityData({ ...securityData, password: e.target.value })} fullWidth variant="outlined" />
                                    <TextField label={t('Confirm New Password')} name="confirmPassword" type="password" value={securityData.confirmPassword} onChange={(e) => setSecurityData({ ...securityData, confirmPassword: e.target.value })} fullWidth variant="outlined" />
                                </Box>
                            </Box>
                            <Button type="submit" variant="contained" color="warning" size="large" sx={{ mt: 2, alignSelf: 'flex-start', borderRadius: '12px' }}>{t('Update Security Settings')}</Button>

                            <Divider sx={{ my: 4 }} />

                            <Box sx={{ p: 3, border: '1px solid', borderColor: 'primary.main', borderRadius: 3, bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(129, 140, 248, 0.05)' : 'rgba(79, 70, 229, 0.05)' }}>
                                <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><FingerprintIcon /> {t('Passkeys')}</Typography>
                                <Typography variant="body2" color="text.secondary" paragraph>{t('Passkeys are a safer and easier replacement for passwords.')}</Typography>
                                <Button variant="outlined" onClick={handleRegisterPasskey} startIcon={<FingerprintIcon />} sx={{ borderRadius: '20px' }}>{t('Register a Passkey')}</Button>
                                {passkeys.length > 0 && (
                                    <>
                                        <Box sx={{ mt: 4, p: 2, border: '1px solid', borderColor: 'error.main', borderRadius: 2, bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(239, 68, 68, 0.05)' : 'rgba(211, 47, 47, 0.05)' }}>
                                            <FormControlLabel control={<Switch checked={forcePasswordless} onChange={handleToggleForcePasswordless} color="error" />} label={t('Force Passwordless Login')} />
                                        </Box>
                                        <Box sx={{ mt: 3 }}>
                                            <Typography variant="subtitle2" gutterBottom sx={{ opacity: 0.7 }}>{t('Registered Passkeys')}</Typography>
                                            <Stack spacing={1}>
                                                {passkeys.map((pk) => (
                                                    <Box key={pk.credential_id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, bgcolor: 'background.default', borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                                                        <Box sx={{ flex: 1, mr: 2 }}>
                                                            {editingPasskeyId === pk.credential_id ? (
                                                                <Box sx={{ display: 'flex', gap: 1 }}>
                                                                    <TextField size="small" value={newPasskeyName} onChange={(e) => setNewPasskeyName(e.target.value)} autoFocus onKeyPress={(e) => e.key === 'Enter' && handleRenamePasskey(pk.credential_id)} />
                                                                    <Button size="small" variant="contained" onClick={() => handleRenamePasskey(pk.credential_id)}>{t('Save')}</Button>
                                                                    <Button size="small" variant="text" onClick={() => setEditingPasskeyId(null)}>{t('Cancel')}</Button>
                                                                </Box>
                                                            ) : (
                                                                <Typography variant="body2" sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>{pk.name || t('Passkey')} <IconButton size="small" onClick={() => { setEditingPasskeyId(pk.credential_id); setNewPasskeyName(pk.name || ''); }}><EditIcon sx={{ fontSize: 16, opacity: 0.5 }} /></IconButton></Typography>
                                                            )}
                                                        </Box>
                                                        <IconButton size="small" color="error" onClick={() => handleDeletePasskey(pk.credential_id)} disabled={forcePasswordless && passkeys.length === 1}><DeleteIcon fontSize="small" /></IconButton>
                                                    </Box>
                                                ))}
                                            </Stack>
                                        </Box>
                                    </>
                                )}
                            </Box>

                            <Divider sx={{ my: 4 }} />

                            <Box sx={{ p: 3, border: '1px solid', borderColor: 'secondary.main', borderRadius: 3, bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(236, 72, 153, 0.06)' : 'rgba(236, 72, 153, 0.04)' }}>
                                <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><SecurityIcon /> {t('SAuth Clients')}</Typography>
                                <Typography variant="body2" color="text.secondary" paragraph>{t('Create client credentials to use SAuth from external apps.')}</Typography>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                    <TextField
                                        label={t('Client Name')}
                                        value={sauthForm.name}
                                        onChange={(e) => setSauthForm((prev) => ({ ...prev, name: e.target.value }))}
                                        fullWidth
                                        variant="outlined"
                                    />
                                    <TextField
                                        label={t('Redirect URIs')}
                                        value={sauthForm.redirectUris}
                                        onChange={(e) => setSauthForm((prev) => ({ ...prev, redirectUris: e.target.value }))}
                                        fullWidth
                                        variant="outlined"
                                        multiline
                                        rows={3}
                                        placeholder="https://example.com/callback"
                                        helperText={t('Enter one URI per line (or comma separated).')}
                                    />
                                    <Button type="button" variant="contained" disabled={sauthCreating} onClick={handleCreateSAuthClient} sx={{ alignSelf: 'flex-start' }}>
                                        {sauthCreating ? t('Creating...') : t('Create Client')}
                                    </Button>
                                </Box>
                                {sauthSecret && (
                                    <Box sx={{ mt: 3, p: 2, borderRadius: 2, border: '1px solid', borderColor: 'warning.main', bgcolor: 'action.hover' }}>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{t('Client Secret (shown once)')}</Typography>
                                        <Stack spacing={1} sx={{ mt: 1 }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                <Typography variant="caption" sx={{ minWidth: 90 }}>{t('Client ID')}</Typography>
                                                <Typography variant="body2" sx={{ wordBreak: 'break-all', flex: 1 }}>{sauthSecret.client_id}</Typography>
                                                <IconButton size="small" onClick={() => handleCopySAuthValue(sauthSecret.client_id)}>
                                                    <ContentCopyIcon fontSize="small" />
                                                </IconButton>
                                            </Box>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                <Typography variant="caption" sx={{ minWidth: 90 }}>{t('Client Secret')}</Typography>
                                                <Typography variant="body2" sx={{ wordBreak: 'break-all', flex: 1 }}>{sauthSecret.client_secret}</Typography>
                                                <IconButton size="small" onClick={() => handleCopySAuthValue(sauthSecret.client_secret)}>
                                                    <ContentCopyIcon fontSize="small" />
                                                </IconButton>
                                            </Box>
                                        </Stack>
                                    </Box>
                                )}
                                <Box sx={{ mt: 3 }}>
                                    <Typography variant="subtitle2" gutterBottom sx={{ opacity: 0.7 }}>{t('Your Clients')}</Typography>
                                    {sauthClients.length === 0 ? (
                                        <Typography variant="body2" color="text.secondary">{t('No clients yet.')}</Typography>
                                    ) : (
                                        <Stack spacing={1}>
                                            {sauthClients.map((client) => (
                                                <Box key={client.id || client.client_id} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.default' }}>
                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{client.name}</Typography>
                                                    <Typography variant="caption" color="text.secondary">{t('Client ID')}: {client.client_id}</Typography>
                                                    <Box sx={{ mt: 1 }}>
                                                        {(client.redirect_uris || []).map((uri) => (
                                                            <Chip key={uri} label={uri} size="small" sx={{ mr: 1, mb: 1 }} />
                                                        ))}
                                                    </Box>
                                                </Box>
                                            ))}
                                        </Stack>
                                    )}
                                </Box>
                            </Box>

                            <Divider sx={{ my: 4 }} />

                            <Box sx={{ mt: 2 }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                    <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><DevicesIcon /> {t('Logged-in Devices')}</Typography>
                                    {sessions.length > 1 && <Button size="small" color="error" onClick={handleRevokeAllOtherSessions}>{t('Log out all other devices')}</Button>}
                                </Box>
                                <Stack spacing={1.5}>
                                    {sessions.map((s) => (
                                        <Box key={s.id} sx={{ p: 2, bgcolor: 'background.default', borderRadius: 3, border: '1px solid', borderColor: s.is_current ? 'secondary.main' : 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <Box><Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}><Typography variant="body2" sx={{ fontWeight: 700 }}>{s.user_agent}</Typography>{s.is_current && <Typography variant="caption" sx={{ bgcolor: 'secondary.main', color: 'secondary.contrastText', px: 1, borderRadius: 1, fontWeight: 800, fontSize: '0.65rem' }}>{t('CURRENT')}</Typography>}</Box>
                                                <Typography variant="caption" color="text.secondary">IP: {s.ip_address} • {new Date(s.last_active).toLocaleString()}</Typography></Box>
                                            {!s.is_current && <Button size="small" variant="outlined" color="inherit" onClick={() => handleRevokeSession(s.id)} sx={{ borderRadius: '10px' }}>{t('Log out')}</Button>}
                                        </Box>
                                    ))}
                                </Stack>
                            </Box>
                        </Box>
                    )}

                    {tabValue === 3 && (
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <Typography variant="h6">{t('Push Notifications')}</Typography>
                            <Box sx={{ p: 3, border: '1px solid', borderColor: 'divider', borderRadius: 3, bgcolor: 'action.hover' }}><PushNotificationManager /></Box>
                            <Divider />
                            <Typography variant="h6">{t('Notification Types')}</Typography>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <FormControlLabel control={<Switch checked={notifyComment} onChange={(e) => handleNotificationToggle('notify_comment', e.target.checked)} />} label={t('New comments on your posts')} />
                                <FormControlLabel control={<Switch checked={notifyReply} onChange={(e) => handleNotificationToggle('notify_reply', e.target.checked)} />} label={t('Replies to your comments')} />
                            </Box>
                        </Box>
                    )}

                    {tabValue === 5 && (
                        <Box component="form" onSubmit={handleSavePortfolioSettings} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <Typography variant="h6">{t('Portfolio Display Settings')}</Typography>
                            <TextField label={t('Portfolio Title')} name="title" value={portfolioData.title} onChange={(e) => setPortfolioData({ ...portfolioData, title: e.target.value })} fullWidth variant="outlined" />
                            <TextField label={t('Portfolio Description')} name="description" value={portfolioData.description} onChange={(e) => setPortfolioData({ ...portfolioData, description: e.target.value })} fullWidth multiline rows={4} variant="outlined" helperText={t('Supports Markdown')} />
                            <Box><Typography variant="subtitle2" sx={{ mb: 1 }}>{t('Theme Color')}</Typography><input type="color" name="theme_color" value={portfolioData.theme_color} onChange={(e) => setPortfolioData({ ...portfolioData, theme_color: e.target.value })} style={{ width: '60px', height: '40px', border: 'none', borderRadius: '8px', cursor: 'pointer' }} /></Box>
                            <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 2, border: '1px solid', borderColor: 'divider' }}><Typography variant="body2" sx={{ mb: 0.5, opacity: 0.7 }}>{t('Public URL:')}</Typography><Link to={`/users/${user.username}/portfolio`} style={{ color: portfolioData.theme_color, fontWeight: 800, textDecoration: 'none' }}>{window.location.origin}/users/{user.username}/portfolio</Link></Box>
                            <Button type="submit" variant="contained" size="large" sx={{ borderRadius: '12px' }}>{t('Save Portfolio Settings')}</Button>
                            <Divider sx={{ my: 4 }} />

                            <Box sx={{ mb: 4 }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                    <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><ArticleIcon /> {t('Pages')}</Typography>
                                    <Button variant="outlined" startIcon={<AddIcon />} size="small" onClick={() => { setEditingPageId(null); setIsCreatingPage(true); }} sx={{ borderRadius: '20px' }}>
                                        {t('Create Page')}
                                    </Button>
                                </Box>

                                {(isCreatingPage || editingPageId) ? (
                                    <PortfolioPageEditor
                                        pageId={editingPageId}
                                        onSave={() => { setIsCreatingPage(false); setEditingPageId(null); fetchPortfolioSettings(); }}
                                        onCancel={() => { setIsCreatingPage(false); setEditingPageId(null); }}
                                    />
                                ) : (
                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                                        {portfolioPages.length === 0 ? (
                                            <Typography variant="body2" sx={{ opacity: 0.5, py: 4, textAlign: 'center', border: '1px dashed', borderColor: 'divider', borderRadius: 3 }}>{t('No pages created yet.')}</Typography>
                                        ) : (
                                            portfolioPages.map((page) => (
                                                <Box key={page.id} sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: 'background.default', borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
                                                    <Box sx={{ flex: 1 }}>
                                                        <Typography
                                                            component={Link}
                                                            to={`/portfolio/pages/${page.id}`}
                                                            variant="body2"
                                                            sx={{ fontWeight: 700, color: 'primary.main', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
                                                        >
                                                            {page.title}
                                                        </Typography>
                                                        <Typography variant="caption" sx={{ opacity: 0.6, display: 'block' }}>
                                                            {new Date(page.createdAt).toLocaleDateString()} • {t('Template')}: {t(page.template_id.charAt(0).toUpperCase() + page.template_id.slice(1))}
                                                        </Typography>
                                                    </Box>
                                                    <Box sx={{ display: 'flex', gap: 1 }}>
                                                        <IconButton size="small" onClick={() => setEditingPageId(page.id)} sx={{ bgcolor: 'action.hover' }}><EditIcon fontSize="small" /></IconButton>
                                                        <IconButton size="small" color="error" onClick={() => handleDeletePage(page.id)} sx={{ bgcolor: 'action.hover' }}><DeleteIcon fontSize="small" /></IconButton>
                                                    </Box>
                                                </Box>
                                            ))
                                        )}
                                    </Box>
                                )}
                            </Box>

                            <Divider sx={{ my: 4 }} />

                            <Box><Typography variant="h6" gutterBottom><ListIcon /> {t('Manage Featured Works')}</Typography>
                                <Box sx={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid', borderColor: 'divider', borderRadius: 3, bgcolor: 'background.default' }}>
                                    {myPosts.map((p) => (
                                        <Box key={p.id} sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 2, borderBottom: '1px solid', borderColor: 'divider', '&:last-child': { borderBottom: 'none' } }}>
                                            {p.thumbnail_path ? <Avatar variant="rounded" src={`/api${p.thumbnail_path}`} sx={{ width: 44, height: 44, borderRadius: 2 }} /> : <Avatar variant="rounded" sx={{ width: 44, height: 44, borderRadius: 2 }}>{p.type === 'music' ? '♪' : 'T'}</Avatar>}
                                            <Box sx={{ flex: 1, overflow: 'hidden' }}><Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>{p.title || t('Untitled')}</Typography><Typography variant="caption" sx={{ opacity: 0.5 }}>{new Date(p.createdAt).toLocaleDateString()}</Typography></Box>
                                            <IconButton onClick={() => togglePortfolioItem(p.id)} color={portfolioItemIds.has(p.id) ? "secondary" : "inherit"} sx={{ bgcolor: 'action.hover' }}>{portfolioItemIds.has(p.id) ? <StarIcon /> : <StarBorderIcon />}</IconButton>
                                        </Box>
                                    ))}
                                </Box>
                            </Box>
                        </Box>
                    )}

                    {tabValue === 4 && (
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <Typography variant="h6">{t('Appearance Settings')}</Typography>
                            <Typography variant="body2" sx={{ opacity: 0.7, mb: 2 }}>{t('Choose your preferred theme for Space.')}</Typography>

                            <Stack spacing={2}>
                                {[
                                    { id: 'system', name: t('System Default'), icon: <DevicesIcon /> },
                                    { id: 'light', name: t('Light Mode'), icon: <PaletteIcon /> },
                                    { id: 'dark', name: t('Dark Mode'), icon: <ColorLensIcon /> },
                                    { id: 'kawaii', name: t('Kawaii Mode'), icon: <FavoriteIcon /> },
                                    { id: 'cool', name: t('Cool Mode'), icon: <AcUnitIcon /> },
                                    { id: 'illumination', name: t('Illumination Mode'), icon: <AutoAwesomeIcon /> }
                                ].map((mode) => (
                                    <Paper
                                        key={mode.id}
                                        onClick={() => {
                                            setThemeMode(mode.id);
                                            localStorage.setItem('theme_mode', mode.id);
                                        }}
                                        sx={{
                                            p: 2,
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            bgcolor: themeMode === mode.id ? 'primary.main' : 'background.paper',
                                            color: themeMode === mode.id ? 'primary.contrastText' : 'text.primary',
                                            border: '1px solid',
                                            borderColor: themeMode === mode.id ? 'primary.main' : 'divider',
                                            borderRadius: '16px',
                                            transition: 'all 0.2s ease',
                                            opacity: themeMode === mode.id ? 1 : 0.8,
                                            '&:hover': {
                                                opacity: 1,
                                                borderColor: 'primary.main',
                                                transform: 'translateY(-2px)'
                                            }
                                        }}
                                    >
                                        <Stack direction="row" spacing={2} alignItems="center">
                                            <Box sx={{ display: 'flex', color: 'inherit' }}>{mode.icon}</Box>
                                            <Typography sx={{ fontWeight: 700 }}>{mode.name}</Typography>
                                        </Stack>
                                        {themeMode === mode.id && <Chip label="Active" size="small" sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'inherit', fontWeight: 800 }} />}
                                    </Paper>
                                ))}
                            </Stack>

                            <Divider sx={{ opacity: 0.2 }} />

                            <Paper sx={{ p: 2.5, borderRadius: 3, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
                                <Stack spacing={2}>
                                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                                        <Box>
                                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{t('Theme Schedule')}</Typography>
                                            <Typography variant="body2" sx={{ opacity: 0.7 }}>{t('Apply a theme within a time range, and another theme outside it.')}</Typography>
                                        </Box>
                                        <Switch
                                            checked={themeSchedule.enabled}
                                            onChange={(e) => saveThemeSchedule({ ...themeSchedule, enabled: e.target.checked })}
                                        />
                                    </Stack>

                                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                                        <TextField
                                            label={t('Start Time')}
                                            type="time"
                                            value={themeSchedule.start}
                                            onChange={(e) => saveThemeSchedule({ ...themeSchedule, start: e.target.value })}
                                            disabled={!themeSchedule.enabled}
                                            InputLabelProps={{ shrink: true }}
                                            inputProps={{ step: 300 }}
                                            fullWidth
                                        />
                                        <TextField
                                            label={t('End Time')}
                                            type="time"
                                            value={themeSchedule.end}
                                            onChange={(e) => saveThemeSchedule({ ...themeSchedule, end: e.target.value })}
                                            disabled={!themeSchedule.enabled}
                                            InputLabelProps={{ shrink: true }}
                                            inputProps={{ step: 300 }}
                                            fullWidth
                                        />
                                    </Stack>

                                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                                        <TextField
                                            select
                                            label={t('Scheduled Theme')}
                                            value={themeSchedule.theme}
                                            onChange={(e) => saveThemeSchedule({ ...themeSchedule, theme: e.target.value })}
                                            disabled={!themeSchedule.enabled}
                                            fullWidth
                                        >
                                            {scheduleThemeOptions.map((option) => (
                                                <MenuItem key={option.id} value={option.id}>
                                                    {option.label}
                                                </MenuItem>
                                            ))}
                                        </TextField>
                                        <TextField
                                            select
                                            label={t('Fallback Theme')}
                                            value={themeSchedule.fallback}
                                            onChange={(e) => saveThemeSchedule({ ...themeSchedule, fallback: e.target.value })}
                                            disabled={!themeSchedule.enabled}
                                            fullWidth
                                        >
                                            {scheduleThemeOptions.map((option) => (
                                                <MenuItem key={option.id} value={option.id}>
                                                    {option.label}
                                                </MenuItem>
                                            ))}
                                        </TextField>
                                    </Stack>
                                </Stack>
                            </Paper>

                        </Box>
                    )}

                    {tabValue === 2 && (
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <Box><Typography variant="h6" gutterBottom>{t('Data Portability')}</Typography><Typography variant="body2" color="text.secondary" paragraph>{t('Download all your personal data in JSON format.')}</Typography><Button variant="outlined" startIcon={<DownloadIcon />} onClick={handleDownloadData}>{t('Download My Data')}</Button></Box>
                            <Divider sx={{ opacity: 0.1 }} />
                            <Box><Typography variant="h6" color="error.main" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><WarningAmberIcon /> {t('Danger Zone')}</Typography><Button variant="contained" color="error" startIcon={<DeleteIcon />} onClick={() => setDeleteOpen(true)}>{t('Delete Account')}</Button></Box>
                        </Box>
                    )}

                    {tabValue === 6 && (
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <Stack direction="row" spacing={1} alignItems="center">
                                <ScienceIcon />
                                <Typography variant="h6" sx={{ fontWeight: 700 }}>{t('Experimental Features')}</Typography>
                            </Stack>
                            <Alert severity="warning" sx={{ borderRadius: 2 }}>
                                {t('Experimental features may cause unexpected issues. If that happens, clearing your cache will disable them. Please report findings via a post.')}
                            </Alert>
                            <Paper sx={{ p: 2.5, borderRadius: 3, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
                                <Stack spacing={2}>
                                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                                        <Box>
                                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('Disable Gallery View')}</Typography>
                                            <Typography variant="caption" sx={{ opacity: 0.7 }}>{t('Hide the gallery view and force timeline mode.')}</Typography>
                                        </Box>
                                        <Switch
                                            checked={experimentalFeatures.disableGalleryView}
                                            onChange={(e) => saveExperimentalFeatures({ ...experimentalFeatures, disableGalleryView: e.target.checked })}
                                        />
                                    </Stack>
                                    <Divider sx={{ opacity: 0.2 }} />
                                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                                        <Box>
                                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('Recommended Timeline')}</Typography>
                                            <Typography variant="caption" sx={{ opacity: 0.7 }}>{t('Enable the experimental recommended timeline tab.')}</Typography>
                                        </Box>
                                        <Switch
                                            checked={experimentalFeatures.enableRecommendedTimeline}
                                            onChange={(e) => saveExperimentalFeatures({ ...experimentalFeatures, enableRecommendedTimeline: e.target.checked })}
                                        />
                                    </Stack>
                                    <Divider sx={{ opacity: 0.2 }} />
                                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                                        <Box>
                                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('Enable Mute')}</Typography>
                                            <Typography variant="caption" sx={{ opacity: 0.7 }}>{t('Show mute controls on user profiles.')}</Typography>
                                        </Box>
                                        <Switch
                                            checked={experimentalFeatures.enableMute}
                                            onChange={(e) => saveExperimentalFeatures({ ...experimentalFeatures, enableMute: e.target.checked })}
                                        />
                                    </Stack>
                                    <Divider sx={{ opacity: 0.2 }} />
                                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                                        <Box>
                                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('Federation Timeline')}</Typography>
                                            <Typography variant="caption" sx={{ opacity: 0.7 }}>{t('Enable the federation timeline tab.')}</Typography>
                                        </Box>
                                        <Switch
                                            checked={experimentalFeatures.enableFederationTimeline}
                                            onChange={(e) => saveExperimentalFeatures({ ...experimentalFeatures, enableFederationTimeline: e.target.checked })}
                                        />
                                    </Stack>
                                    <Divider sx={{ opacity: 0.2 }} />
                                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                                        <Box>
                                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('Post Motion')}</Typography>
                                            <Typography variant="caption" sx={{ opacity: 0.7 }}>{t('Animate new and deleted posts with a slide-in effect.')}</Typography>
                                        </Box>
                                        <Switch
                                            checked={experimentalFeatures.enablePostMotion}
                                            onChange={(e) => saveExperimentalFeatures({ ...experimentalFeatures, enablePostMotion: e.target.checked })}
                                        />
                                    </Stack>
                                    <Divider sx={{ opacity: 0.2 }} />
                                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                                        <Box>
                                            <Typography variant="body2" sx={{ fontWeight: 600, color: 'error.main' }}>⚠️ {t('Real-time Live Typing')}</Typography>
                                            <Typography variant="caption" sx={{ opacity: 0.7 }}>{t('Broadcast your keystrokes in real-time. Visible only to others who enabled this.')}</Typography>
                                        </Box>
                                        <Switch
                                            checked={experimentalFeatures.enableLiveTyping}
                                            onChange={(e) => {
                                                if (e.target.checked) setLiveTypingWarningOpen(true);
                                                else saveExperimentalFeatures({ ...experimentalFeatures, enableLiveTyping: false });
                                            }}
                                        />
                                    </Stack>
                                </Stack>
                            </Paper>
                        </Box>
                    )}
                </CardContent>
            </Card>

            <Dialog open={warningOpen} onClose={() => setWarningOpen(false)}><DialogTitle>⚠️ {t('Warning: Force Passwordless')}</DialogTitle><DialogContent><DialogContentText>{t('By enabling this option, you will MUST use one of your registered Passkeys.')}<br /><br /><strong>{t('CRITICAL: Risk of lockout.')}</strong></DialogContentText></DialogContent><DialogActions><Button onClick={() => setWarningOpen(false)}>{t('Cancel')}</Button><Button onClick={confirmForcePasswordless} color="error">{t('Enable Anyway')}</Button></DialogActions></Dialog>
            <Dialog open={liveTypingWarningOpen} onClose={() => setLiveTypingWarningOpen(false)}>
                <DialogTitle>⚠️ {t('Privacy Warning')}</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {t('This feature will broadcast your text inputs in REAL-TIME to other users who have also enabled this feature.')}
                        <br /><br />
                        <strong>{t('Your unfinished text will be visible before you press post.')}</strong>
                        <br />
                        {t('Please do not type sensitive information clearly.')}
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setLiveTypingWarningOpen(false)}>{t('Cancel')}</Button>
                    <Button onClick={() => {
                        setLiveTypingWarningOpen(false);
                        saveExperimentalFeatures({ ...experimentalFeatures, enableLiveTyping: true });
                    }} color="error">{t('I Understand & Enable')}</Button>
                </DialogActions>
            </Dialog>
            <Dialog open={deleteDialogOpen} onClose={() => setDeleteOpen(false)}>
                <DialogTitle>{t('Final Confirmation')}</DialogTitle>
                <DialogContent>
                    <DialogContentText>{t('Are you absolutely sure?')}</DialogContentText>
                    <TextField
                        margin="normal"
                        fullWidth
                        type="password"
                        label={t('Password')}
                        value={deletePassword}
                        onChange={(e) => {
                            setDeletePassword(e.target.value);
                            setDeleteError('');
                        }}
                        error={Boolean(deleteError)}
                        helperText={deleteError || ' '}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => {
                        setDeleteOpen(false);
                        setDeletePassword('');
                        setDeleteError('');
                    }}>{t('Cancel')}</Button>
                    <Button onClick={handleDeleteAccount} color="error">{t('Yes, Delete Everything')}</Button>
                </DialogActions>
            </Dialog>
            <FediverseAliasDialog
                open={fediverseDialogOpen}
                onClose={(saved) => {
                    setFediverseDialogOpen(false);
                    if (saved) {
                        fetchFediverseAlias();
                    }
                }}
            />
        </Container>
    );
};

export default Settings;
