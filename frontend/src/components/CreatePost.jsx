import React, { useState, useEffect, useRef } from 'react';
import axios from '../axiosConfig';
import {
    Container, TextField, Button, Typography, Box, Paper,
    CircularProgress, Tabs, Tab, Stack, Chip, Card, CardContent, Input,
    FormControlLabel, Switch, Slider, Divider, Alert, useTheme, Tooltip, IconButton
} from '@mui/material';
import {
    Image as ImageIcon,
    MusicNote as MusicNoteIcon,
    ChatBubbleOutline as ChatBubbleOutlineIcon,
    LocalOffer as TagIcon,
    Campaign as AdIcon,
    MenuBook as MenuBookIcon,
    InfoOutlined as InfoIcon
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useNavigate, useLocation } from 'react-router-dom';
import { io } from 'socket.io-client';
import { jwtDecode } from 'jwt-decode';

const CreatePost = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const theme = useTheme();
    const novelDraftKey = 'novel_draft_latest';
    const [tabValue, setTabValue] = useState(0); // 0: Image, 1: Music, 2: Thought, 3: Novel
    const [formData, setFormData] = useState({ title: '', description: '', link_url: '', summary: '', body: '', file: null });
    const [previewUrl, setPreviewUrl] = useState(null);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');
    const [suggestedTags, setSuggestedTags] = useState([]);
    const [prefilledFromPaint, setPrefilledFromPaint] = useState(false);
    const [isAd, setIsAd] = useState(false);
    const [adDuration, setAdDuration] = useState(3);
    const draftRestored = useRef(false);
    const locationState = location.state;

    // Experimental: Live Typing
    const [isLiveTypingEnabled, setIsLiveTypingEnabled] = useState(() => localStorage.getItem('experimental_live_typing') === 'true');
    const socketRef = useRef(null);
    const lastEmitRef = useRef(0);
    const token = localStorage.getItem('token');
    const currentUser = useRef(null);

    useEffect(() => {
        if (!isLiveTypingEnabled || !token) return;
        try {
            const decoded = jwtDecode(token);
            currentUser.current = { id: decoded.userId, username: decoded.username };

            socketRef.current = io();
            socketRef.current.emit('join-experimental-room');

            return () => {
                if (socketRef.current) {
                    socketRef.current.emit('leave-experimental-room');
                    socketRef.current.disconnect();
                }
            };
        } catch (e) {
            console.error('LiveTyping init failed', e);
        }
    }, [isLiveTypingEnabled, token]);

    const emitLiveTyping = (text) => {
        if (!socketRef.current || !currentUser.current) return;
        const now = Date.now();
        if (now - lastEmitRef.current > 300) { // Throttle 300ms
            socketRef.current.emit('live-typing-update', {
                user: currentUser.current,
                text: text,
                type: tabValue
            });
            lastEmitRef.current = now;
        }
    };

    useEffect(() => {
        if (prefilledFromPaint) return;
        const fromPaint = locationState?.fromPaint;
        if (fromPaint?.file) {
            setTabValue(0);
            setFormData(prev => ({
                ...prev,
                title: fromPaint.title || prev.title,
                description: fromPaint.description || prev.description || '#ZenSkyPaint',
                file: fromPaint.file
            }));
            setPreviewUrl(URL.createObjectURL(fromPaint.file));
            setPrefilledFromPaint(true);
            navigate('/create-post', { replace: true });
        }
    }, [locationState, prefilledFromPaint, navigate]);

    const handleTabChange = (event, newValue) => {
        setTabValue(newValue);
        setMessage('');
    };

    // Restore draft when switching to Novel tab
    useEffect(() => {
        if (tabValue !== 3) return;
        if (draftRestored.current) return;
        const saved = localStorage.getItem(novelDraftKey);
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                setFormData(prev => ({
                    ...prev,
                    title: parsed.title || prev.title,
                    summary: parsed.summary || prev.summary,
                    body: parsed.body || prev.body
                }));
                setMessage(t('Draft restored'));
            } catch (e) { }
        }
        draftRestored.current = true;
    }, [tabValue, t, novelDraftKey]);

    // Persist draft (latest only)
    useEffect(() => {
        if (tabValue !== 3) return;
        const { title, summary, body } = formData;
        if (title || summary || body) {
            localStorage.setItem(novelDraftKey, JSON.stringify({ title, summary, body }));
        } else {
            localStorage.removeItem(novelDraftKey);
        }
    }, [tabValue, formData.title, formData.summary, formData.body, novelDraftKey]);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setFormData({ ...formData, file });
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        const newFormData = { ...formData, [name]: value };
        setFormData(newFormData);

        if (isLiveTypingEnabled && (name === 'description' || name === 'body')) {
            emitLiveTyping(value);
        }

        // NIKI Brain: Auto-tagging logic
        const combinedText = (
            (newFormData.title || '') + ' ' +
            (newFormData.description || '') + ' ' +
            (newFormData.summary || '') + ' ' +
            (newFormData.body || '')
        ).toLowerCase();
        const keywords = {
            // Vibe / Emotions
            'chill': ['chill', 'relax', 'study', 'beats', 'calm', 'quiet', '癒し', 'リラックス', '落ち着く', 'まったり', '休憩'],
            'emotional': ['sad', 'lonely', 'cry', 'tear', 'emotional', '悲しい', '寂しい', '涙', '切ない', 'エモい'],
            'happy': ['joy', 'smile', 'fun', 'happy', 'excited', '楽しい', '嬉しい', '笑顔', 'ハッピー', '最高'],
            'dreamy': ['dream', 'sleep', 'cloud', 'soft', 'pastel', '夢', '眠い', '幻想的', 'ドリーミー', 'ふわふわ'],
            'kawaii': ['cute', 'pink', 'sweet', 'lovely', '可愛い', 'かわいい', 'キュート', 'ピンク', '推し'],
            'dark': ['dark', 'goth', 'black', 'shadow', 'fear', '暗い', '闇', '黒', 'ホラー', '影'],

            // Themes / Scenery
            'space': ['star', 'moon', 'planet', 'universe', 'galaxy', 'cosmos', 'orbit', '宇宙', '星', '月', '銀河', '惑星', 'スペース'],
            'nature': ['forest', 'tree', 'green', 'mountain', 'flower', 'garden', 'plant', 'leaf', '自然', '森', '木', '花', '緑', '植物', '山'],
            'ocean': ['sea', 'water', 'blue', 'wave', 'beach', 'rain', 'aqua', '海', '水', '青', '波', 'ビーチ', '雨', '深海'],
            'city': ['urban', 'street', 'building', 'night', 'neon', 'tokyo', 'citypop', '都会', '街', 'ビル', '夜景', 'ネオン', '散歩'],
            'sky': ['sky', 'cloud', 'sun', 'sunset', 'sunrise', 'air', 'flight', '空', '雲', '太陽', '夕焼け', '朝焼け', '天気'],
            'cyberpunk': ['neon', 'future', 'cyber', 'robot', 'tech', 'ai', 'scifi', 'sci-fi', 'glitch', 'サイバーパンク', '未来', 'ロボット', '技術', '電脳'],
            'retro': ['vintage', 'nostalgia', 'old', '80s', '90s', 'cassette', 'vaporwave', 'レトロ', 'ノスタルジー', '懐かしい', '昭和', '平成', 'ヴィンテージ'],
            'fantasy': ['magic', 'dragon', 'sword', 'castle', 'witch', 'fairy', 'ファンタジー', '魔法', 'ドラゴン', '城', '異世界'],

            // Creative / Art
            'illustration': ['art', 'draw', 'paint', 'sketch', 'doodle', 'anime', 'manga', 'oc', 'イラスト', '絵', 'お絵描き', '落書き', 'アート', '創作', 'オリキャラ'],
            'photography': ['photo', 'camera', 'shot', 'picture', 'lens', 'film', '写真', 'カメラ', '撮影', 'フォト', '一眼'],
            'music': ['song', 'sound', 'track', 'beat', 'melody', 'guitar', 'piano', 'vocal', 'dtm', '音楽', '曲', 'サウンド', 'ビート', 'メロディ', '歌', '楽器'],
            '3d': ['blender', 'unity', 'unreal', 'cg', 'render', 'model', '3dcg', 'モデリング', '3d'],

            // Tech / Work / Study
            'programming': ['code', 'dev', 'bug', 'fix', 'linux', 'web', 'app', 'プログラミング', 'コード', '開発', 'バグ', 'エンジニア'],
            'game': ['gaming', 'play', 'rpg', 'fps', 'nintendo', 'playstation', 'steam', 'ゲーム', 'プレイ', '配信'],
            'work': ['job', 'office', 'tired', 'busy', 'meeting', '仕事', '残業', '会議', '疲れた', 'オフィス'],

            // Daily Life
            'food': ['eat', 'cook', 'delicious', 'yum', 'cafe', 'coffee', 'tea', 'sweets', 'ご飯', '料理', '美味しい', 'ランチ', 'ディナー', 'カフェ', 'おやつ'],
            'cat': ['cat', 'neko', 'kitty', 'meow', 'purr', '猫', 'ねこ', 'にゃんこ', 'キャット'],
            'dog': ['dog', 'inu', 'puppy', 'woof', 'bark', '犬', 'いぬ', 'ワンコ', 'ドッグ'],
            'diary': ['today', 'feeling', 'diary', 'journal', 'news', '今日', '日記', '日常', 'メモ', 'お知らせ']
        };

        const suggestions = [];
        Object.entries(keywords).forEach(([tag, matches]) => {
            if (matches.some(m => combinedText.includes(m))) {
                suggestions.push(tag);
            }
        });
        setSuggestedTags(suggestions);
    };

    const handleAddTag = (tag) => {
        if (!formData.description.includes(`#${tag}`)) {
            setFormData(prev => ({
                ...prev,
                description: `${prev.description}
#${tag}`.trim()
            }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setMessage('');
        const token = localStorage.getItem('token');

        if (tabValue === 3) {
            if (!formData.title || !formData.summary || !formData.body) {
                setLoading(false);
                setMessage(t('Please fill title, summary, and body.'));
                return;
            }
            if (formData.body.length > 500000) {
                setLoading(false);
                setMessage(t('Body is too long'));
                return;
            }
        }

        try {
            let endpoint;
            let payload;
            let headers = { 'Authorization': `Bearer ${token}` };

            if (tabValue === 2) {
                endpoint = '/api/posts/thought';
                payload = {
                    title: formData.title,
                    description: formData.description,
                    is_ad: isAd,
                    ad_duration: adDuration
                };
            } else if (tabValue === 3) {
                endpoint = '/api/posts/novel';
                payload = new FormData();
                payload.append('title', formData.title);
                payload.append('summary', formData.summary);
                payload.append('body', formData.body);
                if (formData.file) payload.append('cover', formData.file);
                headers['Content-Type'] = 'multipart/form-data';
            } else {
                endpoint = tabValue === 0 ? '/api/posts/image' : '/api/posts/music';
                payload = new FormData();
                payload.append('title', formData.title);
                payload.append('description', formData.description);
                payload.append('is_ad', isAd);
                payload.append('ad_duration', adDuration);

                if (tabValue === 0 && formData.link_url) {
                    payload.append('link_url', formData.link_url);
                }
                const fieldName = tabValue === 0 ? 'image' : 'music';
                payload.append(fieldName, formData.file);
                headers['Content-Type'] = 'multipart/form-data';
            }

            await axios.post(endpoint, payload, { headers });

            // Clear Home feed cache so the new post appears immediately
            sessionStorage.removeItem('home_posts');
            sessionStorage.removeItem('home_scroll_pos');
            sessionStorage.removeItem('home_page');
            sessionStorage.removeItem('home_has_more');
            sessionStorage.setItem('home_fresh_visit', 'true');
            if (tabValue === 3) {
                localStorage.removeItem(novelDraftKey);
            }

            navigate('/');
        } catch (err) {
            console.error(err);
            setMessage(err.response?.data?.message || t('Failed to create post. Please try again.'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <Container maxWidth="sm" sx={{ py: 4 }}>
            <Card sx={{
                background: theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.6)' : '#ffffff',
                backdropFilter: theme.palette.mode === 'dark' ? 'blur(10px)' : 'none',
                borderRadius: 4,
                border: '1px solid',
                borderColor: 'divider'
            }}>
                <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
                    <Typography variant="h5" component="h2" gutterBottom align="center" sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                        {t('Create New Post')}
                        {isLiveTypingEnabled && (
                            <Chip
                                label="LIVE"
                                color="error"
                                size="small"
                                sx={{
                                    fontWeight: 'bold',
                                    animation: 'pulse 1.5s infinite',
                                    '@keyframes pulse': {
                                        '0%': { opacity: 1 },
                                        '50%': { opacity: 0.5 },
                                        '100%': { opacity: 1 }
                                    }
                                }}
                            />
                        )}
                    </Typography>

                    <Tabs
                        value={tabValue}
                        onChange={handleTabChange}
                        variant="fullWidth"
                        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
                    >
                        <Tab icon={<ImageIcon />} label={t("Image")} />
                        <Tab icon={<MusicNoteIcon />} label={t("Music")} />
                        <Tab icon={<ChatBubbleOutlineIcon />} label={t("Thought")} />
                        <Tab icon={<MenuBookIcon />} label={t("Novel")} />
                    </Tabs>

                    <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <TextField
                            label={t('Title')}
                            name="title"
                            value={formData.title}
                            onChange={handleChange}
                            required={tabValue === 3}
                            fullWidth
                            variant="outlined"
                            disabled={loading}
                        />

                        {tabValue !== 3 ? (
                            <TextField
                                label={t('Description')}
                                name="description"
                                value={formData.description}
                                onChange={handleChange}
                                required={tabValue === 2}
                                multiline
                                rows={4}
                                fullWidth
                                variant="outlined"
                                disabled={loading}
                                helperText={t('Supports Markdown')}
                            />
                        ) : (
                            <>
                                <TextField
                                    label={t('Summary')}
                                    name="summary"
                                    value={formData.summary}
                                    onChange={handleChange}
                                    required
                                    multiline
                                    rows={3}
                                    fullWidth
                                    variant="outlined"
                                    disabled={loading}
                                    inputProps={{ maxLength: 500 }}
                                    helperText={t('Supports Markdown')}
                                />
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <Typography variant="subtitle2" sx={{ opacity: 0.7 }}>
                                        {t('Body')}
                                    </Typography>
                                    <Tooltip title={t('Markdown Quick Help: # Heading, **bold**, *italic*, [link](https://example.com), `code`')}>
                                        <IconButton size="small">
                                            <InfoIcon fontSize="inherit" />
                                        </IconButton>
                                    </Tooltip>
                                </Box>
                                <TextField
                                    label={t('Body')}
                                    name="body"
                                    value={formData.body}
                                    onChange={handleChange}
                                    required
                                    multiline
                                    rows={10}
                                    fullWidth
                                    variant="outlined"
                                    disabled={loading}
                                    helperText={t('Supports Markdown')}
                                    inputProps={{ maxLength: 500000 }}
                                />
                            </>
                        )}

                        {tabValue === 0 && (
                            <TextField
                                label={t('Link URL (Optional)')}
                                name="link_url"
                                value={formData.link_url}
                                onChange={handleChange}
                                placeholder="https://..."
                                fullWidth
                                variant="outlined"
                                disabled={loading}
                                helperText={t('If provided, clicking the image will open this link.')}
                            />
                        )}

                        {/* NIKI Suggestions */}
                        {suggestedTags.length > 0 && (
                            <Box sx={{ mt: 1, p: 2, bgcolor: 'rgba(129, 140, 248, 0.05)', borderRadius: 2, border: '1px solid rgba(129, 140, 248, 0.1)' }}>
                                <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1, opacity: 0.7, fontWeight: 700 }}>
                                    <TagIcon sx={{ fontSize: 14 }} /> {t('NIKI Suggestions:')}
                                </Typography>
                                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                    {suggestedTags.map(tag => (
                                        <Chip
                                            key={tag}
                                            label={`#${tag}`}
                                            onClick={() => handleAddTag(tag)}
                                            size="small"
                                            clickable
                                            color="primary"
                                            variant="outlined"
                                            sx={{ bgcolor: 'rgba(129, 140, 248, 0.1)' }}
                                        />
                                    ))}
                                </Stack>
                            </Box>
                        )}

                        {tabValue !== 2 && (
                            <Box
                                component="label"
                                sx={{
                                    border: '2px dashed rgba(255,255,255,0.2)',
                                    borderRadius: 2,
                                    p: 3,
                                    textAlign: 'center',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s ease',
                                    '&:hover': { borderColor: '#818cf8', background: 'rgba(129, 140, 248, 0.05)' }
                                }}
                            >
                                <input
                                    accept={tabValue === 1 ? "audio/*" : "image/*"}
                                    type="file"
                                    hidden
                                    onChange={handleFileChange}
                                />
                                <Button variant="outlined" component="span" sx={{ pointerEvents: 'none', borderRadius: '20px' }}>
                                    {formData.file
                                        ? t('Change File')
                                        : t(tabValue === 1 ? 'Upload Music' : 'Upload Image')}
                                </Button>

                                <Box sx={{ mt: 1.5, opacity: 0.7 }}>
                                    <Typography variant="caption" display="block">
                                        {t('Max file size: 2GB')}
                                    </Typography>
                                    <Typography variant="caption" display="block">
                                        {tabValue === 1
                                            ? t('Supported formats: MP3, WAV, M4A, AAC')
                                            : t('Supported formats: JPG, PNG, GIF, WebP')}
                                    </Typography>
                                </Box>

                                {formData.file && (
                                    <Typography variant="body2" sx={{ mt: 1, fontWeight: 600, color: 'secondary.main' }}>
                                        {formData.file.name}
                                    </Typography>
                                )}
                            </Box>
                        )}

                        {/* Preview Section */}
                        {previewUrl && (
                            <Box sx={{ mt: 2, textAlign: 'center', bgcolor: 'rgba(0,0,0,0.2)', p: 1, borderRadius: 2 }}>
                                {tabValue === 1 ? (
                                    <audio controls src={previewUrl} style={{ width: '100%' }} />
                                ) : (
                                    <img src={previewUrl} alt="Preview" style={{ maxWidth: '100%', maxHeight: '300px', borderRadius: '8px' }} />
                                )}
                            </Box>
                        )}

                        <Divider sx={{ my: 2 }} />

                        {tabValue !== 3 && (
                            <>
                                {/* ZenSky Ads Section */}
                                <Box sx={{ p: 2, bgcolor: 'rgba(129, 140, 248, 0.05)', borderRadius: 3, border: '1px solid rgba(129, 140, 248, 0.2)' }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <AdIcon color="primary" /> {t('ZenSky Ads')}
                                        </Typography>
                                        <Switch
                                            checked={isAd}
                                            onChange={(e) => setIsAd(e.target.checked)}
                                            color="primary"
                                        />
                                    </Box>

                                    {isAd && (
                                        <Box sx={{ mt: 2 }}>
                                            <Typography variant="body2" gutterBottom sx={{ opacity: 0.8 }}>
                                                {t('Promotion Duration')}: <strong>{adDuration} {t('Days')}</strong>
                                            </Typography>
                                            <Slider
                                                value={adDuration}
                                                onChange={(e, val) => setAdDuration(val)}
                                                min={3}
                                                max={90}
                                                step={1}
                                                valueLabelDisplay="auto"
                                                sx={{ mb: 2 }}
                                            />
                                            <Alert icon={false} severity="info" sx={{ bgcolor: 'rgba(129, 140, 248, 0.1)', color: 'inherit', border: 'none' }}>
                                                <Typography variant="body2">
                                                    {t('Total Cost')}: <strong>{adDuration * 5} ZSCoin</strong>
                                                </Typography>
                                                <Typography variant="caption" display="block" sx={{ mt: 0.5, opacity: 0.7 }}>
                                                    {t('Ads are subject to admin review before being displayed.')}
                                                </Typography>
                                            </Alert>
                                        </Box>
                                    )}
                                </Box>
                            </>
                        )}

                        {message && <Alert severity="error" sx={{ mt: 2 }}>{message}</Alert>}

                        <Button
                            type="submit"
                            variant="contained"
                            size="large"
                            fullWidth
                            disabled={loading || (tabValue !== 2 && !formData.file)}
                            sx={{ mt: 2, py: 1.5, borderRadius: '12px', fontWeight: 800 }}
                        >
                            {loading ? <CircularProgress size={24} /> : (isAd ? t('Submit for Review') : t('Post'))}
                        </Button>
                    </Box>
                </CardContent>
            </Card>
        </Container>
    );
};

export default CreatePost;
