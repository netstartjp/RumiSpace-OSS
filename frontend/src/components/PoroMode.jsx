import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    Box,
    Typography,
    Paper,
    Stack,
    Button,
    CircularProgress,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Chip
} from '@mui/material';
import { keyframes } from '@emotion/react';
import { useTranslation } from 'react-i18next';

const float = keyframes`
  0% { transform: translateY(0px); }
  50% { transform: translateY(-8px); }
  100% { transform: translateY(0px); }
`;

const PoroMode = () => {
    const { t } = useTranslation();
    const storageKey = 'poro_mode_settings';
    const timerRef = useRef(null);
    const audioCtxRef = useRef(null);

    const [mode, setMode] = useState('focus');
    const [isRunning, setIsRunning] = useState(false);
    const [sessions, setSessions] = useState(0);
    const [settings, setSettings] = useState(() => {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) { }
        }
        return { focus: 25, break: 5, long: 15 };
    });
    const [secondsLeft, setSecondsLeft] = useState(settings.focus * 60);
    const [message, setMessage] = useState('');

    useEffect(() => {
        localStorage.setItem(storageKey, JSON.stringify(settings));
    }, [settings]);

    useEffect(() => {
        if (!isRunning) return;
        timerRef.current = setInterval(() => {
            setSecondsLeft((prev) => {
                if (prev <= 1) return 0;
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timerRef.current);
    }, [isRunning]);

    useEffect(() => {
        if (!isRunning || secondsLeft > 0) return;
        setIsRunning(false);
        const playChime = () => {
            try {
                if (!audioCtxRef.current) {
                    audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
                }
                const ctx = audioCtxRef.current;
                if (ctx.state === 'suspended') ctx.resume();
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(880, ctx.currentTime);
                gain.gain.setValueAtTime(0.0001, ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start();
                osc.stop(ctx.currentTime + 0.4);
            } catch (e) { }
        };
        playChime();
        if (mode === 'focus') {
            const nextSessions = sessions + 1;
            setSessions(nextSessions);
            const nextMode = nextSessions % 4 === 0 ? 'long' : 'break';
            setMode(nextMode);
            setSecondsLeft(settings[nextMode] * 60);
            setMessage(t('Break time!'));
        } else {
            setMode('focus');
            setSecondsLeft(settings.focus * 60);
            setMessage(t('Focus time!'));
        }
    }, [secondsLeft, isRunning, mode, sessions, settings, t]);

    useEffect(() => {
        if (message) {
            const timeout = setTimeout(() => setMessage(''), 2500);
            return () => clearTimeout(timeout);
        }
    }, [message]);

    useEffect(() => {
        if (mode === 'focus') setSecondsLeft(settings.focus * 60);
        if (mode === 'break') setSecondsLeft(settings.break * 60);
        if (mode === 'long') setSecondsLeft(settings.long * 60);
        setIsRunning(false);
    }, [mode, settings]);

    const totalSeconds = useMemo(() => {
        return mode === 'focus'
            ? settings.focus * 60
            : mode === 'break'
            ? settings.break * 60
            : settings.long * 60;
    }, [mode, settings]);

    const progress = totalSeconds > 0 ? ((totalSeconds - secondsLeft) / totalSeconds) * 100 : 0;

    const formatTime = (value) => {
        const minutes = Math.floor(value / 60);
        const seconds = value % 60;
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    };

    const handleReset = () => {
        setIsRunning(false);
        setSecondsLeft(totalSeconds);
    };

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: '#fdf4ff', py: { xs: 4, md: 6 } }}>
            <Box sx={{ position: 'relative', maxWidth: 860, mx: 'auto', px: { xs: 2, sm: 3 } }}>
                <Box
                    sx={{
                        position: 'absolute',
                        top: -20,
                        left: -10,
                        width: 120,
                        height: 120,
                        bgcolor: 'rgba(244, 114, 182, 0.25)',
                        borderRadius: '50%',
                        filter: 'blur(8px)',
                        animation: `${float} 6s ease-in-out infinite`
                    }}
                />
                <Box
                    sx={{
                        position: 'absolute',
                        bottom: -30,
                        right: -20,
                        width: 160,
                        height: 160,
                        bgcolor: 'rgba(129, 140, 248, 0.2)',
                        borderRadius: '40% 60% 70% 30%',
                        filter: 'blur(6px)',
                        animation: `${float} 7.5s ease-in-out infinite`
                    }}
                />

                <Paper sx={{ p: { xs: 3, md: 4 }, borderRadius: 4, border: '1px solid', borderColor: 'divider' }}>
                    <Stack spacing={3}>
                        <Box>
                            <Typography variant="overline" sx={{ letterSpacing: 3, fontWeight: 700, color: '#c026d3' }}>
                                Poro Mode
                            </Typography>
                            <Typography variant="h4" sx={{ fontWeight: 900, fontFamily: '"M PLUS Rounded 1c", "Noto Sans JP", sans-serif' }}>
                                {t('Poro Mode')}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                {t('A cute, local-only pomodoro timer to keep you on track.')}
                            </Typography>
                        </Box>

                        <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} alignItems="center">
                            <Box sx={{ position: 'relative', width: 200, height: 200 }}>
                                <CircularProgress
                                    variant="determinate"
                                    value={progress}
                                    size={200}
                                    thickness={5}
                                    sx={{
                                        color: mode === 'focus' ? '#a855f7' : mode === 'break' ? '#f472b6' : '#38bdf8',
                                        bgcolor: 'rgba(148, 163, 184, 0.15)',
                                        borderRadius: '50%'
                                    }}
                                />
                                <Box
                                    sx={{
                                        position: 'absolute',
                                        inset: 0,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}
                                >
                                    <Typography variant="h3" sx={{ fontWeight: 800 }}>
                                        {formatTime(secondsLeft)}
                                    </Typography>
                                    <Chip
                                        label={mode === 'focus' ? t('Focus') : mode === 'break' ? t('Break') : t('Long Break')}
                                        sx={{ mt: 1, fontWeight: 700 }}
                                        color={mode === 'focus' ? 'secondary' : 'primary'}
                                    />
                                </Box>
                            </Box>

                            <Stack spacing={2} sx={{ flex: 1, width: '100%' }}>
                                <ToggleButtonGroup
                                    value={mode}
                                    exclusive
                                    onChange={(e, value) => value && setMode(value)}
                                    sx={{ flexWrap: 'wrap' }}
                                >
                                    <ToggleButton value="focus">{t('Focus')}</ToggleButton>
                                    <ToggleButton value="break">{t('Break')}</ToggleButton>
                                    <ToggleButton value="long">{t('Long Break')}</ToggleButton>
                                </ToggleButtonGroup>

                                <Stack direction="row" spacing={1.5}>
                                    <Button
                                        variant="contained"
                                        onClick={() => setIsRunning((prev) => !prev)}
                                        sx={{ borderRadius: 999, px: 4 }}
                                    >
                                        {isRunning ? t('Pause') : t('Start')}
                                    </Button>
                                    <Button variant="outlined" onClick={handleReset} sx={{ borderRadius: 999 }}>
                                        {t('Reset')}
                                    </Button>
                                </Stack>

                                <Stack direction="row" spacing={1}>
                                    <Chip label={`${t('Sessions')}: ${sessions}`} color="secondary" />
                                    {message && <Chip label={message} color="primary" />}
                                </Stack>

                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                                    <TextField
                                        label={t('Focus (min)')}
                                        type="number"
                                        value={settings.focus}
                                        onChange={(e) => setSettings({ ...settings, focus: Math.max(1, Number(e.target.value)) })}
                                        inputProps={{ min: 1, max: 120 }}
                                        fullWidth
                                    />
                                    <TextField
                                        label={t('Break (min)')}
                                        type="number"
                                        value={settings.break}
                                        onChange={(e) => setSettings({ ...settings, break: Math.max(1, Number(e.target.value)) })}
                                        inputProps={{ min: 1, max: 60 }}
                                        fullWidth
                                    />
                                    <TextField
                                        label={t('Long Break (min)')}
                                        type="number"
                                        value={settings.long}
                                        onChange={(e) => setSettings({ ...settings, long: Math.max(1, Number(e.target.value)) })}
                                        inputProps={{ min: 1, max: 90 }}
                                        fullWidth
                                    />
                                </Stack>
                            </Stack>
                        </Stack>
                    </Stack>
                </Paper>
            </Box>
        </Box>
    );
};

export default PoroMode;
