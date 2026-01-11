import React, { useState, useEffect, useRef } from 'react';
import {
    Box, Typography, Container, Paper, Avatar, IconButton, 
    Button, Stack, Grid, TextField, Divider, List, ListItem, ListItemText,
    InputAdornment, Tooltip
} from '@mui/material';
import {
    Send as SendIcon,
    ExitToApp as LeaveIcon,
    Chat as ChatIcon,
    People as PeopleIcon,
    AccountCircle
} from '@mui/icons-material';
import { io } from 'socket.io-client';
import { useTranslation } from 'react-i18next';

const ChatLounge = ({ currentUser }) => {
    const { t } = useTranslation();
    const [socket, setSocket] = useState(null);
    const [joined, setJoined] = useState(false);
    const [chatMessages, setChatMessages] = useState([]);
    const [currentMessage, setCurrentMessage] = useState('');
    const [participants, setParticipants] = useState({}); // socketId -> user
    
    const chatEndRef = useRef(null);

    useEffect(() => {
        const newSocket = io();
        setSocket(newSocket);

        newSocket.on('current-participants', (existingParticipants) => {
            setParticipants(existingParticipants);
        });

        newSocket.on('user-joined', ({ socketId, user }) => {
            setParticipants(prev => ({ ...prev, [socketId]: user }));
            setChatMessages(prev => [...prev, {
                id: `system-join-${Date.now()}-${socketId}`,
                system: true,
                message: `${user?.username || 'Unknown'} joined the lounge.`
            }]);
        });

        newSocket.on('user-left', ({ socketId, user }) => {
            setParticipants(prev => {
                const next = { ...prev };
                delete next[socketId];
                return next;
            });
            setChatMessages(prev => [...prev, {
                id: `system-leave-${Date.now()}-${socketId}`,
                system: true,
                message: `${user?.username || 'Unknown'} left the lounge.`
            }]);
        });

        newSocket.on('receive-chat', (msg) => {
            setChatMessages(prev => [...prev, msg]);
        });

        return () => newSocket.disconnect();
    }, []);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatMessages]);

    const handleJoin = () => {
        setJoined(true);
        socket.emit('join-room', { roomName: 'general', user: currentUser });
    };

    const sendChat = (e) => {
        e.preventDefault();
        if (!currentMessage.trim()) return;
        socket.emit('send-chat', { 
            roomName: 'general', 
            message: currentMessage, 
            user: { username: currentUser.username, icon_path: currentUser.icon_path } 
        });
        setCurrentMessage('');
    };

    const handleLeave = () => {
        socket.disconnect();
        window.location.reload();
    };

    if (!joined) {
        return (
            <Container maxWidth="sm" sx={{ py: 10 }}>
                <Paper sx={{ p: 6, borderRadius: '32px', textAlign: 'center', background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(20px)', border: '1px solid rgba(255,255,255,0.1)' }}>
                    <ChatIcon color="primary" sx={{ fontSize: 60, mb: 2 }} />
                    <Typography variant="h4" sx={{ fontWeight: 900, mb: 2 }}>{t('Voice Lounge')}</Typography>
                    <Typography sx={{ opacity: 0.6, mb: 4 }}>{t('Connect to Voice Lounge to talk with others in real-time.')}</Typography>
                    <Button variant="contained" size="large" onClick={handleJoin} sx={{ borderRadius: '30px', px: 6, py: 1.5 }}>{t('Join Lounge')}</Button>
                </Paper>
            </Container>
        );
    }

    return (
        <Container maxWidth={false} disableGutters sx={{ py: 1, height: 'calc(100vh - 100px)', display: 'flex', flexDirection: 'column' }}>
            <Grid container sx={{ height: '100%', width: '100%', m: 0, overflow: 'hidden' }}>
                
                {/* Participants Sidebar */}
                <Grid item xs={12} md={1.5} sx={{ height: '100%', display: { xs: 'none', md: 'flex' }, flexDirection: 'column', p: 1 }}>
                    <Paper sx={{ p: 2, borderRadius: '24px', background: 'rgba(30, 41, 59, 0.6)', backdropFilter: 'blur(10px)', flexGrow: 1, border: '1px solid rgba(255,255,255,0.05)', overflowY: 'auto' }}>
                        <Typography variant="h6" sx={{ fontWeight: 800, mb: 3, display: 'flex', alignItems: 'center', gap: 1, fontSize: '1rem' }}>
                            <PeopleIcon color="primary" fontSize="small" /> {t('Users')}
                        </Typography>
                        <Stack spacing={1.5}>
                            <Stack direction="row" spacing={1} alignItems="center">
                                <Avatar src={currentUser.icon_path ? `/api${currentUser.icon_path}` : undefined} sx={{ width: 28, height: 28, border: '2px solid #818cf8' }} />
                                <Typography variant="caption" sx={{ fontWeight: 700, noWrap: true }}>{currentUser.username}</Typography>
                            </Stack>
                            {Object.values(participants).map((user, i) => (
                                <Stack key={i} direction="row" spacing={1} alignItems="center">
                                    <Avatar src={user?.icon_path ? `/api${user.icon_path}` : undefined} sx={{ width: 28, height: 28 }} />
                                    <Typography variant="caption" noWrap>{user?.username || 'Unknown'}</Typography>
                                </Stack>
                            ))}
                        </Stack>
                        
                        <Box sx={{ mt: 'auto', pt: 4 }}>
                            <Button 
                                fullWidth 
                                variant="outlined" 
                                color="error" 
                                size="small"
                                startIcon={<LeaveIcon />} 
                                onClick={handleLeave}
                                sx={{ borderRadius: '10px', fontSize: '0.75rem' }}
                            >
                                {t('Leave')}
                            </Button>
                        </Box>
                    </Paper>
                </Grid>

                {/* Main Chat Area */}
                <Grid item xs={12} md={10.5} sx={{ height: '100%', display: 'flex', flexDirection: 'column', p: 1 }}>
                    <Paper sx={{ 
                        height: '100%', 
                        display: 'flex', 
                        flexDirection: 'column', 
                        borderRadius: '24px', 
                        background: 'rgba(30, 41, 59, 0.4)', 
                        backdropFilter: 'blur(20px)', 
                        overflow: 'hidden', 
                        border: '1px solid rgba(255,255,255,0.05)' 
                    }}>
                        <Box sx={{ p: 2, borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Stack direction="row" spacing={1} alignItems="center">
                                <ChatIcon color="primary" fontSize="small" />
                                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>{t('Chat')}</Typography>
                            </Stack>
                            <Button size="small" color="error" sx={{ display: { md: 'none' } }} onClick={handleLeave}>{t('Leave')}</Button>
                        </Box>

                        <List sx={{ flexGrow: 1, overflowY: 'auto', p: { xs: 2, md: 4 }, minHeight: 0 }}>
                            {chatMessages.map((msg) => (
                                msg.system ? (
                                    <Typography key={msg.id} variant="caption" sx={{ display: 'block', textAlign: 'center', opacity: 0.4, my: 1, fontStyle: 'italic' }}>
                                        {msg.message}
                                    </Typography>
                                ) : (
                                    <ListItem key={msg.id} alignItems="flex-start" sx={{ px: 0, py: 1.5 }}>
                                        <Avatar 
                                            src={msg.user?.icon_path ? `/api${msg.user.icon_path}` : undefined} 
                                            sx={{ width: 48, height: 48, mr: 2 }}
                                        >
                                            {msg.user?.username?.charAt(0).toUpperCase()}
                                        </Avatar>
                                        <ListItemText
                                            primary={
                                                <Stack direction="row" spacing={1} alignItems="center">
                                                    <Typography variant="body1" sx={{ fontWeight: 800, color: 'primary.light' }}>
                                                        {msg.user?.username}
                                                    </Typography>
                                                    <Typography variant="caption" sx={{ opacity: 0.3 }}>
                                                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </Typography>
                                                </Stack>
                                            }
                                            secondary={
                                                <Typography variant="body1" sx={{ color: 'white', mt: 0.5, wordBreak: 'break-word', lineHeight: 1.6, fontSize: '1.1rem' }}>
                                                    {msg.message}
                                                </Typography>
                                            }
                                        />
                                    </ListItem>
                                )
                            ))}
                            <div ref={chatEndRef} />
                        </List>

                        <Box component="form" onSubmit={sendChat} sx={{ p: 3, bgcolor: 'rgba(0,0,0,0.2)' }}>
                            <TextField
                                fullWidth
                                placeholder={t('Send a message...')}
                                value={currentMessage}
                                onChange={(e) => setCurrentMessage(e.target.value)}
                                autoComplete="off"
                                InputProps={{
                                    sx: { borderRadius: '16px', py: 1, fontSize: '1.1rem' },
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <IconButton type="submit" color="primary" disabled={!currentMessage.trim()} sx={{ p: 1.5 }}>
                                                <SendIcon />
                                            </IconButton>
                                        </InputAdornment>
                                    )
                                }}
                            />
                        </Box>
                    </Paper>
                </Grid>
            </Grid>
        </Container>
    );
};

export default ChatLounge;
