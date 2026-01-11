import React, { useEffect, useState, useCallback, useRef } from 'react';
import axios from 'axios';
import { Container, Typography, Box, CircularProgress, Fab, Button, Stack, IconButton, Menu, MenuItem, Checkbox, ListItemText, Tooltip, Dialog, Paper, List, ListItem, ListItemAvatar, Divider, Popover, useMediaQuery, useTheme } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import FilterListIcon from '@mui/icons-material/FilterList';
import AdIcon from '@mui/icons-material/Campaign';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import EmojiEmotionsOutlinedIcon from '@mui/icons-material/EmojiEmotionsOutlined';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Masonry } from '@mui/lab';
import PostCard from './PostCard';
import { Avatar, Card, CardActionArea, CardContent } from '@mui/material';
import LinkConfirmDialog from './LinkConfirmDialog';
import MarkdownRenderer from './MarkdownRenderer';
import { io } from 'socket.io-client';
import { jwtDecode } from 'jwt-decode';
import ConstellationDialog from './ConstellationDialog';
import ReportDialog from './ReportDialog';
import LiveTypingCard from './LiveTypingCard';
import randomIntroduce from '../randomintroduce.json';
import UpdateNotification from './UpdateNotification';

const REACTION_EMOJI_OPTIONS = [
    '\u{1F44D}', '\u{2764}\u{FE0F}', '\u{1F602}', '\u{1F389}', '\u{1F62E}', '\u{1F622}', '\u{1F440}', '\u{1F525}', '\u{2728}', '\u{1F64F}', '\u{1F621}', '\u{1F914}', '\u{1F4AF}', '\u{1F49C}', '\u{1F44F}'
];
const NOTIFICATION_PROMPT_DISMISSED_KEY = 'notification_prompt_dismissed_at';
const NOTIFICATION_PROMPT_LAST_SHOWN_KEY = 'notification_prompt_last_shown_at';

const Home = () => {
    const { t, i18n } = useTranslation();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const hasToken = Boolean(localStorage.getItem('token'));
    const navigate = useNavigate();
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [hasUserScrolled, setHasUserScrolled] = useState(false);
    const [isRestored, setIsRestored] = useState(false);
    const [viewMode, setViewMode] = useState(() => localStorage.getItem('home_view_mode') || 'gallery'); // 'gallery' | 'timeline'
    const [timelineFilter, setTimelineFilter] = useState(() => localStorage.getItem('home_timeline_filter') || 'all');
    const [filterAnchorEl, setFilterAnchorEl] = useState(null);
    const [linkDialog, setLinkDialog] = useState({ open: false, url: '' });
    const [linkPreviews, setLinkPreviews] = useState({});
    const [imagePreview, setImagePreview] = useState({ open: false, src: '', alt: '' });
    const [clockTime, setClockTime] = useState(new Date());
    const [trendTags, setTrendTags] = useState([]);
    const [dailyRanking, setDailyRanking] = useState([]);
    const [reports, setReports] = useState([]);
    const [nowOnAir, setNowOnAir] = useState(null);
    const [liveStatus, setLiveStatus] = useState({ live: false, startedAt: null });
    const [actionAnchorEl, setActionAnchorEl] = useState(null);
    const [actionPost, setActionPost] = useState(null);
    const [reportDialogOpen, setReportDialogOpen] = useState(false);
    const [reportTarget, setReportTarget] = useState(null);
    const [isInPortfolio, setIsInPortfolio] = useState(false);
    const [constellationOpen, setConstellationOpen] = useState(false);
    // Standardized: Infinite scroll is now always enabled for gallery
    const [disableGalleryView, setDisableGalleryView] = useState(() => localStorage.getItem('experimental_disable_gallery_view') === 'true');
    const [enableRecommendedTimeline, setEnableRecommendedTimeline] = useState(() => localStorage.getItem('experimental_recommended_timeline') === 'true');
    const [enableFederationTimeline, setEnableFederationTimeline] = useState(() => localStorage.getItem('experimental_federation_timeline') === 'true');
    const [enablePostMotion, setEnablePostMotion] = useState(() => localStorage.getItem('experimental_post_motion') === 'true');
    const [isLiveTypingEnabled, setIsLiveTypingEnabled] = useState(() => localStorage.getItem('experimental_live_typing') === 'true');
    const [liveTypers, setLiveTypers] = useState({});
    const [enteringPostIds, setEnteringPostIds] = useState(() => new Set());
    const [exitingPostIds, setExitingPostIds] = useState(() => new Set());
    const [reactionPicker, setReactionPicker] = useState({ open: false, anchorEl: null, postId: null });

    // Landing Page State
    const [showLanding, setShowLanding] = useState(() => {
        const hasSeenIntro = localStorage.getItem('intro_dismissed') === 'true';
        return !Boolean(localStorage.getItem('token')) && !hasSeenIntro;
    });
    const [randomQuote, setRandomQuote] = useState('');
    const [updateModalOpen, setUpdateModalOpen] = useState(false);
    const APP_VERSION = '2026.1.4';

    useEffect(() => {
        if (showLanding) {
            const lang = i18n.language && i18n.language.startsWith('ja') ? 'ja' : 'en';
            const quotes = randomIntroduce[lang] || randomIntroduce['en'];
            const quote = quotes[Math.floor(Math.random() * quotes.length)];
            setRandomQuote(quote);
        }
    }, [showLanding, i18n.language]);

    const handleDismissLanding = () => {
        localStorage.setItem('intro_dismissed', 'true');
        setShowLanding(false);
    };

    useEffect(() => {
        if (hasToken) {
            const lastSeen = localStorage.getItem('lastSeenUpdateVersion');
            if (lastSeen !== APP_VERSION) {
                setUpdateModalOpen(true);
            }
        }
    }, [hasToken]);

    const handleCloseUpdateModal = () => {
        localStorage.setItem('lastSeenUpdateVersion', APP_VERSION);
        setUpdateModalOpen(false);
    };
    const canShowRecommended = enableRecommendedTimeline && hasToken;
    const canShowFederation = enableFederationTimeline && hasToken;
    const isTimelineView = viewMode === 'timeline' || viewMode === 'recommended' || viewMode === 'federation';
    const actionMenuOpen = Boolean(actionAnchorEl);
    const token = localStorage.getItem('token');
    let currentUser = null;
    if (token) {
        try {
            const decoded = jwtDecode(token);
            currentUser = { id: decoded.userId, username: decoded.username };
        } catch (e) {
            currentUser = null;
        }
    }
    const addEnteringPost = useCallback((postId) => {
        if (!enablePostMotion || !postId) return;
        setEnteringPostIds(prev => {
            const next = new Set(prev);
            next.add(postId);
            return next;
        });
        setTimeout(() => {
            setEnteringPostIds(prev => {
                const next = new Set(prev);
                next.delete(postId);
                return next;
            });
        }, 360);
    }, [enablePostMotion]);

    const removePostWithMotion = useCallback((postId, removeFn) => {
        if (!postId || typeof removeFn !== 'function') return;
        if (!enablePostMotion) {
            removeFn();
            return;
        }
        setExitingPostIds(prev => {
            const next = new Set(prev);
            next.add(postId);
            return next;
        });
        setTimeout(() => {
            removeFn();
            setExitingPostIds(prev => {
                const next = new Set(prev);
                next.delete(postId);
                return next;
            });
        }, 260);
    }, [enablePostMotion]);

    const urlBase64ToUint8Array = (base64String) => {
        const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
        const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
    };

    const fetchPosts = useCallback(async (pageNum, isInitial = false) => {
        if (isInitial) setLoading(true);
        else setLoadingMore(true);

        try {
            const endpoint = viewMode === 'recommended'
                ? '/api/posts/recommended'
                : viewMode === 'federation'
                    ? '/api/federation/timeline'
                    : '/api/posts';
            const res = await axios.get(`${endpoint}?page=${pageNum}&limit=20&t=${Date.now()}`);
            const data = res.data;

            if (isInitial) {
                const fetchedPosts = Array.isArray(data) ? data : (data.posts || []);
                setPosts(fetchedPosts);
            } else {
                const newPosts = Array.isArray(data) ? data : (data.posts || []);
                setPosts(prev => {
                    const existingIds = new Set(prev.map(p => p.id));
                    const uniqueNewPosts = newPosts.filter(p => !existingIds.has(p.id));
                    return [...prev, ...uniqueNewPosts];
                });
            }

            setHasMore(data.hasMore || false);
        } catch (err) {
            console.error('Error fetching posts:', err);
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }, [viewMode, addEnteringPost, removePostWithMotion]);

    const observer = useRef();
    const lastLoadScrollY = useRef(0);
    const lastPostElementRef = useCallback(node => {
        if (loading || loadingMore) return;
        if (observer.current) observer.current.disconnect();
        observer.current = new IntersectionObserver(entries => {
            const currentScrollY = window.scrollY || document.documentElement.scrollTop || 0;
            const scrolledSinceLastLoad = currentScrollY > lastLoadScrollY.current + 20;
            if (entries[0].isIntersecting && hasMore && hasUserScrolled && scrolledSinceLastLoad) {
                const nextPage = page + 1;
                lastLoadScrollY.current = currentScrollY;
                setPage(nextPage);
                fetchPosts(nextPage);
            }
        });
        if (node) observer.current.observe(node);
    }, [loading, loadingMore, hasMore, page, fetchPosts, hasUserScrolled]);

    useEffect(() => {
        if (viewMode === 'recommended' || viewMode === 'federation') {
            setPosts([]);
            setPage(1);
            setHasMore(false);
            sessionStorage.removeItem('home_fresh_visit');
            fetchPosts(1, true);
            return;
        }
        const cachedPosts = sessionStorage.getItem('home_posts');
        const cachedPage = sessionStorage.getItem('home_page');
        const cachedHasMore = sessionStorage.getItem('home_hasMore');
        const scrollPos = sessionStorage.getItem('home_scroll_pos');

        // Check if we came here from a direct link click (which reset state) or browser back
        const isFreshVisit = sessionStorage.getItem('home_fresh_visit') === 'true';

        if (cachedPosts && !isFreshVisit) {
            setPosts(JSON.parse(cachedPosts));
            setPage(parseInt(cachedPage || '1'));
            setHasMore(cachedHasMore === 'true');
            setLoading(false);
            setIsRestored(true);

            // Restore scroll position with multiple attempts to handle Masonry layout shifts
            if (scrollPos) {
                const targetScroll = parseInt(scrollPos);
                let attempts = 0;
                const maxAttempts = 5;
                setHasUserScrolled(true);

                const tryScroll = () => {
                    window.scrollTo(0, targetScroll);
                    attempts++;
                    if (attempts < maxAttempts) {
                        setTimeout(tryScroll, 150 * attempts);
                    }
                };
                setTimeout(tryScroll, 100);
            }
        } else {
            sessionStorage.removeItem('home_fresh_visit');
            fetchPosts(1, true);
        }
    }, [fetchPosts, viewMode]);


    const viewModeRef = useRef(viewMode);

    useEffect(() => {
        viewModeRef.current = viewMode;
    }, [viewMode]);

    useEffect(() => {
        const socket = io();

        if (isLiveTypingEnabled) {
            socket.emit('join-experimental-room');
            socket.on('live-typing-update', (payload) => {
                setLiveTypers(prev => ({ ...prev, [payload.user.id]: { ...payload, timestamp: Date.now() } }));
            });
        }

        socket.on('new-post', (incomingPost) => {
            if (!incomingPost || !incomingPost.id) return;
            addEnteringPost(incomingPost.id);
            setPosts(prev => {
                const exists = prev.some(p => p.id === incomingPost.id);
                if (exists) return prev;
                return [incomingPost, ...prev];
            });
        });

        socket.on('federation-new-post', (incomingPost) => {
            if (viewModeRef.current !== 'federation') return;
            if (!incomingPost || !incomingPost.id) return;
            addEnteringPost(incomingPost.id);
            setPosts(prev => {
                const exists = prev.some(p => p.id === incomingPost.id);
                if (exists) return prev;
                return [incomingPost, ...prev];
            });
        });

        socket.on('federation-delete-post', (payload) => {
            if (viewModeRef.current !== 'federation') return;
            const id = payload?.id;
            if (!id) return;
            removePostWithMotion(id, () => {
                setPosts(prev => prev.filter(p => p.id !== id));
            });
        });

        socket.on('delete-post', (payload) => {
            const id = payload?.id;
            if (!id) return;
            removePostWithMotion(id, () => {
                setPosts(prev => prev.filter(p => p.id !== id));
            });
        });

        socket.on('live-status', (payload) => {
            setLiveStatus({
                live: Boolean(payload?.live),
                startedAt: payload?.startedAt || null
            });
        });

        return () => {
            if (isLiveTypingEnabled) {
                socket.emit('leave-experimental-room');
            }
            socket.disconnect();
        };
    }, [viewMode, removePostWithMotion, addEnteringPost, isLiveTypingEnabled]);

    useEffect(() => {
        if (!isLiveTypingEnabled) return;
        const interval = setInterval(() => {
            setLiveTypers(prev => {
                const now = Date.now();
                const next = {};
                let changed = false;
                Object.values(prev).forEach(t => {
                    if (now - t.timestamp < 3000) { next[t.user.id] = t; } // Clear after 3s inactivity
                    else { changed = true; }
                });
                return changed ? next : prev;
            });
        }, 1000);
        return () => clearInterval(interval);
    }, [isLiveTypingEnabled]);

    useEffect(() => {
        let active = true;
        axios.get('/api/live/status')
            .then((res) => {
                if (!active) return;
                setLiveStatus({
                    live: Boolean(res.data?.live),
                    startedAt: res.data?.startedAt || null
                });
            })
            .catch(() => { });
        return () => {
            active = false;
        };
    }, []);


    // Save state whenever it changes
    useEffect(() => {
        if (viewMode === 'recommended' || viewMode === 'federation') return;
        if (posts.length > 0) {
            sessionStorage.setItem('home_posts', JSON.stringify(posts));
            sessionStorage.setItem('home_page', page.toString());
            sessionStorage.setItem('home_hasMore', hasMore.toString());
        }
    }, [posts, page, hasMore, viewMode]);

    // Save scroll position on scroll
    useEffect(() => {
        const handleScroll = () => {
            if (!hasUserScrolled && window.scrollY > 0) {
                setHasUserScrolled(true);
            }
            // Debounce or just save if not 0 (0 might be recorded incorrectly wﾃ､hrend navigation)
            if (window.scrollY > 0) {
                sessionStorage.setItem('home_scroll_pos', window.scrollY.toString());
            }
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, [hasUserScrolled]);

    // Fetch link previews for timeline view
    useEffect(() => {
        if (!isTimelineView) return;
        const timelinePosts = timelineFilter === 'all' ? posts : posts.filter(p => p.type === timelineFilter);
        const urls = timelinePosts.map(p => p.link_url).filter(Boolean);
        const uniqueUrls = [...new Set(urls)].filter(u => !linkPreviews[u]);
        if (uniqueUrls.length === 0) return;

        uniqueUrls.forEach(async (url) => {
            try {
                const res = await axios.get('/api/link-preview', { params: { url } });
                setLinkPreviews(prev => ({ ...prev, [url]: res.data }));
            } catch (err) {
                console.error('Link preview fetch failed:', err);
                setLinkPreviews(prev => ({ ...prev, [url]: null }));
            }
        });
    }, [posts, isTimelineView, linkPreviews, timelineFilter]);

    useEffect(() => {
        const timer = setInterval(() => setClockTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const handleExperimentalChange = () => {
            setDisableGalleryView(localStorage.getItem('experimental_disable_gallery_view') === 'true');
            setEnableRecommendedTimeline(localStorage.getItem('experimental_recommended_timeline') === 'true');
            setEnableFederationTimeline(localStorage.getItem('experimental_federation_timeline') === 'true');
            setEnablePostMotion(localStorage.getItem('experimental_post_motion') === 'true');
            setIsLiveTypingEnabled(localStorage.getItem('experimental_live_typing') === 'true');
        };
        window.addEventListener('experimental-settings-change', handleExperimentalChange);
        window.addEventListener('storage', handleExperimentalChange);
        return () => {
            window.removeEventListener('experimental-settings-change', handleExperimentalChange);
            window.removeEventListener('storage', handleExperimentalChange);
        };
    }, []);

    useEffect(() => {
        if (disableGalleryView && viewMode === 'gallery') {
            handleChangeView('timeline');
        }
    }, [disableGalleryView, viewMode]);

    useEffect(() => {
        if (!canShowRecommended && viewMode === 'recommended') {
            handleChangeView('timeline');
        }
    }, [canShowRecommended, viewMode]);

    useEffect(() => {
        if (!canShowFederation && viewMode === 'federation') {
            handleChangeView('timeline');
        }
    }, [canShowFederation, viewMode]);

    useEffect(() => {
        if (!isTimelineView) return;
        const fetchSidebarData = async () => {
            try {
                const [trendsRes, rankingRes, reportsRes] = await Promise.all([
                    axios.get('/api/trends/hashtags', { params: { limit: 8 } }),
                    axios.get('/api/rankings/daily-posts', { params: { limit: 5 } }),
                    axios.get('/api/reports', { params: { limit: 5 } })
                ]);
                setTrendTags(trendsRes.data || []);
                setDailyRanking(rankingRes.data || []);
                setReports(reportsRes.data || []);
            } catch (err) {
                console.error('Failed to load sidebar data:', err);
            }
        };
        fetchSidebarData();
    }, [isTimelineView]);

    useEffect(() => {
        if (!isTimelineView) return;
        const fetchNowOnAir = async () => {
            try {
                const res = await axios.get('/api/tv/now');
                setNowOnAir(res.data || null);
            } catch (err) {
                setNowOnAir(null);
            }
        };
        fetchNowOnAir();
    }, [isTimelineView]);

    useEffect(() => {
        if (!actionMenuOpen || !actionPost || !currentUser) return;
        if (actionPost.user?.id !== currentUser.id) return;
        const checkPortfolioStatus = async () => {
            try {
                const res = await axios.get(`/api/portfolio/check/${actionPost.id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setIsInPortfolio(res.data.is_in_portfolio);
            } catch (e) { }
        };
        checkPortfolioStatus();
    }, [actionMenuOpen, actionPost, currentUser, token]);


    const handleLoadMore = (e) => {
        if (e) e.preventDefault();
        if (!loadingMore && hasMore) {
            const nextPage = page + 1;
            setPage(nextPage);
            fetchPosts(nextPage);
        }
    };

    const handleOpenActionMenu = (event, post) => {
        event.preventDefault();
        event.stopPropagation();
        setActionAnchorEl(event.currentTarget);
        setActionPost(post);
    };

    const handleCloseActionMenu = () => {
        setActionAnchorEl(null);
    };

    const handleOpenReport = () => {
        if (!actionPost) return;
        setReportTarget(actionPost);
        setReportDialogOpen(true);
        handleCloseActionMenu();
    };

    const handleCloseReport = (submitted) => {
        setReportDialogOpen(false);
        setReportTarget(null);
        if (submitted) {
            alert(t('Report submitted'));
        }
    };

    const handleTogglePortfolio = async (e) => {
        e.stopPropagation();
        handleCloseActionMenu();
        if (!actionPost || !token) return;
        try {
            if (isInPortfolio) {
                await axios.delete(`/api/portfolio/items/${actionPost.id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setIsInPortfolio(false);
            } else {
                await axios.post('/api/portfolio/items', { post_id: actionPost.id }, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setIsInPortfolio(true);
            }
        } catch (err) {
            console.error('Portfolio toggle failed:', err);
        }
    };

    const handleOpenConstellation = (e) => {
        e.stopPropagation();
        handleCloseActionMenu();
        setConstellationOpen(true);
    };

    const handleDeleteFromTimeline = async (e) => {
        e.stopPropagation();
        handleCloseActionMenu();
        if (!actionPost || !token) return;
        if (window.confirm(t('Are you sure you want to delete this post?'))) {
            try {
                await axios.delete(`/api/posts/${actionPost.id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                handleDeletePost(actionPost.id);
            } catch (err) {
                console.error('Failed to delete post', err);
                alert(t('Failed to delete post'));
            }
        }
    };

    const handleDeletePost = (postId) => {
        removePostWithMotion(postId, () => {
            setPosts(prev => prev.filter(p => p.id !== postId));
        });
    };

    const updatePostReactions = (postId, reactions) => {
        setPosts(prev => prev.map(post => post.id === postId ? { ...post, reactions } : post));
    };

    const handleOpenReactionPicker = (event, postId) => {
        event.preventDefault();
        event.stopPropagation();
        setReactionPicker({ open: true, anchorEl: event.currentTarget, postId });
    };

    const handleCloseReactionPicker = () => {
        setReactionPicker({ open: false, anchorEl: null, postId: null });
    };

    const handleToggleReaction = async (postId, emoji) => {
        if (!token) {
            alert('リアクションするにはログインが必要です。');
            return;
        }
        try {
            const res = await axios.post('/api/reactions', { post_id: postId, emoji }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            updatePostReactions(postId, res.data.reactions || []);
        } catch (err) {
            console.error('Failed to toggle reaction:', err);
            alert('リアクションに失敗しました。');
        }
    };
    const handleChangeView = (mode) => {
        setViewMode(mode);
        localStorage.setItem('home_view_mode', mode);
        sessionStorage.removeItem('home_posts');
        sessionStorage.removeItem('home_page');
        sessionStorage.removeItem('home_hasMore');
        sessionStorage.removeItem('home_scroll_pos');
    };

    const handleChangeTimelineFilter = (filter) => {
        setTimelineFilter(filter);
        localStorage.setItem('home_timeline_filter', filter);
    };

    const handleOpenFilterMenu = (event) => {
        setFilterAnchorEl(event.currentTarget);
    };

    const handleCloseFilterMenu = () => {
        setFilterAnchorEl(null);
    };

    const filteredTimelinePosts = timelineFilter === 'all'
        ? posts
        : posts.filter(post => post.type === timelineFilter);

    const timelineFilters = [
        { value: 'all', label: t('All') },
        { value: 'thought', label: t('Thought') },
        { value: 'image', label: t('Image') },
        { value: 'music', label: t('Music') },
        { value: 'novel', label: t('Novel') }
    ];

    const renderTimeline = () => (
        <Stack spacing={2.5}>
            {isLiveTypingEnabled && <LiveTypingCard typers={liveTypers} />}
            {filteredTimelinePosts.map((post, idx) => {
                const detailPath = post.type === 'novel' ? `/novels/${post.id}` : `/posts/${post.id}`;
                const isExternalUser = viewMode === 'federation' || post.user?.is_external === true;
                const federationHandle = isExternalUser ? (post.user?.federation_handle || '') : '';
                const federationHost = federationHandle ? federationHandle.split('@').slice(-1)[0] : '';
                // 騾｣蜷医ち繧､繝繝ｩ繧､繝ｳ縺ｧ繧ゅΘ繝ｼ繧ｶ繝ｼ繝励Ο繝輔∈縺ｮLink縺ｫ謌ｻ縺・
                const profilePath = isExternalUser && federationHandle
                    ? `/federation/profile?handle=${encodeURIComponent(federationHandle)}`
                    : (post.user?.username ? `/users/${post.user.username}` : '#');
                const avatarSrc = post.user?.icon_path
                    ? (isExternalUser ? post.user.icon_path : `/api${post.user.icon_path}`)
                    : undefined;
                const displayHandle = isExternalUser && federationHandle
                    ? federationHandle.replace(/^@/, '')
                    : (post.user?.username || 'unknown');
                const detailLink = isExternalUser ? (post.link_url || '#') : detailPath;
                // 騾｣蜷医ち繧､繝繝ｩ繧､繝ｳ縺ｯ繝ｪ繝ｳ繧ｯ縺ｪ縺・
                const detailComponent = (isExternalUser && viewMode === 'federation') ? 'div' : Link;
                const detailComponentProps = (isExternalUser && viewMode === 'federation') ? {} : (isExternalUser
                    ? { href: detailLink, target: '_blank', rel: 'noopener noreferrer' }
                    : { to: detailLink });
                const isEntering = enablePostMotion && enteringPostIds.has(post.id);
                const isExiting = enablePostMotion && exitingPostIds.has(post.id);
                const isOwner = currentUser?.id && post.user?.id === currentUser.id && !isExternalUser;
                const reactions = Array.isArray(post.reactions) ? post.reactions : [];
                const canReact = hasToken && !isExternalUser;
                const reactionDisabledReason = !hasToken
                    ? 'リアクションするにはログインが必要です。'
                    : (isExternalUser ? '外部ユーザーにはリアクションできません。' : '');
                return (
                    <Box
                        sx={{
                            animation: isEntering ? 'postSlideIn 320ms ease-out' : isExiting ? 'postSlideOut 240ms ease-in' : 'none',
                            animationFillMode: isExiting ? 'forwards' : 'both',
                            '@keyframes postSlideIn': {
                                from: { opacity: 0, transform: 'translateY(16px)' },
                                to: { opacity: 1, transform: 'translateY(0)' }
                            },
                            '@keyframes postSlideOut': {
                                from: { opacity: 1, transform: 'translateY(0)' },
                                to: { opacity: 0, transform: 'translateY(-8px)' }
                            }
                        }}
                    >
                        <Card
                            sx={{
                                borderRadius: 2,
                                border: '1px solid',
                                borderColor: 'divider',
                                bgcolor: theme.palette.mode === 'dark' ? 'rgba(15, 23, 42, 0.55)' : '#ffffff',
                                boxShadow: theme.palette.mode === 'dark' ? '0 6px 18px rgba(0,0,0,0.25)' : '0 6px 18px rgba(0,0,0,0.08)',
                                overflow: 'hidden',
                                position: 'relative'
                            }}
                        >
                            {post.user?.id && (
                                <IconButton
                                    size="small"
                                    onClick={(e) => handleOpenActionMenu(e, post)}
                                    onMouseDown={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                    }}
                                    onTouchStart={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                    }}
                                    sx={{
                                        position: 'absolute',
                                        top: 10,
                                        right: 10,
                                        zIndex: 2,
                                        bgcolor: 'background.paper',
                                        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                                        '&:hover': { bgcolor: 'action.hover' }
                                    }}
                                >
                                    <MoreVertIcon fontSize="small" />
                                </IconButton>
                            )}
                            <CardActionArea
                                component={detailComponent}
                                {...detailComponentProps}
                                sx={{
                                    textDecoration: 'none',
                                    color: 'inherit',
                                    transition: 'transform 0.1s ease, box-shadow 0.2s ease',
                                    '&:hover': {
                                        transform: 'translateY(-2px)',
                                        boxShadow: '0 10px 24px rgba(0,0,0,0.12)'
                                    }
                                }}
                            >
                                <CardContent sx={{ p: 2.5 }}>
                                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
                                        {(isExternalUser && viewMode === 'federation') ? (
                                            <Avatar
                                                src={avatarSrc}
                                                sx={{ textDecoration: 'none' }}
                                            >
                                                {!post.user?.icon_path && (post.user?.display_name || post.user?.username || 'U').charAt(0).toUpperCase()}
                                            </Avatar>
                                        ) : (
                                            <Avatar
                                                component={Link}
                                                to={profilePath}
                                                onClick={(e) => {
                                                    if (profilePath === '#') {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                    }
                                                }}
                                                src={avatarSrc}
                                                sx={{ textDecoration: 'none' }}
                                            >
                                                {!post.user?.icon_path && (post.user?.display_name || post.user?.username || 'U').charAt(0).toUpperCase()}
                                            </Avatar>
                                        )}
                                        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                            {(isExternalUser && viewMode === 'federation') ? (
                                                <Typography
                                                    variant="subtitle1"
                                                    sx={{ fontWeight: 700, lineHeight: 1.2, color: 'inherit', textDecoration: 'none' }}
                                                >
                                                    {post.user?.display_name || post.user?.username || 'Unknown'}
                                                </Typography>
                                            ) : (
                                                <Typography
                                                    variant="subtitle1"
                                                    component={Link}
                                                    to={profilePath}
                                                    onClick={(e) => {
                                                        if (profilePath === '#') {
                                                            e.preventDefault();
                                                            e.stopPropagation();
                                                        }
                                                    }}
                                                    sx={{ fontWeight: 700, lineHeight: 1.2, color: 'inherit', textDecoration: 'none' }}
                                                >
                                                    {post.user?.display_name || post.user?.username || 'Unknown'}
                                                </Typography>
                                            )}
                                            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.25, display: 'block' }}>
                                                @{displayHandle} / {new Date(post.createdAt).toLocaleString()}
                                            </Typography>
                                        </Box>
                                        {post.is_promoted && (
                                            <Box sx={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: 0.5,
                                                px: 1,
                                                py: 0.25,
                                                borderRadius: '999px',
                                                bgcolor: 'action.selected',
                                                border: '1px solid',
                                                borderColor: 'divider',
                                                fontSize: '0.7rem',
                                                fontWeight: 700
                                            }}>
                                                <AdIcon sx={{ fontSize: 14 }} /> {t('Promoted')}
                                            </Box>
                                        )}
                                    </Stack>

                                    <Box sx={{ mb: 1.5 }}>
                                        <MarkdownRenderer
                                            content={(post.type === 'novel' ? post.summary : post.description) || post.title || ''}
                                            mentionHost={isExternalUser ? federationHost : null}
                                            enableMentionLinks={isExternalUser}
                                        />
                                    </Box>

                                    {(post.file_path || post.cover_image) && (
                                        <Box sx={{ mb: 1.5 }}>
                                            {post.type === 'image' ? (
                                                <Box component="img"
                                                    src={`/api${post.file_path}`}
                                                    alt={post.title || 'image'}
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                        setImagePreview({ open: true, src: `/api${post.file_path}`, alt: post.title || 'image' });
                                                    }}
                                                    sx={{ width: '100%', maxHeight: { xs: 240, sm: 320 }, height: 'auto', objectFit: 'contain', borderRadius: 2, border: '1px solid', borderColor: 'divider', cursor: 'zoom-in' }}
                                                />
                                            ) : post.type === 'music' ? (
                                                <Button variant="outlined" size="small" component={Link} to={`/api${post.file_path}`} target="_blank">
                                                    {t('Play')}
                                                </Button>
                                            ) : post.type === 'novel' && post.cover_image ? (
                                                <Box component="img"
                                                    src={`/api${post.cover_image}`}
                                                    alt={post.title || 'cover'}
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                        setImagePreview({ open: true, src: `/api${post.cover_image}`, alt: post.title || 'cover' });
                                                    }}
                                                    sx={{ width: '100%', maxHeight: { xs: 240, sm: 320 }, height: 'auto', objectFit: 'contain', borderRadius: 2, border: '1px solid', borderColor: 'divider', cursor: 'zoom-in' }}
                                                />
                                            ) : (
                                                <Button variant="outlined" size="small" component={Link} to={`/api${post.file_path}`} target="_blank">
                                                    {t('Download')}
                                                </Button>
                                            )}
                                        </Box>
                                    )}

                                    {(post.link_url && !(isExternalUser && viewMode === 'federation')) && (
                                        <Box sx={{ mt: 1 }}>
                                            <Card
                                                variant="outlined"
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    setLinkDialog({ open: true, url: post.link_url });
                                                }}
                                                sx={{
                                                    borderRadius: 2,
                                                    borderColor: 'divider',
                                                    bgcolor: 'background.default',
                                                    cursor: 'pointer',
                                                    p: 1.5
                                                }}
                                            >
                                                <Typography variant="caption" sx={{ opacity: 0.6, display: 'block', mb: 0.5 }}>
                                                    {t('External Link')}
                                                </Typography>
                                                <Typography variant="body2" sx={{ wordBreak: 'break-all', fontWeight: 700 }}>
                                                    {linkPreviews[post.link_url]?.title || post.link_url}
                                                </Typography>
                                                {linkPreviews[post.link_url]?.description && (
                                                    <Typography variant="body2" color="text.secondary" sx={{ wordBreak: 'break-word', mt: 0.5 }}>
                                                        {linkPreviews[post.link_url].description}
                                                    </Typography>
                                                )}
                                            </Card>
                                        </Box>
                                    )}

                                    {idx === filteredTimelinePosts.length - 1 && <Box ref={lastPostElementRef} sx={{ height: '4px' }} />}
                                </CardContent>
                            </CardActionArea>
                            <Box
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                }}
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                }}
                                onTouchStart={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                }}
                                sx={{
                                    px: 2.5,
                                    pb: 2,
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    alignItems: 'center',
                                    gap: 1
                                }}
                            >
                                {reactions.map((reaction) => (
                                    <Button
                                        key={`${post.id}-${reaction.emoji}`}
                                        size="small"
                                        variant={reaction.me ? 'contained' : 'outlined'}
                                        onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            if (!canReact) return;
                                            handleToggleReaction(post.id, reaction.emoji);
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
                                <Tooltip title={canReact ? '繝ｪ繧｢繧ｯ繧ｷ繝ｧ繝ｳ繧定ｿｽ蜉' : reactionDisabledReason}>
                                    <span>
                                        <IconButton
                                            size="small"
                                            onClick={(e) => handleOpenReactionPicker(e, post.id)}
                                            disabled={!canReact}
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
                        </Card>
                    </Box>
                );

            })}
        </Stack>
    );

    const renderRightSidebar = () => (
        <Box sx={{ width: 320, flexShrink: 0, display: isMobile ? 'none' : 'block', position: 'sticky', top: 0, alignSelf: 'flex-start', maxHeight: '100vh', overflowY: 'auto' }}>
            <Box sx={{ alignSelf: 'flex-start' }}>
                <Stack spacing={2}>
                    <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                        <Typography variant="caption" color="text.secondary">{clockTime.toLocaleDateString()}</Typography>
                        <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                            {clockTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </Typography>
                    </Paper>

                    <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1 }}>{t('Trending Tags')}</Typography>
                        {trendTags.length === 0 ? (
                            <Typography variant="body2" color="text.secondary">{t('No trends')}</Typography>
                        ) : (
                            <Stack spacing={1}>
                                {trendTags.map((tag) => (
                                    <Box key={tag.tag} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>#{tag.tag}</Typography>
                                        <Typography variant="caption" color="text.secondary">{tag.count}</Typography>
                                    </Box>
                                ))}
                            </Stack>
                        )}
                    </Paper>

                    <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1 }}>{t('User Ranking')}</Typography>
                        {dailyRanking.length === 0 ? (
                            <Typography variant="body2" color="text.secondary">{t('No ranking data')}</Typography>
                        ) : (
                            <List disablePadding>
                                {dailyRanking.map((entry, index) => (
                                    <ListItem key={entry.user_id} disableGutters sx={{ py: 0.5 }}>
                                        <Typography variant="caption" sx={{ width: 18, fontWeight: 800, color: 'text.secondary' }}>
                                            {index + 1}
                                        </Typography>
                                        <ListItemAvatar sx={{ minWidth: 36 }}>
                                            <Avatar
                                                src={entry.icon_path ? `/api${entry.icon_path}` : undefined}
                                                sx={{ width: 28, height: 28 }}
                                            >
                                                {(entry.display_name || entry.username || 'U').charAt(0).toUpperCase()}
                                            </Avatar>
                                        </ListItemAvatar>
                                        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                            <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                                                {entry.display_name || entry.username}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary" noWrap>
                                                @{entry.username}
                                            </Typography>
                                        </Box>
                                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                            {entry.count}
                                        </Typography>
                                    </ListItem>
                                ))}
                            </List>
                        )}
                    </Paper>

                    <Paper sx={{ p: 2.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1 }}>{t('Reports')}</Typography>
                        {reports.length === 0 ? (
                            <Typography variant="body2" color="text.secondary">{t('No reports')}</Typography>
                        ) : (
                            <Stack spacing={1.5}>
                                {reports.map((item) => (
                                    <Box key={item.id}>
                                        <Typography
                                            variant="body2"
                                            sx={{ fontWeight: 700, cursor: 'pointer' }}
                                            onClick={() => navigate(`/reports/${item.id}`)}
                                        >
                                            {item.title}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                                            {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ''}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                            {item.content?.slice(0, 80)}
                                        </Typography>
                                        {item.content && item.content.length > 80 && (
                                            <Button
                                                size="small"
                                                onClick={() => navigate(`/reports/${item.id}`)}
                                                sx={{ mt: 0.5, px: 0 }}
                                            >
                                                {t('Read more')}
                                            </Button>
                                        )}
                                        <Divider sx={{ mt: 1.5 }} />
                                    </Box>
                                ))}
                            </Stack>
                        )}
                    </Paper>
                </Stack>
            </Box>
        </Box>
    );

    if (loading && posts.length === 0) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
                <CircularProgress />
            </Box>
        );
    }

    if (showLanding) {
        return <LandingPage onDismiss={handleDismissLanding} quote={randomQuote} />;
    }

    return (
        <Container maxWidth="xl" sx={{ px: { xs: 1.5, sm: 3, md: 4 }, pb: 8 }}>
            {hasToken && liveStatus.live && (
                <Box
                    sx={{
                        mb: 2,
                        p: 2,
                        borderRadius: 3,
                        border: '1px solid',
                        borderColor: 'warning.main',
                        bgcolor: 'rgba(251, 191, 36, 0.12)',
                        display: 'flex',
                        alignItems: { xs: 'flex-start', sm: 'center' },
                        justifyContent: 'space-between',
                        flexDirection: { xs: 'column', sm: 'row' },
                        gap: 1.5
                    }}
                >
                    <Typography sx={{ fontWeight: 800 }}>
                        {t('Real-time Seismic Broadcast')} / {t('Broadcasting')}
                    </Typography>
                    <Button
                        component="a"
                        href="/live/seismic"
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="contained"
                        size="small"
                    >
                        {t('Watch Live')}
                    </Button>
                </Box>
            )}
            <Box
                sx={{
                    position: 'relative',
                    mb: 3,
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    justifyContent: 'center',
                    alignItems: { xs: 'stretch', sm: 'center' },
                    gap: { xs: 1, sm: 0 }
                }}
            >
                <Box sx={{
                    display: 'inline-flex',
                    width: 'auto',
                    maxWidth: '100%',
                    borderRadius: '999px',
                    border: '1px solid',
                    borderColor: 'divider',
                    overflow: 'hidden',
                    boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.04)',
                    overflowX: { xs: 'auto', sm: 'visible' },
                    whiteSpace: { xs: 'nowrap', sm: 'normal' },
                    alignSelf: { xs: 'center', sm: 'auto' }
                }}>
                    {!disableGalleryView && (
                        <Button
                            onClick={() => handleChangeView('gallery')}
                            sx={{
                                px: 3,
                                borderRadius: 0,
                                bgcolor: viewMode === 'gallery' ? 'primary.main' : 'transparent',
                                color: viewMode === 'gallery' ? 'primary.contrastText' : 'text.primary',
                                textTransform: 'none',
                                fontWeight: 700,
                                '&:hover': { bgcolor: viewMode === 'gallery' ? 'primary.dark' : 'action.hover' }
                            }}
                        >
                            ギャラリー
                        </Button>
                    )}
                    <Button
                        onClick={() => handleChangeView('timeline')}
                        sx={{
                            px: 3,
                            borderRadius: 0,
                            bgcolor: viewMode === 'timeline' ? 'primary.main' : 'transparent',
                            color: viewMode === 'timeline' ? 'primary.contrastText' : 'text.primary',
                            textTransform: 'none',
                            fontWeight: 700,
                            borderLeft: '1px solid',
                            borderColor: 'divider',
                            '&:hover': { bgcolor: viewMode === 'timeline' ? 'primary.dark' : 'action.hover' }
                        }}
                    >
                        タイムライン
                    </Button>
                    {canShowRecommended && (
                        <Button
                            onClick={() => handleChangeView('recommended')}
                            sx={{
                                px: 3,
                                borderRadius: 0,
                                bgcolor: viewMode === 'recommended' ? 'primary.main' : 'transparent',
                                color: viewMode === 'recommended' ? 'primary.contrastText' : 'text.primary',
                                textTransform: 'none',
                                fontWeight: 700,
                                borderLeft: '1px solid',
                                borderColor: 'divider',
                                '&:hover': { bgcolor: viewMode === 'recommended' ? 'primary.dark' : 'action.hover' }
                            }}
                        >
                            {t('Recommended')}
                        </Button>
                    )}
                    {canShowFederation && (
                        <Button
                            onClick={() => handleChangeView('federation')}
                            sx={{
                                px: 3,
                                borderRadius: 0,
                                bgcolor: viewMode === 'federation' ? 'primary.main' : 'transparent',
                                color: viewMode === 'federation' ? 'primary.contrastText' : 'text.primary',
                                textTransform: 'none',
                                fontWeight: 700,
                                borderLeft: '1px solid',
                                borderColor: 'divider',
                                '&:hover': { bgcolor: viewMode === 'federation' ? 'primary.dark' : 'action.hover' }
                            }}
                        >
                            {t('Federation')}
                        </Button>
                    )}
                </Box>
                {isTimelineView && (
                    <>
                        <Tooltip title={t('Filter')}>
                            <IconButton
                                onClick={handleOpenFilterMenu}
                                sx={{
                                    position: { xs: 'static', sm: 'absolute' },
                                    right: { sm: 0 },
                                    top: { sm: '50%' },
                                    transform: { sm: 'translateY(-50%)' },
                                    alignSelf: { xs: 'flex-end', sm: 'auto' }
                                }}
                                aria-label={t('Filter')}
                            >
                                <FilterListIcon />
                            </IconButton>
                        </Tooltip>
                        <Menu
                            anchorEl={filterAnchorEl}
                            open={Boolean(filterAnchorEl)}
                            onClose={handleCloseFilterMenu}
                            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                        >
                            {timelineFilters.map((filter) => (
                                <MenuItem
                                    key={filter.value}
                                    onClick={() => {
                                        handleChangeTimelineFilter(filter.value);
                                        handleCloseFilterMenu();
                                    }}
                                >
                                    <Checkbox checked={timelineFilter === filter.value} />
                                    <ListItemText primary={filter.label} />
                                </MenuItem>
                            ))}
                        </Menu>
                    </>
                )}
            </Box>

            {posts.length === 0 ? (
                <Typography variant="h6" align="center" color="text.secondary" sx={{ mt: 8 }}>
                    {t('No posts yet. Be the first to share something!')}
                </Typography>
            ) : (
                <>
                    {viewMode === 'gallery' ? (
                        <>
                            <Masonry columns={{ xs: 1, sm: 2, md: 3, lg: 4 }} spacing={3}>
                                {posts.map((post, idx) => {
                                    const isLast = idx === posts.length - 1;
                                    return (
                                        <Box key={post.id} ref={isLast ? lastPostElementRef : null}>
                                            <PostCard post={post} onDelete={handleDeletePost} isGallery />
                                        </Box>
                                    );
                                })}
                            </Masonry>
                        </>
                    ) : (
                        <Box sx={{ display: { xs: 'block', lg: 'flex' }, gap: 3, alignItems: 'flex-start', overflow: 'visible' }}>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                {!isMobile && nowOnAir && (
                                    <Paper
                                        sx={{
                                            mb: 2.5,
                                            p: 2.5,
                                            borderRadius: 2,
                                            border: '1px solid',
                                            borderColor: 'divider',
                                            bgcolor: 'background.paper'
                                        }}
                                    >
                                        <Typography variant="overline" sx={{ fontWeight: 700 }}>
                                            {t('Now On Air')}
                                        </Typography>
                                        <Typography variant="h6" sx={{ fontWeight: 800 }}>
                                            {nowOnAir.title}
                                        </Typography>
                                        {nowOnAir.category && (
                                            <Typography variant="caption" color="text.secondary">
                                                {nowOnAir.category}
                                            </Typography>
                                        )}
                                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 1.5 }}>
                                            <Button variant="contained" component={Link} to={`/tv/${nowOnAir.id}`}>
                                                {t('Watch Now')}
                                            </Button>
                                            <Button variant="outlined" component={Link} to="/tv">
                                                {t('View Schedule')}
                                            </Button>
                                        </Stack>
                                    </Paper>
                                )}
                                {renderTimeline()}
                            </Box>
                            {renderRightSidebar()}
                        </Box>
                    )}

                    {loadingMore && (
                        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 6 }}>
                            <CircularProgress />
                        </Box>
                    )}
                </>
            )}

            {/* Floating Action Button for Mobile / Quick Access */}
            <Fab
                color="primary"
                component={Link}
                to="/create-post"
                sx={{
                    position: 'fixed',
                    bottom: 32,
                    right: 32,
                    boxShadow: '0 0 15px rgba(129, 140, 248, 0.6)'
                }}
            >
                <AddIcon />
            </Fab>

            <LinkConfirmDialog
                open={linkDialog.open}
                url={linkDialog.url}
                onClose={() => setLinkDialog({ open: false, url: '' })}
                onConfirm={() => {
                    window.open(linkDialog.url, '_blank', 'noopener');
                    setLinkDialog({ open: false, url: '' });
                }}
            />

            <Popover
                open={reactionPicker.open}
                anchorEl={reactionPicker.anchorEl}
                onClose={handleCloseReactionPicker}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                PaperProps={{
                    sx: {
                        p: 1,
                        borderRadius: 2,
                        maxWidth: 260
                    }
                }}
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
                                if (reactionPicker.postId) {
                                    handleToggleReaction(reactionPicker.postId, emoji);
                                }
                                handleCloseReactionPicker();
                            }}
                            sx={{ minWidth: 36, fontSize: '1.1rem' }}
                        >
                            {emoji}
                        </Button>
                    ))}
                </Box>
            </Popover>
            {actionMenuOpen && actionPost && (
                <Menu
                    anchorEl={actionAnchorEl}
                    open={actionMenuOpen}
                    onClose={handleCloseActionMenu}
                >
                    {actionPost.user?.id === currentUser?.id ? (
                        <>
                            <MenuItem onClick={handleTogglePortfolio}>
                                {isInPortfolio ? (
                                    <>
                                        <StarIcon fontSize="small" style={{ marginRight: 8 }} />
                                        {t('Remove from Portfolio')}
                                    </>
                                ) : (
                                    <>
                                        <StarBorderIcon fontSize="small" style={{ marginRight: 8 }} />
                                        {t('Add to Portfolio')}
                                    </>
                                )}
                            </MenuItem>
                            <MenuItem onClick={handleOpenConstellation}>
                                <AutoAwesomeIcon fontSize="small" style={{ marginRight: 8 }} />
                                {t('Add to Constellation')}
                            </MenuItem>
                            <MenuItem onClick={handleDeleteFromTimeline} sx={{ color: 'error.main' }}>
                                {t('Delete')}
                            </MenuItem>
                        </>
                    ) : (
                        <MenuItem onClick={handleOpenReport}>
                            {t('Report')}
                        </MenuItem>
                    )}
                </Menu>
            )}
            <ReportDialog
                open={reportDialogOpen}
                onClose={handleCloseReport}
                post={reportTarget}
            />
            <ConstellationDialog
                open={constellationOpen}
                onClose={() => setConstellationOpen(false)}
                postId={actionPost?.id}
                user={currentUser}
            />
            <Dialog
                open={imagePreview.open}
                onClose={() => setImagePreview({ open: false, src: '', alt: '' })}
                maxWidth="md"
                fullWidth
                PaperProps={{
                    sx: {
                        backgroundColor: 'rgba(15, 23, 42, 0.95)',
                        borderRadius: 3,
                        overflow: 'hidden'
                    }
                }}
            >
                <Box
                    sx={{
                        p: { xs: 1.5, sm: 2 },
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center'
                    }}
                    onClick={() => setImagePreview({ open: false, src: '', alt: '' })}
                >
                    <Box
                        component="img"
                        src={imagePreview.src}
                        alt={imagePreview.alt}
                        sx={{
                            width: '100%',
                            height: 'auto',
                            maxHeight: '80vh',
                            objectFit: 'contain',
                            borderRadius: 2,
                            cursor: 'zoom-out'
                        }}
                    />
                </Box>
            </Dialog>
            {/* Update Notification Modal */}
            <UpdateNotification
                open={updateModalOpen}
                onClose={handleCloseUpdateModal}
                version={APP_VERSION}
            />
        </Container>
    );
};

// Landing Page Component - Refined
const LandingPage = ({ onDismiss, quote }) => {
    const { t } = useTranslation();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));

    // Keyframes for floating animation
    const floatAnimation = `
        @keyframes float1 { 0% { transform: translate(0, 0) scale(1); } 33% { transform: translate(30px, -50px) scale(1.1); } 66% { transform: translate(-20px, 20px) scale(0.9); } 100% { transform: translate(0, 0) scale(1); } }
        @keyframes float2 { 0% { transform: translate(0, 0) scale(1); } 33% { transform: translate(-30px, 40px) scale(1.1); } 66% { transform: translate(20px, -30px) scale(0.9); } 100% { transform: translate(0, 0) scale(1); } }
        @keyframes float3 { 0% { transform: translate(0, 0) scale(1); } 33% { transform: translate(20px, 30px) scale(1.2); } 66% { transform: translate(-30px, -20px) scale(0.8); } 100% { transform: translate(0, 0) scale(1); } }
    `;

    return (
        <Box sx={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            bgcolor: '#FAFAFA', // White base
            zIndex: 9999,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            pt: 4,
            px: 2,
            overflowX: 'hidden'
        }}>
            <style>{floatAnimation}</style>

            {/* Animated Pastel Orbs */}
            <Box sx={{
                position: 'fixed',
                top: '-10%',
                left: '-10%',
                width: '50vw',
                height: '50vw',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(255, 154, 162, 0.8) 0%, rgba(255, 154, 162, 0) 70%)', // More saturated Pink
                filter: 'blur(60px)',
                animation: 'float1 15s ease-in-out infinite',
                zIndex: 0,
                pointerEvents: 'none'
            }} />
            <Box sx={{
                position: 'fixed',
                top: '40%',
                right: '-10%',
                width: '40vw',
                height: '40vw',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(255, 214, 165, 0.8) 0%, rgba(255, 214, 165, 0) 70%)', // More saturated Orange/Yellow
                filter: 'blur(50px)',
                animation: 'float2 18s ease-in-out infinite',
                zIndex: 0,
                pointerEvents: 'none'
            }} />
            <Box sx={{
                position: 'fixed',
                bottom: '-10%',
                left: '20%',
                width: '45vw',
                height: '45vw',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(168, 230, 207, 0.7) 0%, rgba(168, 230, 207, 0) 70%)', // More saturated Mint/Cyan
                filter: 'blur(60px)',
                animation: 'float3 20s ease-in-out infinite',
                zIndex: 0,
                pointerEvents: 'none'
            }} />

            {/* Header */}
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ width: '100%', maxWidth: 1000, mb: 10, position: 'relative', zIndex: 1 }}>
                <Typography variant="h5" sx={{
                    fontWeight: 800,
                    background: 'linear-gradient(45deg, #2196F3 30%, #21CBF3 90%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    textShadow: '0 2px 10px rgba(33, 203, 243, 0.3)'
                }}>
                    Rumi Space
                    <br />
                    #るみすぺ
                </Typography>
                <Stack direction="row" spacing={{ xs: 1, sm: 2 }}>
                    <Button component={Link} to="/login" variant="outlined" size={isMobile ? "small" : "medium"}
                        sx={{
                            borderRadius: 4,
                            fontWeight: 'bold',
                            whiteSpace: 'nowrap',
                            minWidth: 'auto',
                            px: { xs: 2, sm: 3 },
                            color: '#2196F3',
                            borderColor: 'rgba(33, 150, 243, 0.5)'
                        }}>
                        {t('Landing.Login')}
                    </Button>
                    <Button component={Link} to="/register" variant="contained" size={isMobile ? "small" : "medium"} sx={{ borderRadius: 4, fontWeight: 'bold', boxShadow: '0 4px 14px rgba(0,0,0,0.1)', whiteSpace: 'nowrap', minWidth: 'auto', px: { xs: 2, sm: 3 } }}>
                        {t('Landing.Register')}
                    </Button>
                </Stack>
            </Stack>

            {/* Hero Section */}
            <Stack spacing={5} alignItems="center" sx={{ maxWidth: 800, textAlign: 'center', mb: 12, position: 'relative', zIndex: 1, flexGrow: 1, justifyContent: 'center' }}>
                <Typography variant="h2" component="h1" sx={{
                    fontWeight: 900,
                    color: '#4caf50',
                    textShadow: '0 4px 20px rgba(76, 175, 80, 0.4)',
                    fontSize: { xs: '1.8rem', md: '3rem' },
                    letterSpacing: '-0.02em',
                    lineHeight: 1.3,
                    px: 2
                }}>
                    {quote}
                </Typography>
                <Typography variant="h6" sx={{ maxWidth: 600, opacity: 0.8, lineHeight: 1.6, color: '#555' }}>
                    {t('Landing.SubTitle')}
                </Typography>

                {/* Primary Actions in Hero */}
                {/* Primary Actions in Hero */}
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 2, sm: 3 }} mt={4} sx={{ width: '100%', alignItems: 'center', justifyContent: 'center' }}>
                    <Button
                        component={Link}
                        to="/register"
                        variant="contained"
                        size="large"
                        sx={{
                            borderRadius: 50,
                            px: { xs: 4, md: 6 },
                            py: 1.5,
                            fontSize: { xs: '1rem', md: '1.2rem' },
                            fontWeight: 'bold',
                            width: { xs: '100%', sm: 'auto' },
                            maxWidth: { xs: 280, sm: 'none' },
                            background: 'linear-gradient(45deg, #FF6B6B 30%, #FF8E53 90%)',
                            boxShadow: '0 8px 25px rgba(255, 107, 107, 0.4)',
                            transition: 'transform 0.2s',
                            whiteSpace: 'nowrap',
                            '&:hover': { transform: 'translateY(-2px)' }
                        }}
                    >
                        {t('Landing.Register')}
                    </Button>
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: { xs: '100%', sm: 'auto' } }}>
                        <Button
                            component={Link}
                            to="/login"
                            variant="outlined"
                            size="large"
                            sx={{
                                borderRadius: 50,
                                px: { xs: 4, md: 6 },
                                py: 1.5,
                                fontSize: { xs: '1rem', md: '1.2rem' },
                                fontWeight: 'bold',
                                width: { xs: '100%', sm: 'auto' },
                                maxWidth: { xs: 280, sm: 'none' },
                                borderWidth: 2,
                                whiteSpace: 'nowrap',
                                color: '#555',
                                borderColor: 'rgba(0,0,0,0.12)',
                                '&:hover': { borderWidth: 2, bgcolor: 'rgba(0,0,0,0.05)', borderColor: 'rgba(0,0,0,0.2)' }
                            }}
                        >
                            {t('Landing.Login')}
                        </Button>
                        <Typography
                            onClick={onDismiss}
                            sx={{
                                mt: 2,
                                color: '#999',
                                cursor: 'pointer',
                                fontSize: '0.85rem',
                                textDecoration: 'underline',
                                transition: 'color 0.2s',
                                '&:hover': { color: '#666' }
                            }}
                        >
                            {t('Landing.Proceed')}
                        </Typography>
                    </Box>
                </Stack>
            </Stack>

            {/* Features Glass Card */}
            <Paper elevation={0} sx={{
                p: { xs: 3, md: 6 },
                borderRadius: 6,
                bgcolor: 'rgba(255,255,255,0.6)',
                backdropFilter: 'blur(20px)',
                maxWidth: 1000,
                width: '100%',
                mb: 4,
                border: '1px solid',
                borderColor: 'rgba(255,255,255,0.3)',
                boxShadow: '0 8px 32px rgba(0,0,0,0.05)'
            }}>
                <Typography variant="h6" gutterBottom sx={{ fontWeight: 800, mb: 4, letterSpacing: 0.5, color: '#333' }}>{t('Landing.WhyTitle')}</Typography>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={4} divider={<Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', md: 'block' }, borderColor: 'rgba(0,0,0,0.1)' }} />}>
                    <Box flex={1}>
                        <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 1, color: '#1976d2' }}>🌟 {t('Landing.Feature1Title')}</Typography>
                        <Typography variant="body2" sx={{ lineHeight: 1.7, color: '#555' }}>
                            {t('Landing.Feature1Desc')}
                        </Typography>
                    </Box>
                    <Box flex={1}>
                        <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 1, color: '#9c27b0' }}>🤝 {t('Landing.Feature2Title')}</Typography>
                        <Typography variant="body2" sx={{ lineHeight: 1.7, color: '#555' }}>
                            {t('Landing.Feature2Desc')}
                        </Typography>
                    </Box>
                    <Box flex={1}>
                        <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 1, color: '#2e7d32' }}>🛡️ {t('Landing.Feature3Title')}</Typography>
                        <Typography variant="body2" sx={{ lineHeight: 1.7, color: '#555' }}>
                            {t('Landing.Feature3Desc')}
                        </Typography>
                    </Box>
                </Stack>
            </Paper>

            {/* Contact & Reporting Info */}
            <Box sx={{ maxWidth: 800, width: '100%', mb: 4, px: 2, textAlign: 'center', position: 'relative', zIndex: 1 }}>
                <Typography variant="caption" sx={{ display: 'block', color: '#777', mb: 1, lineHeight: 1.5 }}>
                    {t('Landing.CopyrightReporting')}
                </Typography>
                <Typography variant="caption" sx={{ display: 'block', color: '#777', lineHeight: 1.5 }}>
                    {t('Landing.ContactEmail')}
                </Typography>
                <Typography variant="caption" sx={{ display: 'block', color: '#888', fontStyle: 'italic', mt: 0.5 }}>
                    {t('Landing.ContactMisskey')}
                </Typography>
            </Box>

        </Box>
    );
};

export default Home;
