import React, { useEffect, useMemo, useState } from 'react';
import { Box, Typography, Button, Paper, Stack, Chip } from '@mui/material';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import MarkdownRenderer from './MarkdownRenderer';
import TVPlayer from './TVPlayer';

const TVProgramDetail = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const [program, setProgram] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [serverBaseMs, setServerBaseMs] = useState(null);
  const [perfBaseMs, setPerfBaseMs] = useState(null);

  useEffect(() => {
    const fetchProgram = async () => {
      try {
        const res = await axios.get(`/api/tv/programs/${id}`);
        setProgram(res.data);
      } catch (err) {
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    };
    fetchProgram();
  }, [id]);

  useEffect(() => {
    const fetchServerTime = async () => {
      try {
        const res = await axios.get('/api/time');
        if (res.data?.now) {
          setServerBaseMs(res.data.now);
          setPerfBaseMs(performance.now());
        }
      } catch (err) { }
    };
    fetchServerTime();
    const refresh = setInterval(fetchServerTime, 60000);
    return () => clearInterval(refresh);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (serverBaseMs !== null && perfBaseMs !== null) {
        const elapsed = performance.now() - perfBaseMs;
        setNow(serverBaseMs + elapsed);
      } else {
        setNow(Date.now());
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [serverBaseMs, perfBaseMs]);

  const primaryAsset = useMemo(() => program?.assets?.[0] || null, [program]);
  const startMs = program?.schedule_start ? new Date(program.schedule_start).getTime() : null;
  const endMs = program?.schedule_end ? new Date(program.schedule_end).getTime() : null;
  const isLive = program
    ? (startMs !== null || endMs !== null) && (startMs === null || now >= startMs) && (endMs === null || now <= endMs)
    : false;
  const isWaiting = program?.not_started || (startMs !== null && now < startMs);
  const serverNowMs = now;

  const resolveAssetUrl = (value) => {
    if (!value) return '';
    if (/^https?:\/\//i.test(value)) return value;
    if (value.startsWith('/api/')) return value;
    if (value.startsWith('/uploads/')) return `/api${value}`;
    return value;
  };

  if (loading) {
    return (
      <Box sx={{ maxWidth: 960, mx: 'auto', px: { xs: 2, sm: 3 }, py: { xs: 3, md: 5 } }}>
        <Typography color="text.secondary">{t('Loading...')}</Typography>
      </Box>
    );
  }

  if (notFound || !program) {
    return (
      <Box sx={{ maxWidth: 960, mx: 'auto', px: { xs: 2, sm: 3 }, py: { xs: 3, md: 5 } }}>
        <Typography color="text.secondary">{t('Program not found')}</Typography>
        <Button component={Link} to="/tv" sx={{ mt: 2 }}>
          {t('Back to TV')}
        </Button>
      </Box>
    );
  }

  const isReplay = endMs !== null && now > endMs;

  return (
    <Box sx={{ maxWidth: 960, mx: 'auto', px: { xs: 2, sm: 3 }, py: { xs: 3, md: 5 } }}>
      <Button component={Link} to="/tv/schedule" sx={{ mb: 2 }}>
        {t('Back to TV')}
      </Button>

      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
        <Typography variant="h4" sx={{ fontWeight: 900 }}>
          {program.title}
        </Typography>
        {isReplay && <Chip label={t('Replay')} size="small" color="secondary" />}
      </Stack>
      {program.category && (
        <Typography variant="caption" color="text.secondary">
          {program.category}
        </Typography>
      )}

      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        {program.schedule_start ? new Date(program.schedule_start).toLocaleString() : t('Anytime')}
        {program.schedule_end ? ` - ${new Date(program.schedule_end).toLocaleString()}` : ''}
      </Typography>

      <Paper sx={{ mt: 3, p: { xs: 2, md: 3 }, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
        {isWaiting ? (
          <>
            <Typography variant="overline" sx={{ fontWeight: 700 }}>
              {t('Please wait for broadcast')}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('Starts at')}: {program?.schedule_start ? new Date(program.schedule_start).toLocaleString() : '-'}
            </Typography>
          </>
        ) : primaryAsset ? (
          <TVPlayer
            src={resolveAssetUrl(primaryAsset.storage_path_or_url)}
            poster={program.thumbnail_path ? resolveAssetUrl(program.thumbnail_path) : undefined}
            isLive={isLive}
            liveStart={startMs}
            autoPlay={isLive}
            serverNowMs={serverNowMs}
          />
        ) : (
          <Typography color="text.secondary">{t('No media available')}</Typography>
        )}
      </Paper>

      {program.description && (
        <Stack sx={{ mt: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>
            {t('About this program')}
          </Typography>
          <MarkdownRenderer content={program.description} />
        </Stack>
      )}
    </Box>
  );
};

export default TVProgramDetail;
