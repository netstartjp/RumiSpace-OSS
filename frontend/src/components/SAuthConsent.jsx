import React, { useEffect, useState } from 'react';
import { Box, Button, Container, Typography, Paper, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';

const SAuthConsent = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search || '');
  const clientId = params.get('client_id') || '';
  const redirectUri = params.get('redirect_uri') || '';
  const scope = params.get('scope') || '';
  const state = params.get('state') || '';
  const responseType = params.get('response_type') || '';

  const [client, setClient] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem('token');

  useEffect(() => {
    if (responseType && responseType !== 'code') {
      setError(t('Unsupported response type.'));
      setLoading(false);
      return;
    }
    axios.get('/api/sauth/authorize/info', {
      params: { client_id: clientId, redirect_uri: redirectUri, scope }
    }).then((res) => {
      setClient(res.data);
      setLoading(false);
    }).catch((err) => {
      setError(t(err.response?.data?.message || 'Failed to load authorization info.'));
      setLoading(false);
    });
  }, [clientId, redirectUri, scope, responseType, t]);

  const redirectWithParams = (paramsObj) => {
    if (!redirectUri) return;
    const url = new URL(redirectUri);
    Object.entries(paramsObj).forEach(([key, value]) => {
      if (value) url.searchParams.set(key, value);
    });
    window.location.href = url.toString();
  };

  const handleApprove = async () => {
    if (!token) {
      navigate('/login');
      return;
    }
    try {
      const res = await axios.post('/api/sauth/authorize/approve', {
        client_id: clientId,
        redirect_uri: redirectUri,
        scope
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      redirectWithParams({ code: res.data.code, state });
    } catch (err) {
      setError(t(err.response?.data?.message || 'Authorization failed.'));
    }
  };

  const handleDeny = () => {
    redirectWithParams({ error: 'access_denied', state });
  };

  return (
    <Container maxWidth="sm" sx={{ py: 8 }}>
      <Paper sx={{ p: 4, borderRadius: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 800, mb: 2 }}>
          {t('SAuth Authorization')}
        </Typography>
        {loading && (
          <Typography color="text.secondary">{t('Loading...')}</Typography>
        )}
        {!loading && error && (
          <Typography color="error">{error}</Typography>
        )}
        {!loading && client && (
          <Box>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t('App requests access to your account:')}
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              {client.name}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {t('Requested permissions')}:
            </Typography>
            <Stack spacing={1} sx={{ mb: 3 }}>
              {client.scope?.length ? client.scope.map((s) => (
                <Typography key={s} variant="body2">• {s}</Typography>
              )) : (
                <Typography variant="body2">• {t('No scopes requested')}</Typography>
              )}
            </Stack>
            {!token && (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {t('Please log in to continue. After logging in, reopen this authorization URL.')}
              </Typography>
            )}
            <Stack direction="row" spacing={2}>
              <Button variant="contained" onClick={handleApprove}>
                {t('Allow')}
              </Button>
              <Button variant="outlined" color="inherit" onClick={handleDeny}>
                {t('Deny')}
              </Button>
            </Stack>
          </Box>
        )}
      </Paper>
    </Container>
  );
};

export default SAuthConsent;
