import React, { createContext, useState, useContext, useRef, useEffect } from 'react';

const PlayerContext = createContext();

export const usePlayer = () => useContext(PlayerContext);

export const PlayerProvider = ({ children }) => {
    const [currentTrack, setCurrentTrack] = useState(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isPlayerVisible, setIsPlayerVisible] = useState(false);
    const [isLooping, setIsLooping] = useState(false);
    const audioRef = useRef(new Audio());

    useEffect(() => {
        const audio = audioRef.current;

        const handleEnded = () => {
            if (isLooping) {
                audio.currentTime = 0;
                audio.play().catch(e => console.error("Replay error:", e));
            } else {
                setIsPlaying(false);
            }
        };
        const handlePause = () => setIsPlaying(false);
        const handlePlay = () => setIsPlaying(true);

        audio.addEventListener('ended', handleEnded);
        audio.addEventListener('pause', handlePause);
        audio.addEventListener('play', handlePlay);

        return () => {
            audio.removeEventListener('ended', handleEnded);
            audio.removeEventListener('pause', handlePause);
            audio.removeEventListener('play', handlePlay);
        };
    }, [isLooping]);

    const playTrack = (track) => {
        // If same track, toggle play/pause
        if (currentTrack?.id === track.id) {
            togglePlay();
            return;
        }

        // New track
        const audio = audioRef.current;
        audio.src = `/api${track.file_path}`;
        audio.load();
        
        const playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise.catch(error => {
                console.error("Playback failed:", error);
                setIsPlaying(false);
            });
        }
        
        setCurrentTrack(track);
        setIsPlayerVisible(true);
        setIsPlaying(true);
    };

    const togglePlay = () => {
        const audio = audioRef.current;
        if (audio.paused) {
            audio.play().catch(e => console.error("Play error:", e));
        } else {
            audio.pause();
        }
    };

    const toggleLoop = () => {
        setIsLooping(!isLooping);
    };

    const closePlayer = () => {
        const audio = audioRef.current;
        audio.pause();
        setIsPlaying(false);
        setIsPlayerVisible(false);
        setCurrentTrack(null);
    };

    return (
        <PlayerContext.Provider value={{
            currentTrack,
            isPlaying,
            isPlayerVisible,
            isLooping,
            playTrack,
            togglePlay,
            toggleLoop,
            closePlayer,
            audioRef 
        }}>
            {children}
        </PlayerContext.Provider>
    );
};
