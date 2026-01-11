import React, { useState } from 'react';
import axios from 'axios';
import { TextField, Button, Container, Typography, Box, CircularProgress, Divider } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import FingerprintIcon from '@mui/icons-material/Fingerprint';
import BoltIcon from '@mui/icons-material/Bolt';
import CloudIcon from '@mui/icons-material/Cloud';
import { startAuthentication } from '@simplewebauthn/browser';
import { useTheme } from '@mui/material/styles';

const Login = ({ setToken }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const { email, password } = formData;

  const onChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const res = await axios.post('/api/login', formData);
      localStorage.setItem('token', res.data.token);
      setToken(res.data.token);

      // React Routerでスムーズに遷移
      navigate('/');
    } catch (err) {
      setMessage(t(err.response?.data?.message || 'Login failed'));
      setLoading(false);
    }
  };

  const onPasskeyLogin = async () => {
    setLoading(true);
    setMessage('');
    try {
      // 1. Get authentication options from server
      const optionsRes = await axios.post('/api/passkey/login-options');

      // 2. Start authentication ceremony
      const asseResp = await startAuthentication(optionsRes.data);

      // 3. Send response back to server for verification
      const verifyRes = await axios.post('/api/passkey/login-verify', asseResp);

      if (verifyRes.data.verified && verifyRes.data.token) {
        localStorage.setItem('token', verifyRes.data.token);
        setToken(verifyRes.data.token);
        navigate('/');
      } else {
        setMessage(t('Passkey authentication failed.'));
        setLoading(false);
      }
    } catch (err) {
      console.error("Passkey Login Error:", err);
      if (err.name === 'NotAllowedError') {
        setMessage(t('Passkey authentication cancelled.'));
      } else {
        setMessage(t('Failed to sign in with Passkey. Please try again.'));
      }
      setLoading(false);
    }
  };

  const onMiAuthLogin = async () => {
    setLoading(true);
    setMessage('');
    try {
      const host = prompt('MiAuthで接続するMisskeyサーバーのホスト名を入力してください（例: misskey.io）');
      if (!host) {
        setLoading(false);
        return;
      }
      const startRes = await axios.post('/api/auth/miauth/start', { host });
      window.open(startRes.data.auth_url, '_blank', 'noopener');

      // Poll verify a few times to allow user to approve
      let token = null;
      let lastError = null;
      for (let i = 0; i < 10; i++) {
        try {
          const verifyRes = await axios.post('/api/auth/miauth/verify', { host, session: startRes.data.session });
          token = verifyRes.data.token;
          break;
        } catch (err) {
          lastError = err;
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      if (!token) {
        throw lastError || new Error('MiAuth verify failed');
      }

      localStorage.setItem('token', token);
      setToken(token);
      navigate('/');
    } catch (err) {
      console.error('MiAuth Login Error:', err);
      if (err.response?.data?.message) {
        setMessage(err.response.data.message);
      } else {
        setMessage('MiAuthログインに失敗しました。サーバーで承認後に再度お試しください。');
      }
      setLoading(false);
    }
  };

  const onNostrLogin = async () => {
    setLoading(true);
    setMessage('');
    try {
      if (!window.nostr) {
        throw new Error('nostr_missing');
      }

      const pubkey = await window.nostr.getPublicKey();
      const challengeRes = await axios.post('/api/auth/nostr/challenge', { pubkey_hint: pubkey });
      const { challenge_id, challenge } = challengeRes.data;

      const event = {
        kind: 27235,
        created_at: Math.floor(Date.now() / 1000),
        tags: [['challenge', challenge]],
        content: challenge,
        pubkey
      };

      const signedEvent = await window.nostr.signEvent(event);
      const verifyRes = await axios.post('/api/auth/nostr/verify', { challenge_id, event: signedEvent });

      localStorage.setItem('token', verifyRes.data.token);
      setToken(verifyRes.data.token);
      navigate('/');
    } catch (err) {
      console.error('Nostr Login Error:', err);
      if (err.message === 'nostr_missing') {
        setMessage('Nostr拡張（NIP-07）が見つかりません。ブラウザにインストールしてください。');
      } else if (err.response?.data?.message) {
        setMessage(err.response.data.message);
      } else {
        setMessage('Nostrログインに失敗しました。もう一度お試しください。');
      }
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="xs">
      <Box
        sx={{
          marginTop: 8,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          background: theme.palette.mode === 'light' ? 'rgba(255,255,255,0.92)' : 'rgba(30, 41, 59, 0.6)',
          backdropFilter: 'blur(12px)',
          padding: 4,
          borderRadius: 4,
          border: theme.palette.mode === 'light' ? '1px solid rgba(0,0,0,0.05)' : '1px solid rgba(255, 255, 255, 0.1)',
          boxShadow: theme.palette.mode === 'light'
            ? '0 12px 30px rgba(0,0,0,0.08)'
            : '0 18px 40px rgba(0,0,0,0.5)'
        }}
      >
        <Typography component="h1" variant="h4" sx={{ fontWeight: 800, mb: 3 }}>
          {t('Login')}
        </Typography>
        <Box component="form" onSubmit={onSubmit} sx={{ mt: 1, width: '100%' }}>
          <TextField
            margin="normal"
            required
            fullWidth
            id="email"
            label={t('Username or Email')}
            name="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={onChange}
            disabled={loading}
          />
          <TextField
            margin="normal"
            required
            fullWidth
            name="password"
            label={t('Password')}
            type="password"
            id="password"
            autoComplete="current-password"
            value={password}
            onChange={onChange}
            disabled={loading}
          />
          <Button
            type="submit"
            fullWidth
            variant="contained"
            sx={{ mt: 3, mb: 2, py: 1.5, borderRadius: '12px' }}
            disabled={loading}
          >
            {loading ? <CircularProgress size={24} color="inherit" /> : t('Login')}
          </Button>

          <Divider sx={{ my: 3 }}>
            <Typography variant="body2" sx={{ opacity: 0.5 }}>{t('OR')}</Typography>
          </Divider>

          <Button
            fullWidth
            variant="outlined"
            startIcon={<FingerprintIcon />}
            onClick={onPasskeyLogin}
            disabled={loading}
            sx={{ 
              py: 1.5, 
              borderRadius: '12px',
              borderColor: 'rgba(129, 140, 248, 0.5)',
              color: 'primary.light'
            }}
          >
            {t('Sign in with Passkey')}
          </Button>

          <Button
            fullWidth
            variant="outlined"
            startIcon={<BoltIcon />}
            onClick={onNostrLogin}
            disabled={loading}
            sx={{
              mt: 2,
              py: 1.5,
              borderRadius: '12px',
              borderColor: 'rgba(56, 189, 248, 0.5)',
              color: 'secondary.light'
            }}
          >
            Nostr (NIP-07) でサインイン
          </Button>

          <Button
            fullWidth
            variant="outlined"
            startIcon={<CloudIcon />}
            onClick={onMiAuthLogin}
            disabled={loading}
            sx={{
              mt: 2,
              py: 1.5,
              borderRadius: '12px',
              borderColor: 'rgba(59, 130, 246, 0.5)',
              color: 'primary.light'
            }}
          >
            MiAuth (Misskey) でサインイン
          </Button>

          {message && <Typography color="error" align="center" sx={{ mt: 2 }}>{message}</Typography>}
        </Box>
      </Box>
    </Container>
  );
};

export default Login;
