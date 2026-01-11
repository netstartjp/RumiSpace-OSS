import React, { useEffect, useState } from 'react';
import { Box, Typography, Card, CardActionArea, CardContent, Stack, Button, Chip } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import axios from 'axios';

const TVSchedule = () => {
  const { t } = useTranslation();
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPrograms = async () => {
      try {
        const res = await axios.get('/api/tv/programs');
        setPrograms(res.data || []);
      } catch (err) {
        console.error('Failed to load TV programs:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPrograms();
  }, []);

  return (
    <Box sx={{ maxWidth: 960, mx: 'auto', px: { xs: 2, sm: 3 }, py: { xs: 3, md: 5 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2, alignItems: { sm: 'center' } }}>
        <Typography variant="h4" sx={{ fontWeight: 900 }}>
          {t('TV Schedule')}
        </Typography>
        <Button variant="outlined" component={Link} to="/tv">
          {t('Back to TV')}
        </Button>
      </Stack>

      {loading ? (
        <Typography color="text.secondary">{t('Loading...')}</Typography>
      ) : programs.length === 0 ? (
        <Typography color="text.secondary">{t('No TV programs')}</Typography>
      ) : (
        <Stack spacing={2}>
          {programs.map((program) => {
            const endMs = program.schedule_end ? new Date(program.schedule_end).getTime() : null;
            const isReplay = endMs && Date.now() > endMs;
            return (
            <Card key={program.id} sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
              <CardActionArea component={Link} to={`/tv/${program.id}`}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ p: 2 }}>
                  <Box
                    sx={{
                      width: { xs: '100%', sm: 200 },
                      height: { xs: 160, sm: 120 },
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: 'background.default',
                      backgroundImage: program.thumbnail_path ? `url(${program.thumbnail_path.startsWith('http') ? program.thumbnail_path : `/api${program.thumbnail_path}`})` : 'none',
                      backgroundSize: 'cover',
                      backgroundPosition: 'center'
                    }}
                  />
                  <CardContent sx={{ p: 0, flex: 1 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography variant="h6" sx={{ fontWeight: 800 }}>
                        {program.title}
                      </Typography>
                      {isReplay && <Chip label={t('Replay')} size="small" color="secondary" />}
                    </Stack>
                    {program.category && (
                      <Typography variant="caption" color="text.secondary">
                        {program.category}
                      </Typography>
                    )}
                    <Typography variant="body2" sx={{ mt: 1 }} color="text.secondary">
                      {program.schedule_start ? new Date(program.schedule_start).toLocaleString() : t('Anytime')}
                      {program.schedule_end ? ` - ${new Date(program.schedule_end).toLocaleString()}` : ''}
                    </Typography>
                  </CardContent>
                </Stack>
              </CardActionArea>
            </Card>
          )})}
        </Stack>
      )}
    </Box>
  );
};

export default TVSchedule;
