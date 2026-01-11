import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Box, Stack, TextField, IconButton, Tooltip, Typography, CircularProgress, Button, InputAdornment, Paper, Avatar } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import axios from '../axiosConfig';
import PostCard from './PostCard';
import { useTranslation } from 'react-i18next';

const operatorHints = [
    { label: 'user:', desc: 'ユーザー名にマッチ（例: user:alice）' },
    { label: 'type:', desc: '投稿タイプを指定（image | music | thought | mix | novel）' },
    { label: 'tag: または #', desc: 'ハッシュタグで絞り込み（例: #music または tag:music）' },
    { label: 'before:/after:', desc: '日付で絞り込み（例: before:2025-12-31）' }
];

const Search = () => {
    const { t } = useTranslation();
    const location = useLocation();
    const navigate = useNavigate();
    const searchQuery = useMemo(() => new URLSearchParams(location.search).get('query') || '', [location.search]);

    const [input, setInput] = useState(searchQuery);
    const [results, setResults] = useState([]);
    const [userResults, setUserResults] = useState([]);
    const [externalAccount, setExternalAccount] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [userError, setUserError] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);

    useEffect(() => {
        setInput(searchQuery);
        setPage(1);
    }, [searchQuery]);

    useEffect(() => {
        const fetchResults = async () => {
            if (!searchQuery.trim()) {
                setResults([]);
                setError('');
                return;
            }
            setLoading(true);
            setError('');
            setUserError('');
            try {
                const postRes = await axios.get('/api/search/posts', {
                    params: { query: searchQuery, page }
                });
                let userRes = null;
                if (page === 1) {
                    try {
                        userRes = await axios.get('/api/search/users', {
                            params: { query: searchQuery }
                        });
                    } catch (userErr) {
                        console.error('User search failed', userErr);
                        setUserError(userErr.response?.data?.message || t('Failed to search users.'));
                    }
                }
                if (page === 1) {
                    setResults(postRes.data.posts || []);
                    setUserResults(userRes?.data?.users || []);
                    setExternalAccount(userRes?.data?.external || null);
                } else {
                    setResults(prev => [...prev, ...(postRes.data.posts || [])]);
                }
                setTotalPages(postRes.data.totalPages || 1);
            } catch (err) {
                console.error('Search failed', err);
                setError(err.response?.data?.message || '検索に失敗しました');
            } finally {
                setLoading(false);
            }
        };
        fetchResults();
    }, [searchQuery, page]);

    const handleSubmit = (e) => {
        e.preventDefault();
        const q = input.trim();
        if (!q) return;
        navigate(`/search?query=${encodeURIComponent(q)}`);
    };

    return (
        <Box sx={{ maxWidth: 960, mx: 'auto', px: { xs: 2, md: 0 }, py: 3 }}>
            <Stack direction="row" alignItems="center" spacing={1} component="form" onSubmit={handleSubmit}>
                <TextField
                    fullWidth
                    label={t('Search')}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    size="small"
                    InputProps={{
                        endAdornment: (
                            <InputAdornment position="end">
                                <IconButton type="submit" color="primary">
                                    <SearchIcon />
                                </IconButton>
                            </InputAdornment>
                        )
                    }}
                />
                <Tooltip
                    placement="bottom"
                    title={
                        <Box>
                            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>利用可能な演算子</Typography>
                            {operatorHints.map(hint => (
                                <Typography key={hint.label} variant="body2" sx={{ display: 'block' }}>
                                    <strong>{hint.label}</strong> {hint.desc}
                                </Typography>
                            ))}
                        </Box>
                    }
                >
                    <IconButton color="primary">
                        <InfoOutlinedIcon />
                    </IconButton>
                </Tooltip>
            </Stack>

            {searchQuery && (
                <Box sx={{ mt: 2 }}>
                    <Typography variant="body2" color="text.secondary">
                        クエリ: {searchQuery}
                    </Typography>
                </Box>
            )}


            {(userResults.length > 0 || externalAccount || userError) && (
                <Box sx={{ mt: 3 }}>
                    <Typography variant="h6" sx={{ mb: 1, fontWeight: 800 }}>
                        {t('Users')}
                    </Typography>
                    <Stack spacing={1}>
                        {userResults.map(user => (
                            <Paper
                                key={user.id}
                                component="a"
                                href={`/users/${user.username}`}
                                onClick={(e) => {
                                    e.preventDefault();
                                    navigate(`/users/${user.username}`);
                                }}
                                sx={{
                                    p: 1.5,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1.5,
                                    textDecoration: 'none',
                                    cursor: 'pointer'
                                }}
                            >
                                <Avatar
                                    src={user.icon_path ? `/api${user.icon_path}` : undefined}
                                    sx={{ width: 36, height: 36 }}
                                >
                                    {user.display_name?.charAt(0)?.toUpperCase() || user.username?.charAt(0)?.toUpperCase()}
                                </Avatar>
                                <Box>
                                    <Typography variant="subtitle1" fontWeight={700}>
                                        {user.display_name || user.username}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        @{user.username}
                                    </Typography>
                                </Box>
                            </Paper>
                        ))}

                        {externalAccount && (
                            <Paper
                                key={externalAccount.handle}
                                sx={{
                                    p: 1.5,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1.5
                                }}
                            >
                                <Avatar
                                    src={externalAccount.avatar || undefined}
                                    sx={{ width: 36, height: 36 }}
                                >
                                    {externalAccount.displayName?.charAt(0)?.toUpperCase() || externalAccount.username?.charAt(0)?.toUpperCase()}
                                </Avatar>
                                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                    <Typography variant="subtitle1" fontWeight={700} noWrap>
                                        {externalAccount.displayName}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" noWrap>
                                        {externalAccount.handle}
                                    </Typography>
                                </Box>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    onClick={() => navigate(`/federation/profile?handle=${encodeURIComponent(externalAccount.handle)}`)}
                                >
                                    {t('View profile')}
                                </Button>
                            </Paper>
                        )}

                        {userResults.length === 0 && !externalAccount && !userError && (
                            <Typography variant="body2" color="text.secondary">
                                {t('No users found.')}
                            </Typography>
                        )}

                        {userError && (
                            <Typography variant="body2" color="error">
                                {userError}
                            </Typography>
                        )}
                    </Stack>
                </Box>
            )}

            {error && (
                <Paper sx={{ mt: 2, p: 2, border: '1px solid', borderColor: 'error.main' }}>
                    <Typography color="error">{error}</Typography>
                </Paper>
            )}

            <Stack spacing={2} sx={{ mt: 3 }}>
                {results.map(post => (
                    <PostCard key={post.id} post={post} />
                ))}
            </Stack>

            {loading && (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
                    <CircularProgress />
                </Box>
            )}

            {!loading && results.length > 0 && page < totalPages && (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                    <Button variant="outlined" onClick={() => setPage(prev => prev + 1)}>
                        もっと見る
                    </Button>
                </Box>
            )}

            {!loading && searchQuery && results.length === 0 && !error && (
                <Typography sx={{ mt: 3 }} color="text.secondary">
                    一致する投稿がありませんでした。
                </Typography>
            )}
        </Box>
    );
};

export default Search;
