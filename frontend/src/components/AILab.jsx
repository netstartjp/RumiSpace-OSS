import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import {
    Container, Box, Typography, TextField, Button, Paper,
    List, ListItem, ListItemText, ListItemAvatar, Avatar,
    CircularProgress, useTheme, Card, CardContent
} from '@mui/material';
import { Send as SendIcon, SmartToy as RobotIcon, Person as PersonIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import MarkdownRenderer from './MarkdownRenderer';

const AILab = () => {
    const { t } = useTranslation();
    const theme = useTheme();
    const [messages, setMessages] = useState([
        { id: 1, text: t("Hello! I'm the AI Lab assistant. Ask me anything about Rumi Space!"), sender: 'ai' }
    ]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim()) return;

        const userMessage = { id: Date.now(), text: input, sender: 'user' };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setLoading(true);

        try {
            const token = localStorage.getItem('token');
            const response = await axios.post('/api/ai/chat',
                { message: userMessage.text },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            const aiMessage = {
                id: Date.now() + 1,
                text: response.data.answer,
                sender: 'ai',
                score: response.data.score
            };
            setMessages(prev => [...prev, aiMessage]);

        } catch (error) {
            console.error('AI Chat Error:', error);
            const errorMessage = {
                id: Date.now() + 1,
                text: t("Sorry, I'm having trouble connecting to the server."),
                sender: 'ai'
            };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Container maxWidth="md" sx={{ py: 4, height: '85vh', display: 'flex', flexDirection: 'column' }}>
            <Card sx={{
                flexGrow: 1,
                display: 'flex',
                flexDirection: 'column',
                background: theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.8)' : '#ffffff',
                backdropFilter: 'blur(20px)',
                borderRadius: 4,
                border: '1px solid',
                borderColor: 'divider',
                overflow: 'hidden'
            }}>
                {/* Header */}
                <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider', bgcolor: 'primary.main', color: 'white' }}>
                    <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 700 }}>
                        <RobotIcon /> AI Lab
                    </Typography>
                    <Typography variant="caption" sx={{ opacity: 0.8 }}>
                        {t('Experimental Feature - Ask about Rumi Space, ZSCoin, and more.')}
                    </Typography>
                </Box>

                {/* Chat Area */}
                <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {messages.map((msg) => (
                        <Box
                            key={msg.id}
                            sx={{
                                display: 'flex',
                                justifyContent: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                                mb: 1
                            }}
                        >
                            <Box sx={{ display: 'flex', flexDirection: msg.sender === 'user' ? 'row-reverse' : 'row', alignItems: 'flex-start', gap: 1, maxWidth: '80%' }}>
                                <Avatar sx={{
                                    bgcolor: msg.sender === 'user' ? 'secondary.main' : 'primary.main',
                                    width: 32, height: 32
                                }}>
                                    {msg.sender === 'user' ? <PersonIcon fontSize="small" /> : <RobotIcon fontSize="small" />}
                                </Avatar>
                                <Paper sx={{
                                    p: 2,
                                    borderRadius: 3,
                                    bgcolor: msg.sender === 'user' ? 'primary.light' : (theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'grey.100'),
                                    color: msg.sender === 'user' ? 'primary.contrastText' : 'text.primary',
                                    borderTopLeftRadius: msg.sender === 'ai' ? 0 : 3,
                                    borderTopRightRadius: msg.sender === 'user' ? 0 : 3
                                }}>
                                    <Box sx={{ '& p': { m: 0 } }}>
                                        <MarkdownRenderer content={msg.text} />
                                    </Box>
                                    {msg.score !== undefined && (
                                        <Typography variant="caption" display="block" sx={{ mt: 0.5, opacity: 0.5, textAlign: 'right' }}>
                                            Confidence: {msg.score}
                                        </Typography>
                                    )}
                                </Paper>
                            </Box>
                        </Box>
                    ))}
                    {loading && (
                        <Box sx={{ display: 'flex', justifyContent: 'flex-start', mb: 1 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Avatar sx={{ bgcolor: 'primary.main', width: 32, height: 32 }}><RobotIcon fontSize="small" /></Avatar>
                                <CircularProgress size={20} />
                            </Box>
                        </Box>
                    )}
                    <div ref={messagesEndRef} />
                </Box>

                {/* Input Area */}
                <Box component="form" onSubmit={handleSend} sx={{ p: 2, bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.2)' : 'grey.50', borderTop: 1, borderColor: 'divider' }}>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <TextField
                            fullWidth
                            placeholder={t("Type your question...")}
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            disabled={loading}
                            variant="outlined"
                            size="small"
                            sx={{
                                '& .MuiOutlinedInput-root': {
                                    bgcolor: theme.palette.background.paper,
                                    borderRadius: 2
                                }
                            }}
                        />
                        <Button
                            type="submit"
                            variant="contained"
                            disabled={loading || !input.trim()}
                            sx={{ borderRadius: 2, minWidth: 50 }}
                        >
                            <SendIcon />
                        </Button>
                    </Box>
                </Box>
            </Card>
        </Container>
    );
};

export default AILab;
