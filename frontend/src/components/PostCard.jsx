import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, Typography, Box, IconButton, Menu, MenuItem, Avatar, Chip, Button, useTheme } from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import AdIcon from '@mui/icons-material/Campaign';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { jwtDecode } from "jwt-decode";
import { useNavigate, Link } from 'react-router-dom';
import RoleBadge from './RoleBadge';
import { usePlayer } from '../contexts/PlayerContext';
import MarkdownRenderer from './MarkdownRenderer';
import LinkConfirmDialog from './LinkConfirmDialog';
import ConstellationDialog from './ConstellationDialog';
import ReportDialog from './ReportDialog';


const PostCard = ({ post, onDelete, isGallery = false }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const theme = useTheme();
    const [anchorEl, setAnchorEl] = useState(null);
    const [isInPortfolio, setIsInPortfolio] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [constellationOpen, setConstellationOpen] = useState(false);
    const [targetUrl, setTargetUrl] = useState('');
    const [reportDialogOpen, setReportDialogOpen] = useState(false);
    const open = Boolean(anchorEl);
    const { playTrack, currentTrack, isPlaying } = usePlayer();

    // タップとスワイプの判定用
    const touchStartPos = useRef({ x: 0, y: 0 });

    const handleTouchStart = (e) => {
        touchStartPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const handleTouchEnd = (e) => {
        const deltaX = Math.abs(e.changedTouches[0].clientX - touchStartPos.current.x);
        const deltaY = Math.abs(e.changedTouches[0].clientY - touchStartPos.current.y);

        // 指の移動が10px未満ならタップとみなして、サイドバーのスワイプを防止
        if (deltaX < 10 && deltaY < 10) {
            e.stopPropagation();
            handleNavigate();
        }
    };

    // Decode token to get current user ID
    const token = localStorage.getItem('token');
    let currentUser = null;
    if (token) {
        try {
            const decoded = jwtDecode(token);
            currentUser = { id: decoded.userId, username: decoded.username };
        } catch (e) {
            console.error("Invalid token", e);
        }
    }

    const currentUserId = currentUser?.id;
    const isOwner = currentUserId && post.user && currentUserId === post.user.id;
    const detailPath = post.type === 'novel' ? `/novels/${post.id}` : `/posts/${post.id}`;
    const isTitleMissing = post.title == null;

    useEffect(() => {
        if (isOwner && open) {
            checkPortfolioStatus();
        }
    }, [open, isOwner]);

    const checkPortfolioStatus = async () => {
        try {
            const res = await axios.get(`/api/portfolio/check/${post.id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setIsInPortfolio(res.data.is_in_portfolio);
        } catch (e) { }
    };

    const togglePortfolio = async (e) => {
        e.stopPropagation();
        handleClose();
        try {
            if (isInPortfolio) {
                await axios.delete(`/api/portfolio/items/${post.id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setIsInPortfolio(false);
            } else {
                await axios.post('/api/portfolio/items', { post_id: post.id }, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setIsInPortfolio(true);
            }
        } catch (err) {
            console.error("Portfolio Toggle Error", err);
        }
    };

    const handleOpenConstellation = (e) => {
        e.stopPropagation();
        handleClose();
        setConstellationOpen(true);
    };

    const handleOpenReport = (e) => {
        e.stopPropagation();
        handleClose();
        setReportDialogOpen(true);
    };

    const handleCloseReport = (submitted) => {
        setReportDialogOpen(false);
        if (submitted) {
            alert(t('Report submitted'));
        }
    };

    const isCurrentTrack = currentTrack?.id === post.id;
    const isCurrentlyPlaying = isCurrentTrack && isPlaying;

    const handleClick = (event) => {
        event.stopPropagation();
        setAnchorEl(event.currentTarget);
    };

    const handleClose = () => {
        setAnchorEl(null);
    };

    const handleDelete = async () => {
        handleClose();
        if (window.confirm(t('Are you sure you want to delete this post?'))) {
            try {
                await axios.delete(`/api/posts/${post.id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (onDelete) {
                    onDelete(post.id);
                }
            } catch (err) {
                console.error("Failed to delete post", err);
                alert(t('Failed to delete post'));
            }
        }
    };

    const handleNavigate = () => {
        // Save current scroll position on navigation to ensure restoration
        sessionStorage.setItem('home_scroll_pos', window.scrollY.toString());
        navigate(detailPath);
    };

    const handlePlayClick = (e) => {
        e.stopPropagation();
        playTrack(post);
    };

    const handleLinkClick = (e, url) => {
        if (!url) return;
        e.stopPropagation();
        e.preventDefault();

        const trustedDomains = ['zensky-pj.com', 'zs.s-zensky.com', 'opensa.xyz'];
        try {
            const urlObj = new URL(url);
            if (trustedDomains.some(domain => urlObj.hostname === domain || urlObj.hostname.endsWith('.' + domain))) {
                window.open(url, '_blank', 'noopener,noreferrer');
                return;
            }
        } catch (err) { }

        setTargetUrl(url);
        setConfirmOpen(true);
    };

    const handleConfirmLink = () => {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
        setConfirmOpen(false);
    };

    const getHostname = (url) => {
        try {
            return new URL(url).hostname;
        } catch (e) {
            return '';
        }
    };

    return (
        <Card sx={{
            borderRadius: '16px',
            background: theme.palette.mode === 'dark'
                ? 'rgba(30, 41, 59, 0.4)'
                : '#ffffff',
            backdropFilter: theme.palette.mode === 'dark' ? 'blur(12px)' : 'none',
            border: '1px solid',
            borderColor: 'divider',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            overflow: 'hidden',
            position: 'relative',
            '&:hover': {
                transform: 'translateY(-4px)',
                boxShadow: theme.palette.mode === 'dark'
                    ? '0 12px 24px rgba(0,0,0,0.4)'
                    : '0 12px 32px rgba(99, 102, 241, 0.12)',
                borderColor: 'primary.main'
            }
        }}>
            {/* 3-dot Menu for Owner */}
            {(isOwner || post.user?.id) && (
                <Box sx={{ position: 'absolute', top: 8, right: 8, zIndex: 10 }}>
                    <IconButton
                        aria-label="settings"
                        aria-controls={open ? 'long-menu' : undefined}
                        aria-expanded={open ? 'true' : undefined}
                        aria-haspopup="true"
                        onClick={handleClick}
                        sx={{ color: 'white', background: 'rgba(0,0,0,0.3)', '&:hover': { background: 'rgba(0,0,0,0.5)' } }}
                    >
                        <MoreVertIcon />
                    </IconButton>
                    <Menu
                        id="long-menu"
                        MenuListProps={{
                            'aria-labelledby': 'long-button',
                        }}
                        anchorEl={anchorEl}
                        open={open}
                        onClose={handleClose}
                    >
                        {isOwner ? (
                            <>
                                <MenuItem onClick={togglePortfolio}>
                                    {isInPortfolio ? (
                                        <><StarIcon fontSize="small" sx={{ mr: 1, color: 'secondary.main' }} /> {t('Remove from Portfolio')}</>
                                    ) : (
                                        <><StarBorderIcon fontSize="small" sx={{ mr: 1 }} /> {t('Add to Portfolio')}</>
                                    )}
                                </MenuItem>
                                <MenuItem onClick={handleOpenConstellation}>
                                    <AutoAwesomeIcon fontSize="small" sx={{ mr: 1, color: 'primary.main' }} /> {t('Add to Constellation')}
                                </MenuItem>
                                <MenuItem onClick={handleDelete} sx={{ color: 'error.main' }}>
                                    {t('Delete')}
                                </MenuItem>
                            </>
                        ) : (
                            <MenuItem onClick={handleOpenReport}>
                                {t('Report')}
                            </MenuItem>
                        )}
                    </Menu>
                </Box>
            )}

            {/* Image Section - Clickable for details */}
            {post.type === 'image' && (post.thumbnail_path || post.file_path) && (
                <Box
                    onClick={(e) => post.link_url ? handleLinkClick(e, post.link_url) : handleNavigate()}
                    sx={{
                        width: '100%',
                        minHeight: post.thumbnail_path ? '150px' : '0', // Placeholder height
                        overflow: 'hidden',
                        display: 'block',
                        position: 'relative',
                        cursor: 'pointer',
                        bgcolor: 'action.hover', // Placeholder bg
                        '&:hover .link-indicator': { opacity: 1 }
                    }}
                >
                    <img
                        src={`/api${post.thumbnail_path || post.file_path}`}
                        alt={post.title}
                        style={{
                            width: '100%',
                            height: 'auto',
                            display: 'block',
                        }}
                        loading="lazy"
                    />
                    {post.link_url && getHostname(post.link_url) && (
                        <Box className="link-indicator" sx={{
                            position: 'absolute',
                            top: 10,
                            left: 10,
                            bgcolor: 'rgba(0,0,0,0.6)',
                            color: 'white',
                            px: 1,
                            py: 0.5,
                            borderRadius: '4px',
                            fontSize: '0.7rem',
                            opacity: 0,
                            transition: 'opacity 0.2s',
                            pointerEvents: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.5,
                            backdropFilter: 'blur(4px)'
                        }}>
                            🔗 {getHostname(post.link_url)}
                        </Box>
                    )}
                </Box>
            )}

            {post.type === 'novel' && post.cover_image && (
                <Box
                    onClick={handleNavigate}
                    sx={{
                        width: '100%',
                        minHeight: '150px',
                        overflow: 'hidden',
                        display: 'block',
                        position: 'relative',
                        cursor: 'pointer',
                        bgcolor: 'action.hover'
                    }}
                >
                    <img
                        src={`/api${post.cover_image}`}
                        alt={post.title}
                        style={{
                            width: '100%',
                            height: 'auto',
                            display: 'block'
                        }}
                        loading="lazy"
                    />
                </Box>
            )}

            {/* Content Section - Clickable for details */}
            <CardContent
                onClick={handleNavigate}
                sx={{
                    p: 2.5,
                    cursor: 'pointer',
                    '&:last-child': { pb: 2.5 },
                    borderTop: post.type === 'image' ? '1px solid' : 'none',
                    borderColor: 'divider',
                    '&:hover': { bgcolor: 'action.hover' }
                }}
            >
                {post.is_promoted && (
                    <Box sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.5,
                        color: 'primary.main',
                        mb: 1,
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em'
                    }}>
                        <AdIcon sx={{ fontSize: 14 }} /> {t('Promoted')}
                    </Box>
                )}

                <Typography variant="h6" component="div" sx={{
                    lineHeight: 1.3,
                    fontWeight: 600,
                    mb: 1
                }}>
                    {post.title}
                </Typography>

                <Box sx={{
                    mb: 2,
                    opacity: 0.8,
                    display: '-webkit-box',
                    WebkitLineClamp: post.type === 'thought' ? 10 : 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    maxHeight: post.type === 'thought' ? '18em' : '4.5em', // Fallback/Safety for complex content
                }}>
                    <MarkdownRenderer
                        content={post.type === 'novel' ? post.summary : post.description}
                        fontSize={post.type === 'thought' ? '1.1rem' : '0.875rem'}
                        color={isGallery ? (theme.palette.mode === 'dark' ? 'common.white' : 'black') : 'text.secondary'}
                    />
                </Box>

                {post.type === 'music' && post.file_path && (
                    <Box onClick={(e) => e.stopPropagation()} sx={{ mb: 2 }}>
                        <Button
                            variant={isCurrentTrack ? "contained" : "outlined"}
                            color="primary"
                            startIcon={isCurrentlyPlaying ? <PauseIcon /> : <PlayArrowIcon />}
                            onClick={handlePlayClick}
                            sx={{ width: '100%', borderRadius: '20px' }}
                        >
                            {isCurrentlyPlaying ? 'Now Playing' : 'Play Music'}
                        </Button>
                    </Box>
                )}

                {/* ZenSky Video Embed */}
                {post.link_url && post.link_url.startsWith('https://zensky-pj.com/w/') && (
                    <Box
                        onClick={(e) => e.stopPropagation()}
                        sx={{ mt: 2, mb: 2, borderRadius: '8px', overflow: 'hidden', aspectRatio: '16/9', bgcolor: 'black' }}
                    >
                        <iframe
                            src={post.link_url.replace('/w/', '/videos/embed/')}
                            title="ZenSky Video"
                            width="100%"
                            height="100%"
                            frameBorder="0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                        />
                    </Box>
                )}

                <Box
                    component={post.user?.username ? Link : 'div'}
                    to={post.user?.username ? `/users/${post.user.username}` : '#'}
                    onClick={(e) => {
                        if (post.user?.username) e.stopPropagation();
                    }}
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        mt: 1,
                        gap: 1,
                        textDecoration: 'none',
                        cursor: post.user?.username ? 'pointer' : 'default',
                        '&:hover': {
                            '& .MuiTypography-root': post.user?.username ? {
                                color: 'primary.light',
                                bgcolor: 'rgba(129, 140, 248, 0.2)'
                            } : {}
                        }
                    }}
                >
                    <Avatar
                        src={post.user?.icon_path ? `/api${post.user.icon_path}` : undefined}
                        sx={{ width: 24, height: 24, fontSize: '0.8rem', bgcolor: 'primary.main' }}
                    >
                        {!post.user?.icon_path && post.user?.username?.charAt(0).toUpperCase()}
                    </Avatar>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, overflow: 'hidden', flexWrap: 'wrap' }}>
                        <Typography variant="caption" sx={{
                            color: 'primary.main',
                            fontWeight: 700,
                            bgcolor: 'rgba(129, 140, 248, 0.1)',
                            px: 1,
                            py: 0.2,
                            borderRadius: '4px',
                            transition: 'all 0.2s ease',
                            display: 'inline-flex',
                            alignItems: 'center',
                            lineHeight: 1.2
                        }}>
                            {post.user?.display_name || post.user?.username || 'Unknown'}
                            {post.user?.roles?.map(r => (
                                <RoleBadge key={r.id} role={r} />
                            ))}
                        </Typography>
                        {post.user?.display_name && (
                            <Typography variant="caption" sx={{ opacity: 0.5, fontSize: '0.75rem' }}>
                                @{post.user.username}
                            </Typography>
                        )}
                    </Box>

                </Box>
            </CardContent>

            <LinkConfirmDialog
                open={confirmOpen}
                url={targetUrl}
                onClose={() => setConfirmOpen(false)}
                onConfirm={handleConfirmLink}
            />

            <ConstellationDialog
                open={constellationOpen}
                onClose={() => setConstellationOpen(false)}
                postId={post.id}
                user={currentUser}
            />
            <ReportDialog
                open={reportDialogOpen}
                onClose={handleCloseReport}
                post={post}
            />
        </Card>
    );
};

export default PostCard;
