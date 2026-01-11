import React from 'react';
import { Box, Typography, Button, Stack, Chip } from '@mui/material';
import { useTranslation } from 'react-i18next';

const Maintenance = () => {
  const { t } = useTranslation();
  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: '#0b1120',
        color: '#e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
        px: 2
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(circle at 20% 20%, rgba(236, 72, 153, 0.25), transparent 45%), radial-gradient(circle at 80% 30%, rgba(56, 189, 248, 0.18), transparent 50%), radial-gradient(circle at 50% 80%, rgba(14, 165, 233, 0.2), transparent 55%)'
        }}
      />
      <Box
        sx={{
          position: 'relative',
          zIndex: 1,
          maxWidth: 720,
          width: '100%',
          display: 'grid',
          gap: 3,
          gridTemplateColumns: '1fr',
          alignItems: 'center'
        }}
      >
        <Box sx={{ p: { xs: 2, md: 3 } }}>
          <Chip label={t('Maintenance Mode')} color="warning" sx={{ mb: 2, fontWeight: 700 }} />
          <Typography variant="h3" sx={{ fontWeight: 800, mb: 2, letterSpacing: '-0.02em' }}>
            {t('Maintenance in progress')}
          </Typography>
          <Typography variant="body1" sx={{ opacity: 0.8, mb: 3, lineHeight: 1.7 }}>
            {t('We are tuning Space. Please check back soon.')}
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.7, mb: 2 }}>
            {t('Only admins can access while enabled.')}
          </Typography>
          <Stack direction="row" spacing={2}>
            <Button
              variant="contained"
              color="warning"
              onClick={() => window.location.reload()}
              sx={{ fontWeight: 700 }}
            >
              {t('Retry')}
            </Button>
          </Stack>
        </Box>
      </Box>
    </Box>
  );
};

export default Maintenance;
