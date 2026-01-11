import React, { useMemo, useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  MenuItem,
  TextField,
  Typography,
  Box
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import axios from 'axios';

const ReportDialog = ({ open, onClose, post }) => {
  const { t } = useTranslation();
  const [category, setCategory] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const hasToken = Boolean(localStorage.getItem('token'));

  const categories = useMemo(() => ([
    { id: 'spam', label: t('Report: Spam') },
    { id: 'harassment', label: t('Report: Harassment') },
    { id: 'copyright', label: t('Report: Copyright') },
    { id: 'sensitive', label: t('Report: Sensitive Content') },
    { id: 'misinformation', label: t('Report: Misinformation') },
    { id: 'other', label: t('Report: Other') }
  ]), [t]);

  const allowedCategories = hasToken
    ? categories
    : categories.filter((item) => item.id === 'copyright');

  useEffect(() => {
    if (!open) {
      setCategory('');
      setDetails('');
      setError('');
      setSubmitting(false);
    }
  }, [open]);

  const handleSubmit = async () => {
    if (!post?.id) {
      setError(t('Failed to submit report'));
      return;
    }
    if (!category) {
      setError(t('Please select a report category.'));
      return;
    }
    if (!details.trim() || details.trim().length < 10) {
      setError(t('Please provide detailed information.'));
      return;
    }
    if (!hasToken && category !== 'copyright') {
      setError(t('Login required for this report category'));
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await axios.post('/api/content-reports', {
        post_id: post.id,
        category,
        details: details.trim()
      });
      setSubmitting(false);
      onClose(true);
    } catch (err) {
      setSubmitting(false);
      setError(t(err.response?.data?.message || 'Failed to submit report'));
    }
  };

  return (
    <Dialog open={open} onClose={() => onClose(false)} maxWidth="sm" fullWidth>
      <DialogTitle>{t('Report Post')}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {t('Please choose a category and explain the issue in detail.')}
        </Typography>
        {!hasToken && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="warning.main">
              {t('Only copyright reports are available without login.')}
            </Typography>
          </Box>
        )}
        <TextField
          select
          fullWidth
          label={t('Report Category')}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          sx={{ mb: 2 }}
        >
          {allowedCategories.map((item) => (
            <MenuItem key={item.id} value={item.id}>
              {item.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          fullWidth
          label={t('Details')}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          multiline
          minRows={4}
          helperText={t('Please provide detailed information.')}
        />
        {error && (
          <Typography variant="body2" color="error" sx={{ mt: 1 }}>
            {error}
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => onClose(false)}>{t('Cancel')}</Button>
        <Button variant="contained" onClick={handleSubmit} disabled={submitting}>
          {submitting ? t('Submitting...') : t('Submit Report')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ReportDialog;
