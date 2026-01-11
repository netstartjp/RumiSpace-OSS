import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
    Container, Typography, Box, Card, CardContent, Avatar,
    CircularProgress, Button, Divider, TextField,
    Paper, IconButton, InputAdornment, Stack, Chip, Popover, Tooltip, useTheme
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import SendIcon from '@mui/icons-material/Send';
import ForumIcon from '@mui/icons-material/Forum';
import ReplyIcon from '@mui/icons-material/Reply';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import AdIcon from '@mui/icons-material/Campaign';
import EmojiEmotionsOutlinedIcon from '@mui/icons-material/EmojiEmotionsOutlined';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import RoleBadge from './RoleBadge';
import MarkdownRenderer from './MarkdownRenderer';
import LinkConfirmDialog from './LinkConfirmDialog';

const REACTION_EMOJI_OPTIONS = [
    '\u{1F44D}', '\u{2764}\u{FE0F}', '\u{1F602}', '\u{1F389}', '\u{1F62E}', '\u{1F622}', '\u{1F440}', '\u{1F525}', '\u{2728}', '\u{1F64F}', '\u{1F621}', '\u{1F914}', '\u{1F4AF}', '\u{1F49C}', '\u{1F44F}'
];

const PostDetail = ({ currentUser }) => {
    const { postId } = useParams();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const theme = useTheme();

    const [post, setPost] = useState(null);
    const [threads, setThreads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Interaction states
    const [newThreadContent, setNewThreadContent] = useState("");
    const [replyTo, setReplyTo] = useState(null);
    const [replyContent, setReplyContent] = useState("");
    const [actionLoading, setActionLoading] = useState(false);
    const [isInPortfolio, setIsInPortfolio] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [targetUrl, setTargetUrl] = useState('');
    const [reactionPicker, setReactionPicker] = useState({ open: false, anchorEl: null });
    const token = localStorage.getItem('token');

    useEffect(() => {
        let isMounted = true;
        const fetchData = async () => {
            if (!postId) return;
            setLoading(true);
            try {
                const [postRes, commentRes] = await Promise.all([
                    axios.get(`/api/posts/${postId}`),
                    axios.get(`/api/posts/${postId}/comments`)
                ]);
                if (isMounted) {
                    if (postRes.data?.type === 'novel') {
                        navigate(`/novels/${postId}`, { replace: true });
                        return;
                    }
                    setPost(postRes.data);
                    setThreads(Array.isArray(commentRes.data) ? commentRes.data : []);

                    // Check if in portfolio if current user is owner
                    if (currentUser && postRes.data.user_id === currentUser.id) {
                        const token = localStorage.getItem('token');
                        const checkRes = await axios.get(`/api/portfolio/check/${postId}`, {
                            headers: { Authorization: `Bearer ${token}` }
                        });
                        setIsInPortfolio(checkRes.data.is_in_portfolio);
                    }
                }
            } catch (err) {
                console.error("Detail Fetch Error:", err);
                if (isMounted) {
                    setError(err.response?.status === 404 ? t('Post not found') : t('Failed to load post'));
                }
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        fetchData();
        return () => { isMounted = false; };
    }, [postId, t, currentUser]);

    const togglePortfolio = async () => {
        if (!currentUser || !post) return;
        try {
            const token = localStorage.getItem('token');
            if (isInPortfolio) {
                await axios.delete(`/api/portfolio/items/${postId}`, {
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
            console.error("Portfolio Toggle Error:", err);
        }
    };

    const handleAction = async (content, parentId = null) => {
        if (!content.trim() || !currentUser) return;
        setActionLoading(true);
        try {
            const token = localStorage.getItem('token');
            await axios.post(`/api/posts/${postId}/comments`,
                { content, parent_comment_id: parentId },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            // Refresh comments
            const res = await axios.get(`/api/posts/${postId}/comments`);
            setThreads(Array.isArray(res.data) ? res.data : []);

            // Reset states
            if (parentId) {
                setReplyTo(null);
                setReplyContent("");
            } else {
                setNewThreadContent("");
            }
        } catch (err) {
            console.error("Comment Action Error:", err);
            alert(t('Failed to post'));
        } finally {
            setActionLoading(false);
        }
    };

    const handleDeleteComment = async (commentId) => {
        if (!window.confirm(t('Are you sure you want to delete this comment?'))) return;
        try {
            const token = localStorage.getItem('token');
            await axios.delete(`/api/posts/${postId}/comments/${commentId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            // Refresh comments
            const res = await axios.get(`/api/posts/${postId}/comments`);
            setThreads(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error("Delete Comment Error:", err);
            alert(t('Failed to delete comment'));
        }
    };

    const handleLinkClick = (e, url) => {
        if (!url) return;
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

    const updatePostReactions = (reactions) => {
        setPost(prev => prev ? { ...prev, reactions } : prev);
    };

    const handleOpenReactionPicker = (event) => {
        event.preventDefault();
        event.stopPropagation();
        setReactionPicker({ open: true, anchorEl: event.currentTarget });
    };

    const handleCloseReactionPicker = () => {
        setReactionPicker({ open: false, anchorEl: null });
    };

    const handleToggleReaction = async (emoji) => {
        if (!token) {
            alert('リアクションするにはログインが必要です。');
            return;
        }
        try {
            const res = await axios.post('/api/reactions', { post_id: postId, emoji }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            updatePostReactions(res.data.reactions || []);
        } catch (err) {
            console.error('Failed to toggle reaction:', err);
            alert('リアクションに失敗しました。');
        }
    };

    const formatLink = (platform, value) => {
        if (!value) return '';
        if (value.startsWith('http')) return value;
        const p = platform.toLowerCase();
        if (p === 'twitter' || p === 'x') return `https://x.com/${value.replace('@', '')}`;
        if (p === 'github') return `https://github.com/${value}`;
        return `https://${value}`;
    };

    // Flatten and number posts within a thread for 2ch-style display
    const renderBBSPost = (post, index, threadId) => (
        <Box key={post.id} sx={{ mb: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5, flexWrap: 'wrap' }}>
                <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 900, fontSize: '0.9rem' }}>
                    {index + 1}
                </Typography>
                <Typography
                    component={post.user?.username ? Link : 'span'}
                    to={post.user?.username ? `/users/${post.user.username}` : '#'}
                    variant="caption"
                    sx={{
                        color: 'secondary.main',
                        fontWeight: 700,
                        textDecoration: 'none',
                        '&:hover': post.user?.username ? { color: 'secondary.light', textDecoration: 'underline' } : {},
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        {post.user?.display_name || post.user?.username || t('Anonymous')}
                        {post.user?.roles?.map(r => (
                            <RoleBadge key={r.id} role={r} />
                        ))}
                    </Box>
                    {post.user?.display_name && (
                        <Typography variant="caption" sx={{ fontSize: '0.7rem', opacity: 0.5 }}>
                            @{post.user.username}
                        </Typography>
                    )}
                </Typography>

                <Typography variant="caption" sx={{ color: 'text.secondary', opacity: 0.6 }}>
                    {post.createdAt ? new Date(post.createdAt).toLocaleString() : ''}
                </Typography>
                <Typography
                    variant="caption"
                    sx={{
                        color: 'text.secondary',
                        ml: { xs: 0, sm: 'auto' },
                        fontSize: '0.7rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                        width: { xs: '100%', sm: 'auto' }
                    }}
                >
                    ID:{post.id}
                    {(currentUser?.id === post.user_id || currentUser?.role === 'admin') && (
                        <IconButton size="small" onClick={() => handleDeleteComment(post.id)} sx={{ p: 0.2, color: 'error.main', opacity: 0.4, '&:hover': { opacity: 1 } }}>
                            <DeleteOutlineIcon sx={{ fontSize: 14 }} />
                        </IconButton>
                    )}
                </Typography>
            </Box>
            <Box sx={{
                color: 'text.primary',
                pl: 2.5,
                borderLeft: '1px solid',
                borderColor: 'divider'
            }}>
                <MarkdownRenderer content={post.content} fontSize="0.95rem" />
            </Box>

            {currentUser && (
                <Button
                    size="small"
                    startIcon={<ReplyIcon sx={{ fontSize: 14 }} />}
                    onClick={() => setReplyTo(replyTo === post.id ? null : post.id)}
                    sx={{ mt: 0.5, ml: 1.5, opacity: 0.5, fontSize: '0.7rem', height: 24, textTransform: 'none' }}
                >
                    {t('Res')}
                </Button>
            )}

            {replyTo === post.id && (
                <Box sx={{ mt: 2, pl: 2.5, display: 'flex', gap: 1 }}>
                    <TextField
                        fullWidth size="small" multiline
                        placeholder={t('Write a reply...')}
                        value={replyContent}
                        onChange={(e) => setReplyContent(e.target.value)}
                        autoFocus
                    />
                    <IconButton
                        color="primary" disabled={actionLoading || !replyContent.trim()}
                        onClick={() => handleAction(replyContent, threadId)} // Always post to thread root for flat-ish BBS feel or keep nested
                    >
                        <SendIcon />
                    </IconButton>
                </Box>
            )}
        </Box>
    );

    const flattenReplies = (replies, acc = []) => {
        replies.forEach(r => {
            acc.push(r);
            if (r.replies) flattenReplies(r.replies, acc);
        });
        return acc;
    };

    if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}><CircularProgress /></Box>;
    if (error || !post) return <Container sx={{ mt: 4 }}><Typography color="error">{error || t('Post not found')}</Typography><Button onClick={() => navigate('/')}>{t('Back')}</Button></Container>;

    const socialLinks = typeof post.user?.social_links === 'object' ? post.user.social_links : {};

    return (
        <Container maxWidth="lg" sx={{ py: { xs: 2, sm: 4 }, mb: { xs: 6, md: 10 }, px: { xs: 1.5, sm: 3 } }}>
            {/* Header / Navigation */}
            <Box sx={{ mb: 3, position: 'relative', zIndex: 1600 }}>
                <Button startIcon={<ArrowBackIcon />} onClick={() => navigate(-1)} sx={{ color: 'text.secondary', fontWeight: 700 }}>
                    {t('Back')}
                </Button>
            </Box>

            {/* Main Content Card */}
            <Card sx={{
                borderRadius: '24px',
                background: theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.4)' : '#ffffff',
                backdropFilter: theme.palette.mode === 'dark' ? 'blur(20px)' : 'none',
                border: '1px solid',
                borderColor: 'divider',
                overflow: 'hidden',
                mb: 6
            }}>
                {/* Media Container */}
                {post.type !== 'thought' && (
                    <Box sx={{
                        bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.3)' : 'action.hover',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        minHeight: { xs: '300px', md: '500px' },
                        position: 'relative'
                    }}>
                        {post.type === 'image' ? (
                            <>
                                <Box
                                    onClick={(e) => post.link_url && handleLinkClick(e, post.link_url)}
                                    sx={{ display: 'block', maxWidth: '100%', cursor: post.link_url ? 'pointer' : 'default' }}
                                >
                                    <img
                                        src={`/api${post.file_path}`}
                                        alt={post.title}
                                        style={{ maxWidth: '100%', maxHeight: '85vh', display: 'block', objectFit: 'contain' }}
                                    />
                                </Box>
                                <Button
                                    variant="contained"
                                    startIcon={<OpenInNewIcon />}
                                    href={`/api${post.file_path}`}
                                    target="_blank"
                                    sx={{ position: 'absolute', bottom: 16, right: 16, bgcolor: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
                                >
                                    {t('View Original')}
                                </Button>
                            </>
                        ) : post.type === 'music' ? (
                            <Box sx={{ width: '100%', maxWidth: '600px', p: 4 }}>
                                <audio controls style={{ width: '100%' }}>
                                    <source src={`/api${post.file_path}`} />
                                </audio>
                            </Box>
                        ) : (
                            <Typography color="text.secondary">{t('Unknown Media Type')}</Typography>
                        )}
                    </Box>
                )}

                {/* Post Information */}
                <CardContent sx={{ p: { xs: 3, md: 5 } }}>
                    <Stack spacing={4}>
                        <Box>
                            <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, fontSize: { xs: '2rem', md: '3rem' }, letterSpacing: '-0.02em' }}>
                                {post.title}
                            </Typography>
                            {post.is_promoted && (
                                <Box sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 0.5,
                                    color: 'primary.main',
                                    mb: 2,
                                    fontSize: '0.8rem',
                                    fontWeight: 800,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.05em'
                                }}>
                                    <AdIcon sx={{ fontSize: 18 }} /> {t('Promoted')}
                                </Box>
                            )}
                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'flex-start', sm: 'center' }} sx={{ mb: 3 }}>
                                <Box
                                    component={post.user?.username ? Link : 'div'}
                                    to={post.user?.username ? `/users/${post.user.username}` : '#'}
                                    sx={{
                                        textDecoration: 'none',
                                        color: 'inherit',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 2,
                                        '&:hover': post.user?.username ? {
                                            '& .author-name': { color: 'primary.light' }
                                        } : {}
                                    }}
                                >
                                    <Avatar
                                        src={post.user?.icon_path ? `/api${post.user.icon_path}` : undefined}
                                        sx={{ width: 44, height: 44, bgcolor: 'primary.main' }}
                                    >
                                        {!post.user?.icon_path && (post.user?.username?.charAt(0).toUpperCase() || 'U')}
                                    </Avatar>
                                    <Box>
                                        <Typography variant="h6" className="author-name" sx={{ fontWeight: 700, lineHeight: 1.2, transition: 'color 0.2s', display: 'flex', alignItems: 'baseline', gap: 1.5 }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                {post.user?.display_name || post.user?.username || t('Unknown')}
                                                {post.user?.roles?.map(r => (
                                                    <RoleBadge key={r.id} role={r} size="medium" />
                                                ))}
                                            </Box>
                                            {post.user?.display_name && (
                                                <Typography variant="caption" sx={{ fontSize: '0.9rem', opacity: 0.6, fontWeight: 400 }}>
                                                    @{post.user.username}
                                                </Typography>
                                            )}
                                        </Typography>

                                        <Typography variant="caption" color="text.secondary">
                                            {t('Post Date:')} {post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}
                                        </Typography>
                                    </Box>
                                </Box>
                                <Divider orientation="vertical" flexItem sx={{ opacity: 0.1, mx: 1 }} />
                                <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                                    {Object.entries(socialLinks || {}).map(([key, val]) => val && (
                                        <Button
                                            key={key} size="small" variant="text"
                                            href={formatLink(key, val)}
                                            target="_blank" sx={{ color: 'secondary.main', textTransform: 'capitalize', fontWeight: 700, p: 0, minWidth: 0, mr: 1 }}
                                        >
                                            #{key}
                                        </Button>
                                    ))}
                                </Stack>
                                {currentUser && currentUser.id === post.user_id && (
                                    <Button
                                        size="small"
                                        variant={isInPortfolio ? "contained" : "outlined"}
                                        color="secondary"
                                        startIcon={isInPortfolio ? <StarIcon /> : <StarBorderIcon />}
                                        onClick={togglePortfolio}
                                        sx={{ ml: 'auto', borderRadius: '20px' }}
                                    >
                                        {isInPortfolio ? t('Featured in Portfolio') : t('Add to Portfolio')}
                                    </Button>
                                )}
                            </Stack>

                            <Box sx={{
                                color: 'text.secondary',
                                opacity: 0.9,
                                ...(post.type === 'thought' && {
                                    p: { xs: 2.5, sm: 4 },
                                    borderRadius: '16px',
                                    background: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(99, 102, 241, 0.08)',
                                    borderLeft: '4px solid',
                                    borderColor: 'primary.main',
                                    fontStyle: 'italic'
                                })
                            }}>
                                <MarkdownRenderer
                                    content={post.description}
                                    fontSize={post.type === 'thought' ? '1.5rem' : '1.2rem'}
                                />
                            </Box>

                            <Box sx={{ mt: 3, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                                {(Array.isArray(post.reactions) ? post.reactions : []).map((reaction) => (
                                    <Button
                                        key={`reaction-${reaction.emoji}`}
                                        size="small"
                                        variant={reaction.me ? 'contained' : 'outlined'}
                                        onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            handleToggleReaction(reaction.emoji);
                                        }}
                                        sx={{
                                            minWidth: 'auto',
                                            px: 1.25,
                                            py: 0.25,
                                            borderRadius: '999px',
                                            textTransform: 'none',
                                            fontSize: '0.85rem'
                                        }}
                                    >
                                        <Box component="span" sx={{ mr: 0.5 }}>{reaction.emoji}</Box>
                                        {reaction.count}
                                    </Button>
                                ))}
                                <Tooltip title={token ? 'リアクションを追加' : 'リアクションするにはログインが必要です'}>
                                    <span>
                                        <IconButton
                                            size="small"
                                            onClick={handleOpenReactionPicker}
                                            disabled={!token}
                                            sx={{
                                                border: '1px solid',
                                                borderColor: 'divider',
                                                bgcolor: 'background.paper'
                                            }}
                                        >
                                            <EmojiEmotionsOutlinedIcon fontSize="small" />
                                        </IconButton>
                                    </span>
                                </Tooltip>
                            </Box>
                        </Box>
                    </Stack>
                </CardContent>
            </Card>

            {/* BBS Threads Section */}
            <Box id="threads-section">
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ xs: 'flex-start', sm: 'center' }} sx={{ mb: 4 }}>
                    <ForumIcon color="primary" sx={{ fontSize: { xs: 24, sm: 32 } }} />
                    <Typography variant="h4" sx={{ fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: { xs: '1.6rem', sm: '2rem', md: '2.2rem' } }}>
                        Threads <Typography component="span" variant="h4" sx={{ opacity: 0.2 }}>({threads.length})</Typography>
                    </Typography>
                </Stack>

                {/* New Thread Input */}
                {currentUser ? (
                    <Paper sx={{
                        p: { xs: 2, sm: 3 },
                        mb: 6,
                        borderRadius: '24px',
                        background: theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.2)' : '#ffffff',
                        border: '1px solid',
                        borderColor: 'divider'
                    }}>
                        <TextField
                            fullWidth multiline rows={3} variant="standard"
                            placeholder={t('Share your thoughts or feelings about this work...')}
                            value={newThreadContent}
                            onChange={(e) => setNewThreadContent(e.target.value)}
                            sx={{ mb: 2 }}
                            InputProps={{ disableUnderline: true, sx: { fontSize: '1.1rem' } }}
                        />
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <Button
                                variant="contained" onClick={() => handleAction(newThreadContent)}
                                disabled={actionLoading || !newThreadContent.trim()}
                                startIcon={<SendIcon />}
                                sx={{ borderRadius: '12px', px: 4 }}
                            >
                                {t('Start New Thread')}
                            </Button>
                        </Box>
                    </Paper>
                ) : (
                    <Box sx={{ mb: 6, p: 3, textAlign: 'center', border: '1px dashed', borderColor: 'divider', borderRadius: '24px' }}>
                        <Typography color="text.secondary">{t('Login to start a thread.')}</Typography>
                    </Box>
                )}

                {/* Render Threads like a BBS Board */}
                <Stack spacing={4}>
                    {threads.length > 0 ? (
                        threads.map((thread, tIndex) => {
                            const allPostsInThread = [thread, ...flattenReplies(thread.replies || [])];
                            const threadStarter = thread.user?.username || t('Anonymous');
                            return (
                                <Paper key={thread.id} sx={{
                                    p: 3,
                                    borderRadius: '16px',
                                    background: (theme) => theme.palette.mode === 'dark' ? 'rgba(15, 23, 42, 0.4)' : '#fff',
                                    border: '1px solid',
                                    borderColor: 'divider',
                                    boxShadow: (theme) => theme.palette.mode === 'dark' ? 'none' : '0 4px 12px rgba(0,0,0,0.05)'
                                }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, borderBottom: '1px solid', borderColor: 'divider', pb: 1 }}>
                                        <Chip label={`${t('Thread #')}${tIndex + 1}`} size="small" sx={{ bgcolor: 'primary.main', color: '#fff', fontWeight: 700 }} />
                                        <Typography
                                            component={thread.user?.username ? Link : 'span'}
                                            to={thread.user?.username ? `/users/${thread.user.username}` : '#'}
                                            variant="subtitle2"
                                            sx={{
                                            fontWeight: 800,
                                            opacity: 0.8,
                                            color: 'inherit',
                                            textDecoration: 'none',
                                            '&:hover': thread.user?.username ? { opacity: 1, textDecoration: 'underline' } : {}
                                        }}
                                    >
                                            {t('Conversation started by @', { username: threadStarter })}
                                        </Typography>
                                    </Box>

                                    <Box sx={{ pl: { xs: 0, sm: 2 } }}>
                                        {allPostsInThread.map((p, pIndex) => renderBBSPost(p, pIndex, thread.id))}
                                    </Box>
                                </Paper>
                            );
                        })
                ) : (
                    <Box sx={{ py: 10, textAlign: 'center', opacity: 0.2 }}>
                        <Typography variant="h5">{t('No threads yet.')}</Typography>
                    </Box>
                )}
            </Stack>
        </Box>

            <Popover
                open={reactionPicker.open}
                anchorEl={reactionPicker.anchorEl}
                onClose={handleCloseReactionPicker}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                PaperProps={{ sx: { p: 1, borderRadius: 2, maxWidth: 260 } }}
            >
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {REACTION_EMOJI_OPTIONS.map((emoji) => (
                        <Button
                            key={emoji}
                            size="small"
                            variant="text"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleToggleReaction(emoji);
                                handleCloseReactionPicker();
                            }}
                            sx={{ minWidth: 36, fontSize: '1.1rem' }}
                        >
                            {emoji}
                        </Button>
                    ))}
                </Box>
            </Popover>

            <LinkConfirmDialog
                open={confirmOpen}
                url={targetUrl}
                onClose={() => setConfirmOpen(false)}
                onConfirm={handleConfirmLink}
            />
        </Container>
    );
};

export default PostDetail;
