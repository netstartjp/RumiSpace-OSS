import React, { useState } from 'react';
import {
    Box, List, ListItem, ListItemButton, ListItemIcon, ListItemText,
    Typography, Button, Avatar, Stack, Divider, useMediaQuery, useTheme,
    Badge, IconButton, SwipeableDrawer, Paper, Collapse
} from '@mui/material';
import {
    Home as HomeIcon,
    Notifications as NotificationsIcon,
    Chat as ChatIcon,
    Shuffle as ShuffleIcon,
    Person as PersonIcon,
    Settings as SettingsIcon,
    AddCircle as AddIcon,
    Announcement as AnnouncementIcon,
    HelpOutline as HelpOutlineIcon,
    CardMembership as CardMembershipIcon,
    Cloud as CloudIcon,
    Search as SearchIcon,
    AdminPanelSettings as AdminIcon,
    ExitToApp as LogoutIcon,
    MonetizationOn as ZSCoinIcon,
    Casino as GachaIcon,
    AutoAwesome as ConstellationIcon,
    SmartToy as RobotIcon,
    ExpandLess,
    ExpandMore,
    AccessTime as PoroIcon,
    LiveTv as LiveTvIcon,
    MoreHoriz as MoreHorizIcon,
    Gamepad as GamepadIcon // 笘・ｿｽ蜉: 繧ｲ繝ｼ繝繝代ャ繝峨い繧､繧ｳ繝ｳ
} from '@mui/icons-material';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const Sidebar = ({ user, unreadCount, hasNewNews, onLogout, handleNewsOpen, mobileOpen, onOpen, onClose }) => {
    const { t } = useTranslation();
    const location = useLocation();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const [openMore, setOpenMore] = useState(false);

    const handleClickMore = () => {
        setOpenMore(!openMore);
    };

    const mainItems = [
        { text: t('Home'), icon: <HomeIcon />, path: '/' },
        { text: t('Search'), icon: <SearchIcon />, path: '/search' },
        { text: t('Notifications'), icon: <NotificationsIcon />, path: '/notifications', badge: unreadCount, guestVisible: false },
        { text: t('Lounge'), icon: <ChatIcon />, path: '/lounge', guestVisible: false },
        { text: t('TV'), icon: <LiveTvIcon />, path: '/tv' },
        { text: t('Mix'), icon: <ShuffleIcon />, path: '/mix' }
    ];


    const moreItems = [
        { text: t('News'), icon: <AnnouncementIcon />, onClick: handleNewsOpen, badge: hasNewNews ? 'dot' : 0 },
        { text: t('Gacha'), icon: <GachaIcon />, path: '/gacha', guestVisible: false },
        { text: t('ZSCoin'), icon: <ZSCoinIcon />, path: '/zscoin', guestVisible: false },
        { text: t('Cloud'), icon: <CloudIcon />, path: '/cloud', guestVisible: false },
        { text: t('AI Lab'), icon: <RobotIcon />, path: '/ai-lab' },
        { text: t('Account Battle'), icon: <GamepadIcon />, path: '/game', guestVisible: false }, // ???E?????: ?????????????????????
        { text: t('Poro Mode'), icon: <PoroIcon />, path: '/poro' },
        { text: t('My Passport'), icon: <CardMembershipIcon />, path: '/passport', guestVisible: false },
        { text: t('Constellations'), icon: <ConstellationIcon />, path: user ? `/users/${user.username}/constellations` : null, guestVisible: false },
        { text: t('Help'), icon: <HelpOutlineIcon />, path: '/help' },
        { text: t('Settings'), icon: <SettingsIcon />, path: '/settings', guestVisible: false }
    ];


    const filterItems = (items) => items.filter(item => user || item.guestVisible !== false);

    const filteredMainItems = filterItems(mainItems);
    const filteredMoreItems = filterItems(moreItems);

    if (user?.roles && user.roles.some(r => r.name === 'admin')) {
        filteredMoreItems.push({ text: t('Admin'), icon: <AdminIcon />, path: '/admin' });
    }

    const renderItem = (item, pl = 0) => (
        <ListItem key={item.text} disablePadding sx={{ mb: 0.5 }}>
            <ListItemButton
                component={item.path ? Link : 'div'}
                to={item.path}
                onClick={() => {
                    if (item.path === '/') sessionStorage.setItem('home_fresh_visit', 'true');
                    if (item.onClick) item.onClick();
                    if (isMobile) onClose();
                }}
                selected={location.pathname === item.path}
                sx={{
                    borderRadius: '12px',
                    py: 1.5,
                    pl: pl ? 4 : 2, // Indent if needed, though default ListItemButton has some padding. Let's stick to default or slight adjust.
                    '&.Mui-selected': {
                        bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(129, 140, 248, 0.15)' : 'rgba(79, 70, 229, 0.1)',
                        color: 'primary.main'
                    },
                    '&:hover': { bgcolor: 'action.hover' }
                }}
            >
                <ListItemIcon sx={{ color: location.pathname === item.path ? 'primary.main' : 'inherit', minWidth: 45 }}>
                    <Badge variant={item.badge === 'dot' ? 'dot' : 'standard'} badgeContent={typeof item.badge === 'number' ? item.badge : 0} color="error">
                        {item.icon}
                    </Badge>
                </ListItemIcon>
                <ListItemText primary={item.text} primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
        </ListItem>
    );

    const renderDrawerContent = () => (
        <Box sx={{
            width: 280,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            bgcolor: 'background.paper',
            p: 2,
            pb: 4,
            overflowY: 'auto'
        }}>
            {/* Logo */}
            <Typography
                variant="h4"
                component={Link}
                to="/"
                onClick={() => {
                    sessionStorage.setItem('home_fresh_visit', 'true');
                    if (isMobile) onClose();
                }}
                onTouchStart={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                sx={{
                    fontWeight: 900,
                    px: 2,
                    py: 4,
                    mb: 2,
                    textTransform: 'uppercase',
                    textDecoration: 'none',
                    textAlign: 'center',
                    color: 'primary.main',
                    letterSpacing: '0.1em',
                    fontFamily: '"Inter", sans-serif',
                    zIndex: 1300,
                    position: 'relative'
                }}
            >
                RUMI SPACE
            </Typography>

            {/* Navigation */}
            <List sx={{ flexGrow: 1 }}>
                {filteredMainItems.map((item) => renderItem(item))}

                {/* More Expandable Section */}
                <ListItem disablePadding sx={{ mb: 0.5 }}>
                    <ListItemButton
                        onClick={handleClickMore}
                        sx={{
                            borderRadius: '12px',
                            py: 1.5,
                            '&:hover': { bgcolor: 'action.hover' }
                        }}
                    >
                        <ListItemIcon sx={{ minWidth: 45 }}>
                            <MoreHorizIcon />
                        </ListItemIcon>
                        <ListItemText primary={t('More!')} primaryTypographyProps={{ fontWeight: 700 }} />
                        {openMore ? <ExpandLess /> : <ExpandMore />}
                    </ListItemButton>
                </ListItem>

                <Collapse in={openMore} timeout="auto" unmountOnExit>
                    <List component="div" disablePadding>
                        {filteredMoreItems.map((item) => renderItem(item, 1))}
                    </List>
                </Collapse>
            </List>

            {/* Post Button / Guest Buttons */}
            {user ? (
                <Button
                    variant="contained"
                    fullWidth
                    size="large"
                    component={Link}
                    to="/create-post"
                    onClick={() => isMobile && onClose()}
                    startIcon={<AddIcon />}
                    sx={{
                        borderRadius: '28px',
                        py: 1.5,
                        mb: 4,
                        fontWeight: 800,
                        boxShadow: '0 8px 20px rgba(129, 140, 248, 0.3)'
                    }}
                >
                    {t('Post')}
                </Button>
            ) : (
                <Box sx={{ px: 2, mb: 4 }}>
                    <Button
                        variant="contained"
                        fullWidth
                        component={Link}
                        to="/login"
                        onClick={() => isMobile && onClose()}
                        sx={{ borderRadius: '28px', mb: 1 }}
                    >
                        {t('Login')}
                    </Button>
                    <Button
                        variant="outlined"
                        fullWidth
                        component={Link}
                        to="/register"
                        onClick={() => isMobile && onClose()}
                        sx={{ borderRadius: '28px' }}
                    >
                        {t('Register')}
                    </Button>
                </Box>
            )}

            {/* User Profile Summary */}
            {user && (
                <Box sx={{
                    mt: 'auto', // 繝ｪ繧ｹ繝医・譛蠕後↓謚ｼ縺怜・縺・
                    pt: 2,
                    mb: 2
                }}>
                    <Paper
                        elevation={0}
                        sx={{
                            borderRadius: '16px',
                            bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
                            border: '1px solid',
                            borderColor: 'divider',
                            overflow: 'hidden'
                        }}
                    >
                        <Stack direction="row" spacing={2} alignItems="center" sx={{ p: 2 }}>
                            <Avatar
                                src={user.icon_path ? `/api${user.icon_path}` : undefined}
                                component={Link}
                                to={`/users/${user.username}`}
                                sx={{
                                    textDecoration: 'none',
                                    cursor: 'pointer',
                                    width: 40,
                                    height: 40,
                                    border: '2px solid transparent',
                                    '&:hover': { borderColor: 'primary.main' }
                                }}
                            >
                                {(user.username || 'U').charAt(0).toUpperCase()}
                            </Avatar>

                            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                <Typography
                                    variant="body2"
                                    sx={{ fontWeight: 800, color: 'text.primary' }}
                                    noWrap
                                    component={Link}
                                    to={`/users/${user.username}`}
                                    style={{ textDecoration: 'none' }}
                                >
                                    {user.display_name || user.username || 'User'}
                                </Typography>
                                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }} noWrap>
                                    @{user.username || 'unknown'}
                                </Typography>
                            </Box>

                            <IconButton
                                size="small"
                                onClick={onLogout}
                                color="error"
                                title={t('Logout')}
                                sx={{
                                    bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(239, 68, 68, 0.05)',
                                    '&:hover': { bgcolor: 'error.main', color: 'white' }
                                }}
                            >
                                <LogoutIcon fontSize="small" />
                            </IconButton>
                        </Stack>
                    </Paper>
                </Box>
            )}
        </Box>
    );

    return (
        <Box component="nav">
            {/* Mobile Swipeable Drawer */}
            <SwipeableDrawer
                anchor="left"
                open={mobileOpen}
                onClose={onClose}
                onOpen={onOpen}
                swipeAreaWidth={20}
                disableDiscovery={false}
                ModalProps={{ keepMounted: true }}
                sx={{
                    display: { xs: 'block', md: 'none' },
                    zIndex: 1300,
                    '& .MuiDrawer-paper': {
                        boxSizing: 'border-box',
                        width: 280,
                        backgroundImage: 'none',
                        bgcolor: 'background.default'
                    },
                }}
            >
                {renderDrawerContent()}
            </SwipeableDrawer>

            {/* Desktop Permanent Drawer */}
            <Box sx={{
                display: { xs: 'none', md: 'block' },
                width: 280,
                flexShrink: 0,
                borderRight: '1px solid',
                borderColor: 'divider',
                height: '100vh',
                position: 'fixed'
            }}>
                {renderDrawerContent()}
            </Box>
        </Box>
    );
};

export default Sidebar;

