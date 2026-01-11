import React, { useEffect, useMemo, useState } from 'react';
import { Box, Typography, Button, Paper, Stack } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import MarkdownRenderer from './MarkdownRenderer';
import TVPlayer from './TVPlayer';

const getStartMs = (program) => program?.schedule_start ? new Date(program.schedule_start).getTime() : null;
const getEndMs = (program) => program?.schedule_end ? new Date(program.schedule_end).getTime() : null;

const TVHome = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [programs, setPrograms] = useState([]);
  const [programDetail, setProgramDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [serverBaseMs, setServerBaseMs] = useState(null);
  const [perfBaseMs, setPerfBaseMs] = useState(null);
  const [autoPlay, setAutoPlay] = useState(false);

  useEffect(() => {
    const fetchPrograms = async () => {
      try {
        const res = await axios.get('/api/tv/programs');
        setPrograms(res.data || []);
      } catch (err) {
        setPrograms([]);
      } finally {
        setLoading(false);
      }
    };
    fetchPrograms();
  }, []);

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

  const { liveProgram, nextProgram } = useMemo(() => {
    const sorted = [...programs].sort((a, b) => {
      const aStart = getStartMs(a) ?? -Infinity;
      const bStart = getStartMs(b) ?? -Infinity;
      return aStart - bStart;
    });

    const live = sorted.find((program) => {
      const start = getStartMs(program);
      const end = getEndMs(program);
      const afterStart = start === null || now >= start;
      const beforeEnd = end === null || now <= end;
      return afterStart && beforeEnd;
    }) || null;

    const next = sorted.find((program) => {
      const start = getStartMs(program);
      return start !== null && start > now;
    }) || null;

    return { liveProgram: live, nextProgram: next };
  }, [programs, now]);

  useEffect(() => {
    if (liveProgram) {
      setAutoPlay(true);
      return;
    }
    if (nextProgram) {
      return;
    }
    if (!loading) {
      navigate('/tv/schedule');
    }
  }, [liveProgram, nextProgram, loading, navigate]);

  const program = liveProgram || nextProgram;
  const programId = program?.id || null;
  const isWaiting = !liveProgram && !!nextProgram;
  const liveStart = getStartMs(liveProgram);
  const serverNowMs = now;
  const liveHasSchedule = liveProgram ? (getStartMs(liveProgram) !== null || getEndMs(liveProgram) !== null) : false;

  const primaryAsset = useMemo(() => programDetail?.assets?.[0] || null, [programDetail]);

  const resolveAssetUrl = (value) => {
    if (!value) return '';
    if (/^https?:\/\//i.test(value)) return value;
    if (value.startsWith('/api/')) return value;
    if (value.startsWith('/uploads/')) return `/api${value}`;
    return value;
  };

  const startLabel = program?.schedule_start ? new Date(program.schedule_start).toLocaleString() : '';

  useEffect(() => {
    if (!programId) {
      setProgramDetail(null);
      return;
    }
    const fetchDetail = async () => {
      try {
        const res = await axios.get(`/api/tv/programs/${programId}`);
        setProgramDetail(res.data);
      } catch (err) {
        setProgramDetail(null);
      }
    };
    fetchDetail();
  }, [programId]);

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto', px: { xs: 2, sm: 3 }, py: { xs: 3, md: 5 } }}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2, alignItems: { md: 'center' } }}>
        <Typography variant="h4" sx={{ fontWeight: 900 }}>
          {t('TV')}
        </Typography>
        <Button variant="outlined" component={Link} to="/tv/schedule">
          {t('View Schedule')}
        </Button>
      </Stack>

      {loading ? (
        <Typography color="text.secondary">{t('Loading...')}</Typography>
      ) : !program ? (
        <Typography color="text.secondary">{t('No TV programs')}</Typography>
      ) : isWaiting ? (
        <Paper sx={{ p: { xs: 2, md: 3 }, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
          <Typography variant="overline" sx={{ fontWeight: 700 }}>
            {t('Please wait for broadcast')}
          </Typography>
          <Typography variant="h5" sx={{ fontWeight: 800, mb: 1 }}>
            {programDetail?.title || program.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('Starts at')}: {startLabel}
          </Typography>
        </Paper>
      ) : (
        <Paper sx={{ p: { xs: 2, md: 3 }, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
          <Typography variant="overline" sx={{ fontWeight: 700 }}>
            {t('Now On Air')}
          </Typography>
          <Typography variant="h5" sx={{ fontWeight: 800, mb: 1 }}>
            {program.title}
          </Typography>
          {(programDetail?.category || program.category) && (
            <Typography variant="caption" color="text.secondary">
              {programDetail?.category || program.category}
            </Typography>
          )}

          <Box sx={{ mt: 2 }}>
            {primaryAsset ? (
              <TVPlayer
                src={resolveAssetUrl(primaryAsset.storage_path_or_url)}
                poster={programDetail?.thumbnail_path ? resolveAssetUrl(programDetail.thumbnail_path) : program.thumbnail_path ? resolveAssetUrl(program.thumbnail_path) : undefined}
                isLive={liveHasSchedule}
                liveStart={liveStart}
                autoPlay={autoPlay}
                serverNowMs={serverNowMs}
              />
            ) : (
              <Typography color="text.secondary">{t('No media available')}</Typography>
            )}
          </Box>

          {programDetail?.description && (
            <Box sx={{ mt: 2 }}>
              <MarkdownRenderer content={programDetail.description} />
            </Box>
          )}
        </Paper>
      )}
    </Box>
  );
};

export default TVHome;
