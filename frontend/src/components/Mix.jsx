import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Box, Container, Typography, CircularProgress, Button } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import PostCard from './PostCard';
import { usePlayer } from '../contexts/PlayerContext';

const Mix = () => {
    const { t } = useTranslation();
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [history, setHistory] = useState([]);
    const observer = useRef();
    const { playTrack } = usePlayer();
    
    // Load history from localStorage on mount
    useEffect(() => {
        const storedHistory = localStorage.getItem('mix_seen_posts');
        if (storedHistory) {
            try {
                setHistory(JSON.parse(storedHistory));
            } catch (e) {
                console.error("Failed to parse history", e);
            }
        }
        // Initial load
        fetchRandomPost(true);
    }, []);

    const fetchRandomPost = async (isInitial = false) => {
        if (loading) return;
        setLoading(true);
        setError(null);

        // Reload history from local storage to ensure freshness
        const storedHistory = localStorage.getItem('mix_seen_posts');
        let currentHistory = [];
        if (storedHistory) {
            try {
                currentHistory = JSON.parse(storedHistory);
            } catch (e) { }
        }

        // Also exclude currently displayed posts to prevent duplicates in current session
        const currentSessionIds = posts.map(p => p.id);
        const excludeList = [...new Set([...currentHistory, ...currentSessionIds])];

        try {
            const res = await axios.get(`/api/posts/random?exclude=${excludeList.join(',')}`);
            const newPost = res.data;

            setPosts(prev => {
                const updated = [...prev, newPost];
                return updated;
            });

            // Add to history
            const newHistory = [...currentHistory, newPost.id];
            setHistory(newHistory);
            localStorage.setItem('mix_seen_posts', JSON.stringify(newHistory));

        } catch (err) {
            if (err.response && err.response.status === 404) {
                // If we run out of posts, reset history and loop
                console.log("All posts seen, looping...");
                localStorage.removeItem('mix_seen_posts');
                setHistory([]);
                
                // Retry immediately with minimal exclusion (just the last one to avoid immediate repeat)
                // We use a timeout to avoid tight loop in case of genuine empty DB
                setTimeout(async () => {
                    try {
                        const lastPostId = posts.length > 0 ? posts[posts.length - 1].id : null;
                        const retryRes = await axios.get(`/api/posts/random${lastPostId ? `?exclude=${lastPostId}` : ''}`);
                        const retryPost = retryRes.data;
                        
                        setPosts(prev => [...prev, retryPost]);
                        
                        // Start new history
                        const resetHistory = [retryPost.id];
                        setHistory(resetHistory);
                        localStorage.setItem('mix_seen_posts', JSON.stringify(resetHistory));
                    } catch (retryErr) {
                         console.error("Failed to restart loop", retryErr);
                         setError(t('No posts available.'));
                    }
                }, 500);

            } else {
                console.error("Error fetching random post", err);
                if (posts.length === 0) setError('Failed to load post. Please try again.');
            }
        } finally {
            setLoading(false);
        }
    };

    const lastPostElementRef = useCallback(node => {
        if (loading) return;
        if (observer.current) observer.current.disconnect();
        observer.current = new IntersectionObserver(entries => {
            if (entries[0].isIntersecting) {
                fetchRandomPost();
            }
        });
        if (node) observer.current.observe(node);
    }, [loading]);
    
    const handleResetHistory = () => {
        localStorage.removeItem('mix_seen_posts');
        setHistory([]);
        setPosts([]);
        setError(null);
        fetchRandomPost(true);
    };

    return (
        <Box sx={{
            height: 'calc(100vh - 64px)', // Adjust based on AppBar height
            width: '100%',
            overflowY: 'scroll',
            scrollSnapType: 'y mandatory',
            '&::-webkit-scrollbar': {
                display: 'none' // Hide scrollbar for immersive feel
            },
            scrollbarWidth: 'none', // Firefox
        }}>
            {posts.map((post, index) => {
                const isLastPost = posts.length === index + 1;
                // Use index in key to allow duplicates when looping
                return (
                    <Box
                        key={`${post.id}-${index}`}
                        data-id={post.id}
                        ref={el => {
                            if (isLastPost) lastPostElementRef(el);
                        }}
                        sx={{
                            height: '100%',
                            width: '100%',
                            scrollSnapAlign: 'start',
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            p: 2
                        }}
                    >
                        <Container maxWidth="sm">
                            <PostCard post={post} onDelete={() => { 
                                // Remove from view if deleted
                                setPosts(prev => prev.filter((p, i) => i !== index));
                            }} />
                        </Container>
                    </Box>
                );
            })}

            {loading && (
                <Box sx={{
                    height: posts.length === 0 ? '100%' : 'auto',
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    p: 2,
                    scrollSnapAlign: 'start'
                }}>
                    <CircularProgress />
                </Box>
            )}

            {!loading && error && posts.length === 0 && (
                 <Box sx={{
                    height: '100%',
                    width: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    p: 2,
                    textAlign: 'center'
                }}>
                    <Typography variant="h6" color="text.secondary" gutterBottom>
                        {error}
                    </Typography>
                    <Button
                        variant="contained"
                        startIcon={<RefreshIcon />}
                        onClick={handleResetHistory}
                        sx={{ mt: 2 }}
                    >
                        {t('Reset History')}
                    </Button>
                </Box>
            )}
            
            {!loading && posts.length > 0 && error === null && (
                 // Bottom spacer or end message if needed, 
                 // but typically we just stop loading.
                 // If we want to show "End of content", we can check if last fetch failed with 404
                 null
            )}
        </Box>
    );
};

export default Mix;

