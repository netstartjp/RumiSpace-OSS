import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { TextField, Button, Container, Typography, Box, CircularProgress, FormControlLabel, Checkbox, Link as MuiLink } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import HCaptcha from '@hcaptcha/react-hcaptcha';

const Register = ({ setToken }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: ''
  });
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [captchaToken, setCaptchaToken] = useState(null);
  const [formStartTime] = useState(Date.now());
  const reservedUsernames = new Set(['new_federation_relay']);
  const [usernameAvailabilityMessage, setUsernameAvailabilityMessage] = useState('');
  const [checkingUsername, setCheckingUsername] = useState(false);

  const { username, email, password } = formData;
  const showFediverseWarning = /[^A-Za-z0-9]/.test(username || '');

  const onChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  useEffect(() => {
    let active = true;
    const trimmedUsername = (username || '').trim();

    if (!trimmedUsername) {
      setUsernameAvailabilityMessage('');
      setCheckingUsername(false);
      return () => {};
    }

    if (reservedUsernames.has(trimmedUsername.toLowerCase())) {
      setUsernameAvailabilityMessage(t('This username is reserved for the federation relay account. Please choose another.'));
      setCheckingUsername(false);
      return () => {};
    }

    const timer = setTimeout(async () => {
      setCheckingUsername(true);
      try {
        const res = await axios.get('/api/users/check-username', {
          params: { username: trimmedUsername }
        });
        if (!active) return;
        if (res.data?.available) {
          setUsernameAvailabilityMessage('');
        } else {
          setUsernameAvailabilityMessage(t(res.data?.message || 'This username has been used before and cannot be used'));
        }
      } catch (err) {
        if (!active) return;
        setUsernameAvailabilityMessage('');
      } finally {
        if (active) setCheckingUsername(false);
      }
    }, 400);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [username, t, reservedUsernames]);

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

  const enablePushAfterRegister = async (authToken) => {
    if (!authToken) return;
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      return;
    }
    if (Notification.permission === 'denied') return;
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return;

    const res = await axios.get('/api/push/public-key');
    const publicKey = res.data?.publicKey;
    if (!publicKey) return;

    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey)
    });
    await axios.post('/api/push/subscribe', { subscription }, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const normalizedUsername = (username || '').trim().toLowerCase();
    if (reservedUsernames.has(normalizedUsername)) {
      setMessage(t('This username is reserved for the federation relay account. Please choose another.'));
      return;
    }
    if (usernameAvailabilityMessage) {
      setMessage(usernameAvailabilityMessage);
      return;
    }
    setLoading(true);
    setMessage('');

    try {
      const res = await axios.post('/api/register', {
        ...formData,
        honeypot,
        timestamp: formStartTime,
        'h-captcha-response': captchaToken
      });

      if (res.data.token) {
        localStorage.setItem('token', res.data.token);
        setToken(res.data.token);

        try {
          await enablePushAfterRegister(res.data.token);
        } catch (err) {
          console.warn('Push enable after register failed:', err);
        }

        // React Routerでスムーズに遷移
        navigate('/');
      } else {
        setMessage(t(res.data.message));
        setLoading(false);
      }
    } catch (err) {
      setMessage(t(err.response?.data?.message || 'Registration failed'));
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
        }}
      >
        <Typography component="h1" variant="h5">
          {t('Register')}
        </Typography>
        <Box component="form" onSubmit={onSubmit} sx={{ mt: 1 }}>
          <TextField
            margin="normal"
            required
            fullWidth
            id="username"
            label={t('Username')}
            name="username"
            autoComplete="username"
            autoFocus
            value={username}
            onChange={onChange}
            disabled={loading}
          />
          {showFediverseWarning && (
            <Typography variant="body2" color="error" sx={{ mt: 0.5 }}>
              {t('Fediverse ID warning')}
            </Typography>
          )}
          {usernameAvailabilityMessage && (
            <Typography variant="body2" color="error" sx={{ mt: 0.5 }}>
              {usernameAvailabilityMessage}
            </Typography>
          )}
          <TextField
            margin="normal"
            required
            fullWidth
            id="email"
            label={t('Email Address')}
            name="email"
            autoComplete="email"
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
          <FormControlLabel
            control={<Checkbox checked={agreed} onChange={(e) => setAgreed(e.target.checked)} color="primary" />}
            label={
              <Typography variant="body2">
                {t('I agree to the')}{' '}
                <MuiLink href="/terms" target="_blank" rel="noopener">{t('Terms of Service')}</MuiLink>
                {' '}{t('and')}{' '}
                <MuiLink href="/privacy" target="_blank" rel="noopener">{t('Privacy Policy')}</MuiLink>
                {t('agree_suffix')}
              </Typography>
            }
            sx={{ mt: 2, textAlign: 'left' }}
          />
          {/* Honeypot field - hidden from users but visible to bots */}
          <TextField
            name="website"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            sx={{ display: 'none' }}
            tabIndex={-1}
            autoComplete="off"
          />

          <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
            <HCaptcha
              sitekey={import.meta.env.VITE_HCAPTCHA_SITE_KEY || '10000000-ffff-ffff-ffff-000000000001'}
              onVerify={(token) => setCaptchaToken(token)}
              onExpire={() => setCaptchaToken(null)}
              theme="dark"
            />
          </Box>

          <Button
            type="submit"
            fullWidth
            variant="contained"
            sx={{ mt: 3, mb: 2 }}
            disabled={loading || checkingUsername || !agreed || !captchaToken}
          >
            {loading ? <CircularProgress size={24} color="inherit" /> : t('Register')}
          </Button>
          {message && <Typography color="error">{message}</Typography>}
        </Box>
      </Box>
    </Container>
  );
};

export default Register;
