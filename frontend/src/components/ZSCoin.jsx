import React, { useEffect, useState } from 'react';
import {
    Box, Typography, Paper, CircularProgress, Container, Card, CardContent,
    Tabs, Tab, TextField, Button, Table, TableBody, TableCell, TableHead, TableRow, Alert, Snackbar
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { format } from 'date-fns';

const ZSCoin = ({ user }) => {
    const { t } = useTranslation();
    const [balance, setBalance] = useState(null);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState(0); // 0 for Balance, 1 for Transfer, 2 for History
    const [recipientUsername, setRecipientUsername] = useState('');
    const [amount, setAmount] = useState('');
    const [message, setMessage] = useState('');
    const [history, setHistory] = useState([]);
    const [transferStatus, setTransferStatus] = useState({ success: false, message: '' });
    const [snackbarOpen, setSnackbarOpen] = useState(false);

    const fetchBalance = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get('/api/zscoin', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setBalance(response.data.balance);
        } catch (error) {
            console.error('Error fetching ZSCoin balance:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchHistory = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get('/api/zscoin/history', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setHistory(response.data);
        } catch (error) {
            console.error('Error fetching ZSCoin history:', error);
        }
    };

    useEffect(() => {
        if (user) {
            fetchBalance();
            if (tab === 2) { // Only fetch history when Passbook tab is active
                fetchHistory();
            }
        }
    }, [user, tab]); // Refetch balance on user or tab change, refetch history on tab change to 2

    const handleTabChange = (event, newValue) => {
        setTab(newValue);
    };

    const handleTransfer = async () => {
        setTransferStatus({ success: false, message: '' });
        setSnackbarOpen(false);
        try {
            const token = localStorage.getItem('token');
            const response = await axios.post('/api/zscoin/transfer', {
                recipientUsername,
                amount: parseInt(amount),
                description: message
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setTransferStatus({ success: true, message: t('Transfer successful') });
            setSnackbarOpen(true);
            setRecipientUsername('');
            setAmount('');
            setMessage('');
            fetchBalance(); // Refresh balance after transfer
            fetchHistory(); // Refresh history after transfer
        } catch (error) {
            const errorMessage = error.response?.data?.message || t('Failed to transfer ZSCoin.');
            setTransferStatus({ success: false, message: errorMessage });
            setSnackbarOpen(true);
            console.error('Error during ZSCoin transfer:', error);
        }
    };

    if (!user) {
        return (
            <Box sx={{ p: 4, textAlign: 'center' }}>
                <Typography>{t('Please login to view your ZSCoin.')}</Typography>
            </Box>
        );
    }

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Container maxWidth="md" sx={{ py: 4 }}>
            <Paper
                elevation={0}
                sx={{
                    p: 4,
                    borderRadius: 4,
                    textAlign: 'center',
                    background: 'linear-gradient(135deg, #FFD700 0%, #FFA500 100%)',
                    color: '#fff',
                    mb: 4,
                    boxShadow: '0 8px 32px rgba(255, 165, 0, 0.3)'
                }}
            >
                <Typography variant="h5" gutterBottom fontWeight="bold" sx={{ opacity: 0.9 }}>
                    {t('ZSCoin Balance')}
                </Typography>
                <Typography variant="h2" fontWeight="900" sx={{ textShadow: '2px 2px 4px rgba(0,0,0,0.1)' }}>
                    {balance} <Typography component="span" variant="h4" fontWeight="bold">ZSC</Typography>
                </Typography>
            </Paper>

            <Tabs value={tab} onChange={handleTabChange} centered sx={{ mb: 3 }}>
                <Tab label={t('How to earn ZSCoin')} />
                <Tab label={t('Transfer')} />
                <Tab label={t('Passbook')} />
            </Tabs>

            {tab === 0 && (
                <Card sx={{ borderRadius: 4, bgcolor: 'background.paper' }}>
                    <CardContent sx={{ p: 3 }}>
                        <Typography variant="h6" gutterBottom fontWeight="bold" color="primary">
                            {t('How to earn ZSCoin')}
                        </Typography>
                        <Box component="ul" sx={{ pl: 2, m: 0 }}>
                            <Typography component="li" variant="body1" sx={{ mb: 1 }}>
                                {t('Post a new content: 1 ZSC')}
                            </Typography>
                            <Typography component="li" variant="body1" sx={{ mb: 1 }}>
                                {t('Invite a friend: 50 ZSC (for both you and your friend)')}
                            </Typography>
                        </Box>
                    </CardContent>
                </Card>
            )}

            {tab === 1 && (
                <Card sx={{ borderRadius: 4, bgcolor: 'background.paper', p: 3 }}>
                    <Typography variant="h6" gutterBottom fontWeight="bold" color="primary">
                        {t('Transfer')}
                    </Typography>
                    <TextField
                        label={t('Recipient Username')}
                        fullWidth
                        margin="normal"
                        value={recipientUsername}
                        onChange={(e) => setRecipientUsername(e.target.value)}
                    />
                    <TextField
                        label={t('Amount')}
                        fullWidth
                        margin="normal"
                        type="number"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        inputProps={{ min: 1 }}
                    />
                    <TextField
                        label={t('Message (Optional)')}
                        fullWidth
                        margin="normal"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        multiline
                        rows={2}
                    />
                    <Button
                        variant="contained"
                        color="primary"
                        fullWidth
                        sx={{ mt: 2 }}
                        onClick={handleTransfer}
                        disabled={!recipientUsername || !amount || parseInt(amount) <= 0}
                    >
                        {t('Send')}
                    </Button>
                    <Snackbar
                        open={snackbarOpen}
                        autoHideDuration={6000}
                        onClose={() => setSnackbarOpen(false)}
                        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                    >
                        <Alert onClose={() => setSnackbarOpen(false)} severity={transferStatus.success ? 'success' : 'error'} sx={{ width: '100%' }}>
                            {transferStatus.message}
                        </Alert>
                    </Snackbar>
                </Card>
            )}

            {tab === 2 && (
                <Card sx={{ borderRadius: 4, bgcolor: 'background.paper', p: 3 }}>
                    <Typography variant="h6" gutterBottom fontWeight="bold" color="primary">
                        {t('Passbook / History')}
                    </Typography>
                    {history.length === 0 ? (
                        <Typography sx={{ mt: 2 }}>{t('No transaction history yet.')}</Typography>
                    ) : (
                        <Box sx={{ mt: 2, overflowX: 'auto' }}>
                            <Table size="small" sx={{ minWidth: 600 }}>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>{t('Date')}</TableCell>
                                        <TableCell>{t('Type')}</TableCell>
                                        <TableCell>{t('Sender')}/{t('Receiver')}</TableCell>
                                        <TableCell align="right">{t('Amount')}</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {history.map((tx) => (
                                        <TableRow key={tx.id}>
                                            <TableCell>{format(new Date(tx.createdAt), 'yyyy/MM/dd HH:mm')}</TableCell>
                                            <TableCell>
                                                {tx.type === 'reward' ? t('System Reward') :
                                                    tx.type === 'invitation' ? (tx.isSender ? t('Invitation Bonus') : t('Welcome Bonus')) :
                                                        tx.type === 'ad_payment' ? t('Ad Payment') :
                                                            t('User Transfer')}
                                            </TableCell>
                                            <TableCell>
                                                {tx.isSender ? (
                                                    tx.receiver_id ? `${t('To')}: @${tx.otherUserName}` : t('System')
                                                ) : (
                                                    tx.sender_id ? `${t('From')}: @${tx.otherUserName}` : t('System')
                                                )}
                                            </TableCell>
                                            <TableCell align="right" sx={{ color: tx.isSender || tx.amount < 0 ? 'error.main' : 'success.main', fontWeight: 'bold' }}>
                                                {tx.isSender || tx.amount < 0 ? '-' : '+'}{Math.abs(tx.amount)} ZSC
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </Box>
                    )}
                </Card>
            )}
        </Container>
    );
};

export default ZSCoin;