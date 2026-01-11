import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, Typography, Paper, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { io } from 'socket.io-client';

const ICE_CONFIG = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};

const LiveSeismic = ({ currentUser }) => {
  const { t } = useTranslation();
  const [isLive, setIsLive] = useState(false);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [viewerMuted, setViewerMuted] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const connectingRef = useRef(false);
  const hasJoinedRef = useRef(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [remoteStream, setRemoteStream] = useState(null);
  const [localStream, setLocalStream] = useState(null);

  const socketRef = useRef(null);
  const peerMapRef = useRef(new Map());
  const viewerPcRef = useRef(null);
  const videoRef = useRef(null);
  const previewRef = useRef(null);
  const localStreamRef = useRef(null);

  const token = localStorage.getItem('token');
  const isAdmin = Boolean(currentUser?.roles?.some(role => role.name === 'admin'));
  const shouldBroadcast = isAdmin && !isLive;
  const isAdminRef = useRef(isAdmin);

  useEffect(() => {
    isAdminRef.current = isAdmin;
  }, [isAdmin]);

  useEffect(() => {
    const socket = io({ auth: { token }, autoConnect: false });
    socketRef.current = socket;

    const requestLiveStatus = () => {
      fetch('/api/live/status')
        .then((res) => res.json())
        .then((data) => {
          const live = Boolean(data?.live);
          setIsLive(live);
          if (live && socketRef.current && !isAdminRef.current) {
            if (!hasJoinedRef.current) {
              hasJoinedRef.current = true;
              if (!connectingRef.current) {
                connectingRef.current = true;
                setConnecting(true);
              }
              socketRef.current.emit('live-join');
            }
          }
        })
        .catch(() => {});
    };

    socket.on('live-status', ({ live }) => {
      const nextLive = Boolean(live);
      setIsLive(nextLive);
      if (!nextLive) {
        setRemoteStream(null);
        connectingRef.current = false;
        setConnecting(false);
        hasJoinedRef.current = false;
        if (!isAdminRef.current) {
          viewerPcRef.current?.close();
          viewerPcRef.current = null;
        }
        return;
      }
      if (!isAdminRef.current) {
        if (!hasJoinedRef.current) {
          hasJoinedRef.current = true;
          if (!connectingRef.current) {
            connectingRef.current = true;
            setConnecting(true);
          }
          socket.emit('live-join');
        }
      }
    });

    socket.on('live-error', ({ message }) => {
      setError(message || t('Live error'));
    });

    socket.on('live-viewer-joined', async ({ viewerId }) => {
      if (!isAdminRef.current || !viewerId) return;
      const existing = peerMapRef.current.get(viewerId);
      if (existing) {
        existing.close();
        peerMapRef.current.delete(viewerId);
      }
      const stream = localStreamRef.current;
      if (!stream) return;
      const pc = new RTCPeerConnection(ICE_CONFIG);
      peerMapRef.current.set(viewerId, pc);

      stream.getTracks().forEach(track => pc.addTrack(track, stream));
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('live-ice', { targetId: viewerId, candidate: event.candidate });
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('live-offer', { viewerId, sdp: offer });
    });

    socket.on('live-answer', async ({ viewerId, sdp }) => {
      if (!isAdminRef.current || !viewerId || !sdp) return;
      const pc = peerMapRef.current.get(viewerId);
      if (!pc) return;
      if (pc.signalingState !== 'have-local-offer') return;
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    });

    socket.on('live-offer', async ({ sdp, broadcasterId }) => {
      if (isAdminRef.current || !sdp || !broadcasterId) return;
      if (viewerPcRef.current) {
        viewerPcRef.current.close();
      }
      const pc = new RTCPeerConnection(ICE_CONFIG);
      viewerPcRef.current = pc;

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (stream) setRemoteStream(stream);
      };
      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
          setError(t('Connection lost. Please reload the page.'));
        }
      };
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('live-ice', { targetId: broadcasterId, candidate: event.candidate });
        }
      };

      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('live-answer', { sdp: answer });
    });

    socket.on('live-ice', async ({ from, candidate }) => {
      if (!candidate || !from) return;
      if (isAdminRef.current) {
        const pc = peerMapRef.current.get(from);
        if (pc) {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        }
      } else if (viewerPcRef.current) {
        await viewerPcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
      }
    });

    socket.on('connect', () => {
      requestLiveStatus();
    });

    socket.connect();

    return () => {
      socket.disconnect();
    };
  }, [token, t]);

  useEffect(() => {
    if (videoRef.current && remoteStream) {
      videoRef.current.srcObject = remoteStream;
      videoRef.current.muted = viewerMuted;
      const playPromise = videoRef.current.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
      connectingRef.current = false;
      setConnecting(false);
    }
  }, [remoteStream, viewerMuted]);

  useEffect(() => {
    if (previewRef.current && localStream) {
      previewRef.current.srcObject = localStream;
    }
  }, [localStream]);

  const handleStart = async () => {
    setError('');
    setNotice('');
    try {
      if (isLive) {
        setNotice(t('Another live broadcast is already running. You are in viewer mode.'));
        return;
      }
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      } catch (err) {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        setNotice(t('Audio capture failed. Starting without audio.'));
      }
      setLocalStream(stream);
      localStreamRef.current = stream;
      setIsBroadcasting(true);
      socketRef.current?.emit('live-start', { token });

      const stopHandler = () => {
        handleStop();
      };
      stream.getTracks().forEach(track => {
        track.addEventListener('ended', stopHandler);
      });
    } catch (err) {
      console.error('[LiveSeismic] Screen share failed:', err);
      setError(t('Failed to start screen sharing.'));
    }
  };

  const handleStop = () => {
    setIsBroadcasting(false);
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
    }
    setLocalStream(null);
    localStreamRef.current = null;
    peerMapRef.current.forEach(pc => pc.close());
    peerMapRef.current.clear();
    socketRef.current?.emit('live-stop');
  };

  const handleFullscreen = async () => {
    const target = videoRef.current || previewRef.current;
    if (!target) return;
    try {
      if (!document.fullscreenElement) {
        await target.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (e) {}
  };

  useEffect(() => {
    const onChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  return (
    <Box sx={{ maxWidth: 900, mx: 'auto', p: { xs: 2, md: 4 } }}>
      <Typography variant="h4" sx={{ fontWeight: 800, mb: 2 }}>
        {t('Real-time Seismic Broadcast')}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {t('This live stream is provided by the admin team during emergencies.')}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
        {t('Note: This live stream uses peer-to-peer (P2P) connections. Your IP address may be shared with other participants.')}
      </Typography>

      {error && (
        <Typography variant="body2" color="error" sx={{ mb: 2 }}>
          {error}
        </Typography>
      )}
      {notice && (
        <Typography variant="body2" color="warning.main" sx={{ mb: 2 }}>
          {notice}
        </Typography>
      )}

      <Paper sx={{ p: 2, borderRadius: 3, mb: 3 }}>
        {isAdmin && shouldBroadcast && (
          <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
            {!isBroadcasting ? (
              <Button variant="contained" onClick={handleStart}>
                {t('Start Screen Share')}
              </Button>
            ) : (
              <Button variant="outlined" color="error" onClick={handleStop}>
                {t('Stop Broadcast')}
              </Button>
            )}
            <Button variant="outlined" onClick={handleFullscreen}>
              {isFullscreen ? t('Exit Fullscreen') : t('Fullscreen')}
            </Button>
            <Typography variant="body2" sx={{ alignSelf: 'center', opacity: 0.7 }}>
              {isBroadcasting ? t('Broadcasting') : t('Offline')}
            </Typography>
          </Stack>
        )}

        {isAdmin && isLive && !isBroadcasting && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t('Another live broadcast is already running. You are in viewer mode.')}
          </Typography>
        )}

        {isAdmin && shouldBroadcast && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="caption" color="text.secondary">
              {t('Preview')}
            </Typography>
            <Box sx={{ mt: 1 }}>
              <video ref={previewRef} autoPlay muted playsInline style={{ width: '100%', borderRadius: 12 }} />
            </Box>
          </Box>
        )}

        {!isAdmin && (
          <Box>
            {!isLive && (
              <Typography variant="body1" sx={{ opacity: 0.7 }}>
                {t('No live broadcast is currently running.')}
              </Typography>
            )}
            {isLive && (
              <Box>
                <video ref={videoRef} autoPlay playsInline muted={viewerMuted} style={{ width: '100%', borderRadius: 12 }} />
                <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setViewerMuted((prev) => !prev)}
                  >
                    {viewerMuted ? t('Enable Audio') : t('Mute')}
                  </Button>
                  <Button size="small" variant="outlined" onClick={handleFullscreen}>
                    {isFullscreen ? t('Exit Fullscreen') : t('Fullscreen')}
                  </Button>
                  {connecting && (
                    <Typography variant="caption" sx={{ alignSelf: 'center', opacity: 0.7 }}>
                      {t('Connecting to live stream...')}
                    </Typography>
                  )}
                </Stack>
              </Box>
            )}
          </Box>
        )}
      </Paper>
    </Box>
  );
};

export default LiveSeismic;
