import React, { useState, useEffect, useMemo } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { AppBar, Toolbar, Typography, Button, Box, ThemeProvider, createTheme, CssBaseline, IconButton, Menu, MenuItem, CircularProgress, Divider, Badge, Avatar, Stack, useMediaQuery, Dialog, DialogContent, DialogActions, useTheme } from '@mui/material';
import {
  AccountCircle,
  Notifications as NotificationsIcon,
  Shuffle as ShuffleIcon,
  Announcement as AnnouncementIcon,
  HelpOutline as HelpOutlineIcon,
  CardMembership as CardMembershipIcon,
  GraphicEq as VoiceIcon,
  Menu as MenuIcon
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import axios from 'axios';

// Contexts
import { PlayerProvider } from './contexts/PlayerContext';

// Components
import GlobalPlayer from './components/GlobalPlayer';
import Register from './components/Register';
import Login from './components/Login';
import Home from './components/Home';
import CreatePost from './components/CreatePost';
import Settings from './components/Settings';
import PostDetail from './components/PostDetail';
import AdminDashboard from './components/AdminDashboard';
import Terms from './components/Terms';
import Privacy from './components/Privacy';
import UserProfile from './components/UserProfile';
import Notifications from './components/Notifications';
import Mix from './components/Mix';
import Portfolio from './components/Portfolio';
import PortfolioPageViewer from './components/PortfolioPageViewer';
import NewsDialog from './components/NewsDialog';
import Passport from './components/Passport';
import Help from './components/Help';
import Cloud from './components/Cloud';
import ZSCoin from './components/ZSCoin';
import Search from './components/Search';
import NovelViewer from './components/NovelViewer';
import VoiceLounge from './components/VoiceLounge';
import Sidebar from './components/Sidebar';
import LogoutConfirmDialog from './components/LogoutConfirmDialog';
import Constellations from './components/Constellations';
import ConstellationView from './components/ConstellationView';
import AILab from './components/AILab';
import Licenses from './components/Licenses';
import AccountBattle from './components/AccountBattle';
import Gacha from './components/Gacha';
import FederationProfile from './components/FederationProfile';
import ReportDetail from './components/ReportDetail';
import PoroMode from './components/PoroMode';
import TVSchedule from './components/TVSchedule';
import TVProgramDetail from './components/TVProgramDetail';
import TVHome from './components/TVHome';
import Maintenance from './components/Maintenance';
import FediverseAliasDialog from './components/FediverseAliasDialog';
import LiveSeismic from './components/LiveSeismic';
import SAuthConsent from './components/SAuthConsent';


const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#818cf8' },
    secondary: { main: '#2dd4bf' },
    background: { default: '#0f172a', paper: '#1e293b' },
  },
  typography: {
    fontFamily: '"Inter", "Noto Sans JP", sans-serif',
    button: { textTransform: 'none', fontWeight: 600 },
  },
});

const lightTheme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#6366f1' },
    secondary: { main: '#14b8a6' },
    background: { default: '#ffffff', paper: '#f8fafc' },
    text: { primary: '#0f172a', secondary: '#64748b' }
  },
  typography: {
    fontFamily: '"Inter", "Noto Sans JP", sans-serif',
    button: { textTransform: 'none', fontWeight: 600 },
  },
});

const kawaiiTheme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#f472b6' },
    secondary: { main: '#fbbf24' },
    background: { default: '#fff7fb', paper: 'rgba(255, 255, 255, 0.85)' },
    text: { primary: '#4a2c3a', secondary: '#9a6b7d' }
  },
  typography: {
    fontFamily: '"Inter", "Noto Sans JP", sans-serif',
    button: { textTransform: 'none', fontWeight: 600 },
  },
});

const coolTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#38bdf8' },
    secondary: { main: '#a5b4fc' },
    background: { default: '#0b1221', paper: 'rgba(15, 23, 42, 0.9)' },
    text: { primary: '#e2e8f0', secondary: '#94a3b8' }
  },
  typography: {
    fontFamily: '"Inter", "Noto Sans JP", sans-serif',
    button: { textTransform: 'none', fontWeight: 600 },
  },
});

const illuminationTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#fbbf24' },
    secondary: { main: '#38bdf8' },
    background: { default: '#070b14', paper: 'rgba(12, 18, 32, 0.92)' },
    text: { primary: '#e2e8f0', secondary: '#94a3b8' }
  },
  typography: {
    fontFamily: '"Inter", "Noto Sans JP", sans-serif',
    button: { textTransform: 'none', fontWeight: 600 },
  },
});

const readThemeSchedule = () => ({
  enabled: localStorage.getItem('theme_schedule_enabled') === 'true',
  start: localStorage.getItem('theme_schedule_start') || '18:00',
  end: localStorage.getItem('theme_schedule_end') || '06:00',
  theme: localStorage.getItem('theme_schedule_theme') || 'illumination',
  fallback: localStorage.getItem('theme_schedule_fallback') || 'light'
});

const parseTimeToMinutes = (value) => {
  if (!value || typeof value !== 'string') return null;
  const [hours, minutes] = value.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
};

const NEW_YEAR_PROMO_START = new Date(2026, 0, 1, 0, 0, 0, 0);
const NEW_YEAR_PROMO_END = new Date(2026, 0, 3, 23, 59, 59, 999);
const NEW_YEAR_PROMO_KEY = 'new_year_2026_first_open_seen';

const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  if (!token) return <Navigate to="/login" replace />;
  return children;
};

function AppContent({ themeMode, activeThemeMode, setThemeMode }) {
  const { t } = useTranslation();
  const location = useLocation();
  const isPortfolioPage = location.pathname.includes('/portfolio');
  const isHelpPage = location.pathname.startsWith('/help');
  const theme = useTheme();

  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [anchorEl, setAnchorEl] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [newsOpen, setNewsOpen] = useState(false);
  const [hasNewNews, setHasNewNews] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [newYearOpen, setNewYearOpen] = useState(false);
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [maintenanceLoading, setMaintenanceLoading] = useState(true);
  const [fediverseDialogOpen, setFediverseDialogOpen] = useState(false);

  const handleSidebarOpen = () => setMobileSidebarOpen(true);
  const handleSidebarClose = () => setMobileSidebarOpen(false);

  useEffect(() => {
    const now = new Date();
    if (now >= NEW_YEAR_PROMO_START && now <= NEW_YEAR_PROMO_END) {
      const hasSeen = localStorage.getItem(NEW_YEAR_PROMO_KEY);
      if (!hasSeen) {
        localStorage.setItem(NEW_YEAR_PROMO_KEY, now.toISOString());
        setNewYearOpen(true);
      }
    }
  }, []);

  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    if (storedToken) {
      axios.get('/api/users/me', {
        headers: { Authorization: `Bearer ${storedToken}` }
      }).then(res => {
        setUser(res.data);
        fetchUnreadCount(storedToken);
        checkNewNews();
      }).catch(() => {
        localStorage.removeItem('token');
        setToken(null);
      }).finally(() => {
        setLoading(false);
      });
    } else {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    setFediverseDialogOpen(false);
  }, []);

  useEffect(() => {
    let active = true;
    const fetchMaintenance = async () => {
      try {
        const res = await axios.get('/api/maintenance');
        if (active) {
          setMaintenanceEnabled(!!res.data?.enabled);
        }
      } catch (e) {
        if (active) setMaintenanceEnabled(false);
      } finally {
        if (active) setMaintenanceLoading(false);
      }
    };
    fetchMaintenance();
    const interval = setInterval(fetchMaintenance, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const checkNewNews = async () => {
    try {
      const res = await axios.get('/api/news');
      if (res.data[0]) {
        const lastSeen = localStorage.getItem('last_seen_news_at');
        if (!lastSeen || new Date(res.data[0].createdAt) > new Date(lastSeen)) setHasNewNews(true);
      }
    } catch (e) { }
  };

  const fetchUnreadCount = async (storedToken) => {
    try {
      const res = await axios.get('/api/notifications/unread-count', {
        headers: { Authorization: `Bearer ${storedToken}` }
      });
      setUnreadCount(res.data.count);
    } catch (e) { }
  };

  const handleLogout = () => {
    setLogoutDialogOpen(true);
  };

  const confirmLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    window.location.href = '/login';
  };

  const handleNewsOpen = () => {
    setNewsOpen(true);
    setHasNewNews(false);
    localStorage.setItem('last_seen_news_at', new Date().toISOString());
  };

  const isAdminUser = user?.role === 'admin' || user?.roles?.some(r => r.name === 'admin');

  if (loading || maintenanceLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', bgcolor: theme.palette.background.default }}>
        <CircularProgress />
      </Box>
    );
  }

  if (maintenanceEnabled && !isAdminUser) {
    return <Maintenance />;
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', position: 'relative', overflow: 'visible' }}>
      {activeThemeMode === 'kawaii' && (
        <Box
          aria-hidden
          sx={{
            position: 'fixed',
            inset: 0,
            zIndex: 0,
            pointerEvents: 'none',
            overflow: 'hidden',
            '@keyframes kawaiiFloatOne': {
              '0%': { transform: 'translate(-10%, -10%)' },
              '50%': { transform: 'translate(8%, 14%)' },
              '100%': { transform: 'translate(-10%, -10%)' }
            },
            '@keyframes kawaiiFloatTwo': {
              '0%': { transform: 'translate(10%, 0%)' },
              '50%': { transform: 'translate(-6%, -12%)' },
              '100%': { transform: 'translate(10%, 0%)' }
            },
            '@keyframes kawaiiFloatThree': {
              '0%': { transform: 'translate(0%, 8%)' },
              '50%': { transform: 'translate(12%, -6%)' },
              '100%': { transform: 'translate(0%, 8%)' }
            },
            '@keyframes kawaiiFloatFour': {
              '0%': { transform: 'translate(-4%, 6%)' },
              '50%': { transform: 'translate(6%, -10%)' },
              '100%': { transform: 'translate(-4%, 6%)' }
            }
          }}
        >
          <Box sx={{
            position: 'absolute',
            width: { xs: 220, md: 320 },
            height: { xs: 220, md: 320 },
            borderRadius: '50%',
            top: '-60px',
            left: '-40px',
            background: 'rgba(255, 182, 193, 0.55)',
            boxShadow: '0 25px 70px rgba(255, 182, 193, 0.45)',
            border: '1px solid rgba(255, 255, 255, 0.6)',
            backdropFilter: 'blur(18px)',
            animation: 'kawaiiFloatOne 26s ease-in-out infinite'
          }} />
          <Box sx={{
            position: 'absolute',
            width: { xs: 200, md: 280 },
            height: { xs: 200, md: 280 },
            borderRadius: '50%',
            top: '12%',
            right: '-60px',
            background: 'rgba(255, 240, 130, 0.55)',
            boxShadow: '0 25px 70px rgba(255, 240, 130, 0.4)',
            border: '1px solid rgba(255, 255, 255, 0.55)',
            backdropFilter: 'blur(18px)',
            animation: 'kawaiiFloatTwo 30s ease-in-out infinite'
          }} />
          <Box sx={{
            position: 'absolute',
            width: { xs: 240, md: 360 },
            height: { xs: 240, md: 360 },
            borderRadius: '50%',
            bottom: '-80px',
            left: '18%',
            background: 'rgba(186, 230, 253, 0.55)',
            boxShadow: '0 30px 80px rgba(186, 230, 253, 0.45)',
            border: '1px solid rgba(255, 255, 255, 0.6)',
            backdropFilter: 'blur(18px)',
            animation: 'kawaiiFloatThree 34s ease-in-out infinite'
          }} />
          <Box sx={{
            position: 'absolute',
            width: { xs: 180, md: 260 },
            height: { xs: 180, md: 260 },
            borderRadius: '50%',
            bottom: '8%',
            right: '12%',
            background: 'rgba(196, 181, 253, 0.5)',
            boxShadow: '0 25px 70px rgba(196, 181, 253, 0.45)',
            border: '1px solid rgba(255, 255, 255, 0.55)',
            backdropFilter: 'blur(18px)',
            animation: 'kawaiiFloatFour 28s ease-in-out infinite'
          }} />
        </Box>
      )}
      {activeThemeMode === 'cool' && (
        <Box
          aria-hidden
          sx={{
            position: 'fixed',
            inset: 0,
            zIndex: 0,
            pointerEvents: 'none',
            overflow: 'hidden',
            '@keyframes coolFloatOne': {
              '0%': { transform: 'translate(-6%, -4%)' },
              '50%': { transform: 'translate(8%, 6%)' },
              '100%': { transform: 'translate(-6%, -4%)' }
            },
            '@keyframes coolFloatTwo': {
              '0%': { transform: 'translate(6%, 2%)' },
              '50%': { transform: 'translate(-8%, -6%)' },
              '100%': { transform: 'translate(6%, 2%)' }
            }
          }}
        >
          <Box sx={{
            position: 'absolute',
            width: { xs: 260, md: 420 },
            height: { xs: 260, md: 420 },
            borderRadius: '50%',
            top: '-80px',
            left: '-60px',
            background: 'rgba(56, 189, 248, 0.35)',
            boxShadow: '0 30px 90px rgba(14, 116, 144, 0.45)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            backdropFilter: 'blur(20px)',
            animation: 'coolFloatOne 36s ease-in-out infinite'
          }} />
          <Box sx={{
            position: 'absolute',
            width: { xs: 240, md: 360 },
            height: { xs: 240, md: 360 },
            borderRadius: '50%',
            bottom: '-100px',
            right: '-40px',
            background: 'rgba(165, 180, 252, 0.35)',
            boxShadow: '0 30px 90px rgba(59, 130, 246, 0.35)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            backdropFilter: 'blur(20px)',
            animation: 'coolFloatTwo 40s ease-in-out infinite'
          }} />
        </Box>
      )}
      {activeThemeMode === 'illumination' && (
        <Box
          aria-hidden
          sx={{
            position: 'fixed',
            inset: 0,
            zIndex: 0,
            pointerEvents: 'none',
            overflow: 'hidden',
            '@keyframes illuminationDriftOne': {
              '0%': { transform: 'translate(-8%, -4%)' },
              '50%': { transform: 'translate(6%, 8%)' },
              '100%': { transform: 'translate(-8%, -4%)' }
            },
            '@keyframes illuminationDriftTwo': {
              '0%': { transform: 'translate(6%, 2%)' },
              '50%': { transform: 'translate(-10%, -6%)' },
              '100%': { transform: 'translate(6%, 2%)' }
            },
            '@keyframes illuminationPulse': {
              '0%': { opacity: 0.55 },
              '50%': { opacity: 0.9 },
              '100%': { opacity: 0.55 }
            }
          }}
        >
          <Box sx={{
            position: 'absolute',
            inset: 0,
            backgroundImage: 'radial-gradient(circle at 20% 15%, rgba(251, 191, 36, 0.35), transparent 45%), radial-gradient(circle at 80% 20%, rgba(56, 189, 248, 0.3), transparent 48%), radial-gradient(circle at 40% 80%, rgba(244, 114, 182, 0.28), transparent 50%)',
            filter: 'blur(6px)',
            opacity: 0.8
          }} />
          <Box sx={{
            position: 'absolute',
            width: { xs: 260, md: 420 },
            height: { xs: 260, md: 420 },
            borderRadius: '50%',
            top: '-90px',
            left: '-60px',
            background: 'rgba(251, 191, 36, 0.28)',
            boxShadow: '0 35px 110px rgba(251, 191, 36, 0.35)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            backdropFilter: 'blur(24px)',
            animation: 'illuminationDriftOne 46s ease-in-out infinite'
          }} />
          <Box sx={{
            position: 'absolute',
            width: { xs: 220, md: 340 },
            height: { xs: 220, md: 340 },
            borderRadius: '50%',
            bottom: '-100px',
            right: '-40px',
            background: 'rgba(56, 189, 248, 0.25)',
            boxShadow: '0 30px 90px rgba(14, 116, 144, 0.35)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            backdropFilter: 'blur(24px)',
            animation: 'illuminationDriftTwo 52s ease-in-out infinite'
          }} />
          <Box sx={{
            position: 'absolute',
            width: { xs: 140, md: 200 },
            height: { xs: 140, md: 200 },
            borderRadius: '50%',
            top: '35%',
            right: '20%',
            background: 'rgba(248, 250, 252, 0.16)',
            boxShadow: '0 24px 60px rgba(148, 163, 184, 0.35)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            backdropFilter: 'blur(18px)',
            animation: 'illuminationPulse 18s ease-in-out infinite'
          }} />
        </Box>
      )}
      <Box sx={{ position: 'relative', zIndex: 1, display: 'flex', minHeight: '100vh', width: '100%' }}>
      {/* PC & Mobile Sidebar */}
      {!isPortfolioPage && (
        <Sidebar
          user={user}
          unreadCount={unreadCount}
          hasNewNews={hasNewNews}
          onLogout={handleLogout}
          handleNewsOpen={handleNewsOpen}
          mobileOpen={mobileSidebarOpen}
          onOpen={handleSidebarOpen}
          onClose={handleSidebarClose}
        />
      )}

      {/* Main Content Area */}
      <Box sx={{
        flexGrow: 1,
        ml: !isPortfolioPage ? { xs: 0, md: '280px' } : 0,
        display: 'flex',
        flexDirection: 'column',
        width: '100%'
      }}>
        {!isPortfolioPage && (
          <AppBar position="sticky" sx={{
            display: { xs: 'flex', md: 'none' }, // モバイルのみ表示
            background: theme.palette.mode === 'dark' ? 'rgba(15, 23, 42, 0.6)' : 'rgba(255, 255, 255, 0.7)',
            backdropFilter: 'blur(12px)',
            borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
            zIndex: 1100,
            color: 'text.primary'
          }}>
            <Toolbar>
              <IconButton
                color="inherit"
                aria-label="open drawer"
                edge="start"
                onClick={handleSidebarOpen}
                sx={{ mr: 2 }}
              >
                <MenuIcon />
              </IconButton>
              <Typography
                variant="h6"
                component="div"
                sx={{
                  flexGrow: 1,
                  fontWeight: 900
                }}
              >
                <Link to="/" onClick={() => sessionStorage.setItem('home_fresh_visit', 'true')} style={{ textDecoration: 'none', color: 'inherit' }}>Rumi Space</Link>
              </Typography>
              {token ? (
                <>
                  <IconButton size="large" onClick={(e) => setAnchorEl(e.currentTarget)} color="inherit">
                    {user?.icon_path ? <Avatar src={`/api${user.icon_path}`} sx={{ width: 32, height: 32 }} /> : <AccountCircle />}
                  </IconButton>
                  <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
                    <MenuItem component={Link} to={`/users/${user?.username}`} onClick={() => setAnchorEl(null)}>{t('Profile')}</MenuItem>
                    <MenuItem onClick={() => { setAnchorEl(null); handleLogout(); }}>{t('Logout')}</MenuItem>
                  </Menu>
                </>
              ) : (
                <Stack direction="row" spacing={1}>
                  <Button color="inherit" size="small" component={Link} to="/login">{t('Login')}</Button>
                  <Button variant="outlined" color="primary" size="small" component={Link} to="/register" sx={{ borderRadius: '20px' }}>{t('Register')}</Button>
                </Stack>
              )}
            </Toolbar>
          </AppBar>
        )}

        <Box sx={{ flexGrow: 1, p: { xs: 0, md: 0 } }}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/register" element={token && user ? <Navigate to="/" replace /> : <Register setToken={setToken} />} />
            <Route path="/login" element={token && user ? <Navigate to="/" replace /> : <Login setToken={setToken} />} />
            <Route path="/create-post" element={<ProtectedRoute><CreatePost /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><Settings user={user} setUser={setUser} themeMode={themeMode} setThemeMode={setThemeMode} /></ProtectedRoute>} />
            <Route path="/mix" element={<Mix />} />
            <Route path="/admin" element={<ProtectedRoute>{user?.roles && user.roles.some(r => r.name === 'admin') ? <AdminDashboard /> : <Navigate to="/" replace />}</ProtectedRoute>} />
            <Route path="/posts/:postId" element={<PostDetail currentUser={user} />} />
            <Route path="/users/:username" element={<UserProfile currentUser={user} />} />
            <Route path="/users/:username/portfolio" element={<Portfolio />} />
            <Route path="/portfolio/pages/:pageId" element={<PortfolioPageViewer />} />
            <Route path="/lounge" element={<ProtectedRoute><VoiceLounge currentUser={user} /></ProtectedRoute>} />
            <Route path="/notifications" element={<ProtectedRoute><Notifications setUnreadCount={setUnreadCount} /></ProtectedRoute>} />
            <Route path="/users/:username/constellations" element={<Constellations />} />
            <Route path="/constellations/:id" element={<ConstellationView />} />

            <Route path="/passport" element={<ProtectedRoute><Passport currentUser={user} /></ProtectedRoute>} />
            <Route path="/ai-lab" element={<AILab />} />
            <Route path="/help" element={<Help />} />
            <Route path="/licenses" element={<Licenses />} />
            <Route path="/cloud" element={<ProtectedRoute><Cloud /></ProtectedRoute>} />
            <Route path="/zscoin" element={<ProtectedRoute><ZSCoin user={user} /></ProtectedRoute>} />
            <Route path="/gacha" element={<ProtectedRoute><Gacha /></ProtectedRoute>} />
            <Route path="/federation/profile" element={<ProtectedRoute><FederationProfile /></ProtectedRoute>} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/game" element={<ProtectedRoute><AccountBattle /></ProtectedRoute>} />
            <Route path="/search" element={<Search />} />
            <Route path="/novels/:id" element={<NovelViewer />} />
            <Route path="/reports/:id" element={<ReportDetail />} />
            <Route path="/poro" element={<PoroMode />} />
            <Route path="/tv" element={<TVHome />} />
            <Route path="/tv/schedule" element={<TVSchedule />} />
            <Route path="/tv/:id" element={<TVProgramDetail />} />
            <Route path="/live/seismic" element={<LiveSeismic currentUser={user} />} />
            <Route path="/sauth/authorize" element={<SAuthConsent />} />
          </Routes>
        </Box>
      </Box>
      <GlobalPlayer />
      <NewsDialog open={newsOpen} onClose={() => setNewsOpen(false)} />
      <LogoutConfirmDialog
        open={logoutDialogOpen}
        onClose={() => setLogoutDialogOpen(false)}
        onConfirm={confirmLogout}
      />
      <Dialog
        open={newYearOpen}
        onClose={() => setNewYearOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 4,
            overflow: 'hidden',
            background: 'linear-gradient(135deg, #0b1020 0%, #111827 55%, #0f172a 100%)',
            color: '#f8fafc',
            boxShadow: '0 20px 60px rgba(15, 23, 42, 0.5)'
          }
        }}
      >
        <DialogContent sx={{ p: 0 }}>
          <Box sx={{ position: 'relative', p: { xs: 3, sm: 4, md: 6 } }}>
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(251, 191, 36, 0.25), transparent 45%), radial-gradient(circle at 80% 30%, rgba(59, 130, 246, 0.25), transparent 50%)',
                opacity: 0.9
              }}
            />
            <Box sx={{ position: 'relative', zIndex: 1 }}>
              <Typography variant="overline" sx={{ letterSpacing: 4, fontWeight: 700 }}>
                2026 NEW YEAR CELEBRATION
              </Typography>
              <Typography variant="h3" sx={{ fontWeight: 900, mt: 1, mb: 1 }}>
                新年おめでとうございます！
              </Typography>
              <Typography variant="h2" sx={{ fontWeight: 900, color: '#fde68a', textShadow: '0 6px 18px rgba(15, 23, 42, 0.45)' }}>
                Version 3 大公開
              </Typography>
              <Typography sx={{ mt: 2, maxWidth: 640, color: 'rgba(248, 250, 252, 0.9)' }}>
                2026年の幕開けとともに、Rumi SpaceはVersion 3へ進化。新しい体験を、まずはあなたから。
              </Typography>
              <Box
                sx={{
                  mt: 3,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 1,
                  px: 2.5,
                  py: 1,
                  borderRadius: 999,
                  border: '1px solid rgba(253, 230, 138, 0.45)',
                  background: 'rgba(30, 41, 59, 0.4)'
                }}
              >
                <Typography sx={{ fontWeight: 700, color: '#fde68a' }}>
                  初回アクセス限定メッセージ
                </Typography>
              </Box>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 3, sm: 4, md: 6 }, pb: { xs: 3, sm: 4 }, pt: 0 }}>
          <Button
            variant="contained"
            size="large"
            onClick={() => setNewYearOpen(false)}
            sx={{
              borderRadius: 999,
              px: 4,
              fontWeight: 800,
              background: 'linear-gradient(120deg, #f59e0b, #f97316)',
              color: '#0f172a',
              boxShadow: '0 10px 24px rgba(249, 115, 22, 0.35)'
            }}
          >
            はじめる
          </Button>
        </DialogActions>
      </Dialog>
      </Box>
    </Box>
  );
}

function App() {
  const [themeMode, setThemeMode] = useState(localStorage.getItem('theme_mode') || 'system');
  const prefersDarkMode = useMediaQuery('(prefers-color-scheme: dark)');
  const [themeSchedule, setThemeSchedule] = useState(() => readThemeSchedule());
  const [scheduleTick, setScheduleTick] = useState(0);

  useEffect(() => {
    const handleScheduleChange = () => {
      setThemeSchedule(readThemeSchedule());
    };
    window.addEventListener('theme-schedule-change', handleScheduleChange);
    window.addEventListener('storage', handleScheduleChange);
    return () => {
      window.removeEventListener('theme-schedule-change', handleScheduleChange);
      window.removeEventListener('storage', handleScheduleChange);
    };
  }, []);

  useEffect(() => {
    if (!themeSchedule.enabled) return;
    const intervalId = setInterval(() => {
      setScheduleTick((prev) => prev + 1);
    }, 60000);
    return () => clearInterval(intervalId);
  }, [themeSchedule.enabled]);

  const resolvedThemeMode = useMemo(() => {
    let baseMode = themeMode;
    if (baseMode === 'system') {
      baseMode = prefersDarkMode ? 'dark' : 'light';
    }
    if (!themeSchedule.enabled) {
      return baseMode;
    }
    const startMinutes = parseTimeToMinutes(themeSchedule.start);
    const endMinutes = parseTimeToMinutes(themeSchedule.end);
    if (startMinutes === null || endMinutes === null) {
      return baseMode;
    }
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const isOvernight = startMinutes > endMinutes;
    const isActive = isOvernight
      ? nowMinutes >= startMinutes || nowMinutes < endMinutes
      : nowMinutes >= startMinutes && nowMinutes < endMinutes;
    return isActive ? themeSchedule.theme : themeSchedule.fallback;
  }, [themeMode, prefersDarkMode, themeSchedule, scheduleTick]);

  const activeTheme = useMemo(() => {
    if (resolvedThemeMode === 'kawaii') {
      return kawaiiTheme;
    }
    if (resolvedThemeMode === 'cool') {
      return coolTheme;
    }
    if (resolvedThemeMode === 'illumination') {
      return illuminationTheme;
    }
    return resolvedThemeMode === 'light' ? lightTheme : darkTheme;
  }, [resolvedThemeMode]);

  return (
    <Router>
      <PlayerProvider>
        <ThemeProvider theme={activeTheme}>
          <CssBaseline />
          <AppContent themeMode={themeMode} activeThemeMode={resolvedThemeMode} setThemeMode={setThemeMode} />
        </ThemeProvider>
      </PlayerProvider>
    </Router>
  );
}

export default App;
