import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Typography,
  Box,
  Link,
  IconButton
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslation } from 'react-i18next';
import axios from 'axios';

const FEDIVERSE_ALIAS_REGEX = /^[A-Za-z0-9]+$/;

const FediverseAliasDialog = ({ open, onClose, onDismiss }) => {
  const { t } = useTranslation();
  const [alias, setAlias] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const canDismiss = typeof onDismiss === 'function';

  useEffect(() => {
    if (!open) {
      setAlias('');
      setError('');
      setSubmitting(false);
    }
  }, [open]);

  const handleSubmit = async () => {
    const nextAlias = (alias || '').trim();
    if (!nextAlias) {
      setError(t('Fediverse alias is required'));
      return;
    }
    if (!FEDIVERSE_ALIAS_REGEX.test(nextAlias)) {
      setError(t('Fediverse alias must be alphanumeric only'));
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      await axios.post('/api/users/me/fediverse-alias', { alias: nextAlias }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSubmitting(false);
      onClose(true);
    } catch (err) {
      setSubmitting(false);
      setError(t(err.response?.data?.message || 'Failed to save Fediverse alias'));
    }
  };

  const handleClose = () => {
    onClose(false);
  };

  return (
    <Dialog
      open={open}
      onClose={canDismiss ? undefined : handleClose}
      fullWidth
      maxWidth="sm"
      disableEscapeKeyDown={canDismiss}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {t('Set Fediverse ID')}
        {canDismiss && (
          <IconButton onClick={onDismiss} size="small">
            <CloseIcon fontSize="small" />
          </IconButton>
        )}
      </DialogTitle>
        <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {t('Create a dedicated Fediverse ID if you want to use federation or Nostr integration.')}
        </Typography>
        <Box
          sx={{
            p: 2,
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'error.main',
            bgcolor: 'rgba(239, 68, 68, 0.08)',
            mb: 2
          }}
        >
          <Typography variant="subtitle2" color="error" sx={{ fontWeight: 700, mb: 1 }}>
            {t('Important Notice')}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 700, mb: 1 }}>
            {t('We deeply apologize for the inconvenience caused by the database reset.')}
          </Typography>
          <Typography variant="body2" sx={{ mb: 1 }}>
            {t('You can use the Fediverse ID you set here for Fediverse and Nostr integrations. (Your current ID is also available.)')}
          </Typography>
          <Typography variant="body2" sx={{ mb: 1 }}>
            {t('Note: Federation uses zspick.site, not zssu.me.')}
          </Typography>
          <Typography variant="body2" sx={{ mb: 1 }}>
            {t('Federation uses @username@zspick.site or fediverseId@zspick.site.')}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('We will strengthen our backups, add safety checks before destructive operations, and improve monitoring to prevent recurrence.')}
          </Typography>
          <Box sx={{ mt: 1 }}>
            <Link href="/help#federation-domains" target="_blank" rel="noopener noreferrer" underline="always">
              {t('Read the federation domain guide')}
            </Link>
          </Box>
        </Box>
        <TextField
          fullWidth
          label={t('Fediverse ID')}
          value={alias}
          onChange={(e) => setAlias(e.target.value)}
          placeholder="example123"
          helperText={t('Allowed: alphanumeric only')}
        />
        {error && (
          <Box sx={{ mt: 1 }}>
            <Typography variant="body2" color="error">
              {error}
            </Typography>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        {!canDismiss && (
          <Button onClick={handleClose}>{t('Cancel')}</Button>
        )}
        <Button variant="contained" onClick={handleSubmit} disabled={submitting}>
          {submitting ? t('Submitting...') : t('Save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default FediverseAliasDialog;
