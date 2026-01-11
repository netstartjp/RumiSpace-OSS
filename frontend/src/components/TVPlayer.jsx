import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Box,
  IconButton,
  Slider,
  Stack,
  Typography,
  FormControl,
  InputLabel,
  MenuItem,
  Select
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import FullscreenIcon from '@mui/icons-material/Fullscreen';

const formatTime = (value) => {
  if (!Number.isFinite(value)) return '0:00';
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

const TVPlayer = ({
  src,
  poster,
  isLive = false,
  liveStart = null,
  autoPlay = false,
  serverNowMs = null
}) => {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);
  const [qualities, setQualities] = useState([]);
  const [selectedQuality, setSelectedQuality] = useState('auto');

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return undefined;

    let hls = null;
    const isHls = src.includes('.m3u8');

    if (isHls) {
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = src;
        setQualities([]);
        setSelectedQuality('auto');
      } else if (Hls.isSupported()) {
        hls = new Hls();
        hlsRef.current = hls;
        hls.loadSource(src);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          const levels = hls.levels || [];
          const mapped = levels.map((level, index) => ({
            id: index,
            label: level.height ? `${level.height}p` : `#${index + 1}`
          }));
          setQualities(mapped);
          setSelectedQuality('auto');
        });
      }
    } else {
      video.src = src;
      setQualities([]);
      setSelectedQuality('auto');
    }

    if (autoPlay) {
      video.play().catch(() => {});
    }

    return () => {
      if (hls) hls.destroy();
      if (hlsRef.current === hls) {
        hlsRef.current = null;
      }
    };
  }, [src, autoPlay]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    const handleLoaded = () => setDuration(video.duration || 0);
    const handleTime = () => setCurrentTime(video.currentTime || 0);
    const handlePlay = () => {
      setIsPlaying(true);
      if (isLive && liveStart && serverNowMs) {
        const target = Math.max(0, (serverNowMs - liveStart) / 1000);
        if (Number.isFinite(video.duration) && video.duration > 0) {
          const clamped = Math.min(target, video.duration);
          if (video.currentTime < clamped - 0.5) {
            video.currentTime = clamped;
          }
        } else if (video.currentTime < target - 0.5) {
          video.currentTime = target;
        }
      }
    };
    const handlePause = () => setIsPlaying(false);

    video.addEventListener('loadedmetadata', handleLoaded);
    video.addEventListener('timeupdate', handleTime);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);

    return () => {
      video.removeEventListener('loadedmetadata', handleLoaded);
      video.removeEventListener('timeupdate', handleTime);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
    };
  }, []);

  useEffect(() => {
    if (!isLive || !liveStart || !serverNowMs) return undefined;
    const video = videoRef.current;
    if (!video) return undefined;

    const syncLive = () => {
      const target = Math.max(0, (serverNowMs - liveStart) / 1000);
      if (Number.isFinite(video.duration) && video.duration > 0) {
        const clamped = Math.min(target, video.duration);
        if (video.currentTime < clamped - 1) {
          video.currentTime = clamped;
        }
      } else if (video.currentTime < target - 1) {
        video.currentTime = target;
      }
    };

    syncLive();
    const timer = setInterval(syncLive, 1000);
    return () => clearInterval(timer);
  }, [isLive, liveStart, serverNowMs]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) video.play();
    else video.pause();
  };

  const handleSeek = (_, value) => {
    if (isLive) return;
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Number(value);
    setCurrentTime(Number(value));
  };

  const handleVolume = (_, value) => {
    const video = videoRef.current;
    const next = Number(value);
    setVolume(next);
    if (video) {
      video.volume = next;
      if (next > 0 && isMuted) {
        video.muted = false;
        setIsMuted(false);
      }
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const next = !isMuted;
    video.muted = next;
    setIsMuted(next);
  };

  const requestFullscreen = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.requestFullscreen) video.requestFullscreen();
  };

  const handleQualityChange = (event) => {
    const value = event.target.value;
    setSelectedQuality(value);
    const hls = hlsRef.current;
    if (!hls) return;
    if (value === 'auto') {
      hls.currentLevel = -1;
    } else {
      hls.currentLevel = Number(value);
    }
  };

  return (
    <Box sx={{ width: '100%' }}>
      <Box
        component="video"
        ref={videoRef}
        src={src}
        poster={poster}
        controls={false}
        sx={{ width: '100%', borderRadius: 2, bgcolor: 'black' }}
      />
      <Stack spacing={1} sx={{ mt: 1 }}>
        <Slider
          value={currentTime}
          min={0}
          max={duration || 0}
          step={1}
          onChange={handleSeek}
          disabled={isLive}
          sx={{ px: 1 }}
        />
        <Stack direction="row" spacing={1} alignItems="center" sx={{ px: 1 }}>
          <IconButton onClick={togglePlay} size="small" aria-label="play">
            {isPlaying ? <PauseIcon /> : <PlayArrowIcon />}
          </IconButton>
          <Typography variant="caption" sx={{ minWidth: 64 }}>
            {formatTime(currentTime)} / {formatTime(duration)}
          </Typography>
          <IconButton onClick={toggleMute} size="small" aria-label="mute">
            {isMuted || volume === 0 ? <VolumeOffIcon /> : <VolumeUpIcon />}
          </IconButton>
          <Slider
            value={isMuted ? 0 : volume}
            min={0}
            max={1}
            step={0.05}
            onChange={handleVolume}
            sx={{ width: 120 }}
          />
          {qualities.length > 0 && (
            <FormControl size="small" sx={{ minWidth: 110 }}>
              <InputLabel>Quality</InputLabel>
              <Select
                value={selectedQuality}
                label="Quality"
                onChange={handleQualityChange}
              >
                <MenuItem value="auto">Auto</MenuItem>
                {qualities.map((quality) => (
                  <MenuItem key={quality.id} value={quality.id}>
                    {quality.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
          <Box sx={{ flexGrow: 1 }} />
          <IconButton onClick={requestFullscreen} size="small" aria-label="fullscreen">
            <FullscreenIcon />
          </IconButton>
        </Stack>
      </Stack>
    </Box>
  );
};

export default TVPlayer;
