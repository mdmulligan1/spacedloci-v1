import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Play, Pause, RotateCcw, RotateCw, Bookmark, Volume2, ChevronDown } from 'lucide-react';
import { useNotesStore } from '../../store/notesStore';

const AudioStatusBar: React.FC = () => {
    const {
        audioStatus, setAudioStatus,
        audioLevel, setAudioLevel,
        audioCurrentTime, setAudioCurrentTime,
        audioTotalTime, setAudioTotalTime,
        activeAudioId, setActiveAudioId,
        activeAudioPageId, 
        addTextBox, updateTextBox, activePageId,
        pages, addAudioBookmark, audioBookmarks,
        isAudioStatusBarOpen, setIsAudioStatusBarOpen
    } = useNotesStore();

    const [isRecording, setIsRecording] = useState(false);
    const mediaRecorder = useRef<MediaRecorder | null>(null);
    const audioChunks = useRef<Blob[]>([]);
    const audioContext = useRef<AudioContext | null>(null);
    const analyser = useRef<AnalyserNode | null>(null);
    const animationFrame = useRef<number | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const progressBarRef = useRef<HTMLDivElement>(null);
    const [isDraggingThumb, setIsDraggingThumb] = useState(false);
    const recordingStartTime = useRef<number | null>(null);
    const loadedAudioIdRef = useRef<string | null>(null);

    // Recording logic
    const startRecording = async () => {
        try {
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                alert('Microphone is not accessible. Please ensure you are running on localhost or a secure connection.');
                return;
            }
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            // Prioritize formats compatible with Mac/Safari
            const supportedTypes = [
                'audio/mp4',
                'audio/aac',
                'audio/webm;codecs=opus',
                'audio/webm',
                'audio/ogg;codecs=opus'
            ];
            let options = {};
            for (const type of supportedTypes) {
                if (MediaRecorder.isTypeSupported(type)) {
                    options = { mimeType: type };
                    console.log('Selected recording mimeType:', type);
                    break;
                }
            }

            mediaRecorder.current = new MediaRecorder(stream, options);
            audioChunks.current = [];

            mediaRecorder.current.ondataavailable = (event) => {
                audioChunks.current.push(event.data);
            };

            mediaRecorder.current.onstop = () => {
                const mimeType = mediaRecorder.current?.mimeType || 'audio/webm';
                console.log('Final recording mimeType on stop:', mimeType);
                const audioBlob = new Blob(audioChunks.current, { type: mimeType });
                const reader = new FileReader();
                reader.onloadend = () => {
                    const base64Audio = reader.result as string;
                    if (activePageId) {
                        const page = pages[activePageId];
                        const existingAudioBox = page?.textBoxes?.find(b => b.type === 'audio');

                        if (existingAudioBox) {
                            // Append logic
                            const updatedSegments = [...(existingAudioBox.audioSegments || []), base64Audio];
                            // For simplicity, we'll keep audioData as the first or a combined version.
                            // Here we use the new segment as the active audioData for playback if we don't have a better merging strategy yet.
                            // or better: updateTextBox to include the original data + new data if possible, or just segments.
                            updateTextBox(activePageId, existingAudioBox.id, { 
                                audioData: base64Audio, // Update to latest for quick preview
                                audioSegments: updatedSegments 
                            });
                            setActiveAudioId(existingAudioBox.id);
                            // Set activeAudioPageId to current page since that's where the box is
                            useNotesStore.setState({ activeAudioPageId: activePageId });
                        } else {
                            const now = Date.now();
                            const audioCount = (page?.textBoxes || []).filter(b => b.type === 'audio').length;
                            const audioName = `Audio ${audioCount + 1}`;
                            
                            const activeBox = (page?.textBoxes || []).find(b => b.id === useNotesStore.getState().activeFloatingBoxId);
                            const posX = 48;
                            const posY = 130;

                            const newId = addTextBox(activePageId, posX, posY, '', 'audio', undefined, undefined, base64Audio, audioName, 0);
                            setActiveAudioId(newId);
                            useNotesStore.setState({ activeAudioPageId: activePageId });
                        }
                        setIsAudioStatusBarOpen(true); 
                    }
                };
                reader.readAsDataURL(audioBlob);
                setAudioStatus('idle');
                setIsRecording(false);
                setIsAudioStatusBarOpen(false); // Auto-minimize after stop
                recordingStartTime.current = null;
                if (animationFrame.current) cancelAnimationFrame(animationFrame.current);
            };

            // Visualizer logic
            audioContext.current = new AudioContext();
            const source = audioContext.current.createMediaStreamSource(stream);
            analyser.current = audioContext.current.createAnalyser();
            analyser.current.fftSize = 256;
            source.connect(analyser.current);

            const updateLevel = () => {
                if (!analyser.current) return;
                const dataArray = new Uint8Array(analyser.current.frequencyBinCount);
                analyser.current.getByteFrequencyData(dataArray);
                const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
                setAudioLevel(average);
                
                if (recordingStartTime.current) {
                    const elapsed = (Date.now() - recordingStartTime.current) / 1000;
                    setAudioCurrentTime(elapsed);
                    setAudioTotalTime(elapsed);
                }
                
                animationFrame.current = requestAnimationFrame(updateLevel);
            };

            recordingStartTime.current = Date.now();
            mediaRecorder.current.start();
            setAudioStatus('recording');
            setIsRecording(true);
            
            // Reset times for new recording
            setAudioCurrentTime(0);
            setAudioTotalTime(0);
            
            updateLevel();
        } catch (err: any) {
            console.error('Error accessing microphone:', err);
            
            let message = 'Failed to access microphone. Please check your system permissions.';
            
            if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
                message = 'Microphone access was denied. Please check your browser permissions AND macOS System Settings > Privacy & Security > Microphone.';
            } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
                message = 'No microphone was found. Please ensure your Buds are connected and visible in macOS System Settings > Sound > Input.';
            } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
                message = 'Microphone is already in use by another application (possibly a video call or another tab).';
            } else if (err.name === 'SecurityError') {
                message = 'Microphone access is restricted by security settings or non-secure connection.';
            }
            
            alert(message);
        }
    };

    const stopRecording = () => {
        if (mediaRecorder.current && isRecording) {
            mediaRecorder.current.stop();
            mediaRecorder.current.stream.getTracks().forEach(track => track.stop());
        }
    };

    // Playback logic
    useEffect(() => {
        const targetPageId = activeAudioPageId || activePageId;
        if (activeAudioId && targetPageId) {
            const box = pages[targetPageId]?.textBoxes?.find(b => b.id === activeAudioId);
            if (box && box.audioData) {
                // If we are already playing this audio, don't re-init
                // Comparing IDs is safer than comparing long base64 strings
                if (audioRef.current && loadedAudioIdRef.current === activeAudioId) {
                    return;
                }

                if (!audioRef.current) {
                    audioRef.current = new Audio(box.audioData);
                } else {
                    audioRef.current.pause();
                    audioRef.current.src = box.audioData;
                    audioRef.current.load();
                }
                
                loadedAudioIdRef.current = activeAudioId;
                
                audioRef.current.volume = 1.0;
                
                // Initialize state from existing box data
                setAudioCurrentTime(box.audioTimestamp || 0);
                
                const onLoadedMetadata = () => {
                    const duration = audioRef.current?.duration || 0;
                    setAudioTotalTime(duration);
                    
                    // If we have a stored time, seek to it if it's within bounds
                    if (box.audioTimestamp !== undefined && box.audioTimestamp < duration) {
                        audioRef.current!.currentTime = box.audioTimestamp;
                    }
                };
                const onTimeUpdate = () => setAudioCurrentTime(audioRef.current?.currentTime || 0);
                const onEnded = () => {
                    setAudioStatus('idle');
                    // Reset to beginning on visual end for better UX
                    setAudioCurrentTime(0);
                };

                audioRef.current.addEventListener('loadedmetadata', onLoadedMetadata);
                audioRef.current.addEventListener('timeupdate', onTimeUpdate);
                audioRef.current.addEventListener('ended', onEnded);

                return () => {
                    audioRef.current?.removeEventListener('loadedmetadata', onLoadedMetadata);
                    audioRef.current?.removeEventListener('timeupdate', onTimeUpdate);
                    audioRef.current?.removeEventListener('ended', onEnded);
                    
                    // Save current time to the box on cleanup/close
                    if (audioRef.current && activeAudioId && targetPageId) {
                        updateTextBox(targetPageId, activeAudioId, { audioTimestamp: audioRef.current.currentTime });
                    }
                };
            }
        }
    }, [activeAudioId, activeAudioPageId]);

    useEffect(() => {
        const handleSeekPlay = (e: any) => {
            const { time } = e.detail || {};
            if (!isAudioStatusBarOpen) setIsAudioStatusBarOpen(true);
            if (audioRef.current && typeof time === 'number') {
                audioRef.current.currentTime = time;
                audioRef.current.play().catch(console.error);
                setAudioStatus('playing');
            }
        };
        window.addEventListener('audio-seek-play', handleSeekPlay);
        return () => window.removeEventListener('audio-seek-play', handleSeekPlay);
    }, [isAudioStatusBarOpen]);

    const togglePlay = async () => {
        if (audioRef.current) {
            // Safari/Chrome safety: Resume audio context on user gesture
            if (audioContext.current?.state === 'suspended') {
                await audioContext.current.resume();
            }

            if (audioStatus === 'playing') {
                audioRef.current.pause();
                setAudioStatus('paused');
                // Save current time to the box
                const targetPageId = activeAudioPageId || activePageId;
                if (activeAudioId && targetPageId) {
                    updateTextBox(targetPageId, activeAudioId, { audioTimestamp: audioRef.current.currentTime });
                }
            } else {
                // Auto-restart if we're at the end
                if (audioRef.current.ended || audioRef.current.currentTime >= (audioRef.current.duration - 0.1)) {
                    audioRef.current.currentTime = 0;
                }
                
                audioRef.current.play().catch(e => {
                    console.error('Playback error:', e);
                    alert('Playback error: Could not play audio.');
                    setAudioStatus('paused');
                });
                setAudioStatus('playing');
            }
        }
    };

    const seek = (seconds: number) => {
        if (audioRef.current) {
            audioRef.current.currentTime = Math.max(0, Math.min(audioRef.current.duration || 0, audioRef.current.currentTime + seconds));
        }
    };

    const updateTimeFromX = (clientX: number) => {
        if (progressBarRef.current && audioRef.current && audioTotalTime > 0) {
            const rect = progressBarRef.current.getBoundingClientRect();
            const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
            const percentage = x / rect.width;
            const newTime = percentage * audioTotalTime;
            audioRef.current.currentTime = newTime;
            setAudioCurrentTime(newTime);
        }
    };

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (isDraggingThumb) {
                updateTimeFromX(e.clientX);
            }
        };

        const handleMouseUp = () => {
            setIsDraggingThumb(false);
        };

        if (isDraggingThumb) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        }

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDraggingThumb, audioTotalTime]);

    const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!activeAudioId || isRecording) return;
        updateTimeFromX(e.clientX);
    };

    const handleThumbMouseDown = (e: React.MouseEvent) => {
        if (!activeAudioId || isRecording) return;
        e.stopPropagation();
        setIsDraggingThumb(true);
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const handleAddBookmark = () => {
        if (activeAudioId && activePageId) {
            const time = audioCurrentTime;
            // Native store bookmark
            addAudioBookmark(activePageId, activeAudioId, time, `Bookmark at ${formatTime(time)}`);
            
            const state = useNotesStore.getState();
            const activeBoxId = state.activeFloatingBoxId;
            const page = pages[activePageId];
            const activeBox = activeBoxId ? page?.textBoxes?.find(b => b.id === activeBoxId) : null;
            
            // If no active box, or active box is the audio bar itself, create a new one under the audio bar
            if (!activeBox || activeBox.type === 'audio') {
                const audioBox = page?.textBoxes?.find(b => b.id === activeAudioId);
                const posX = audioBox ? audioBox.x : 350;
                const posY = audioBox ? audioBox.y + 90 : 150; // Place below the recording block
                
                const mins = Math.floor(time / 60);
                const secs = Math.floor(time % 60).toString().padStart(2, '0');
                const bookmarkHtml = `<span class="audio-bookmark" contenteditable="false" data-timestamp="${time}" title="Jump to ${mins}:${secs}"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="display: block;"><path d="M8 5v14l11-7z" /></svg></span>&nbsp;`;
                
                addTextBox(activePageId, posX, posY, bookmarkHtml, 'text');
            } else {
                // Dispatch to active text box for in-text insertion
                window.dispatchEvent(new CustomEvent('notes-editor-command', {
                    detail: {
                        command: 'insertAudioBookmark',
                        value: time
                    }
                }));
            }
        }
    };

    if (!isAudioStatusBarOpen) return null;

    return (
        <div style={styles.statusBar}>
            <div style={styles.leftSection}>
                <div style={{
                    ...styles.statusBadge,
                    backgroundColor: audioStatus === 'recording' ? '#ef4444' : '#2563eb'
                }}>
                    {(!activeAudioId && audioStatus !== 'recording') ? 'STANDING BY' : (audioStatus === 'recording' ? 'RECORDING' : (audioStatus === 'idle' ? 'STANDING BY' : audioStatus.toUpperCase()))}
                </div>
                <div style={styles.levelMeter}>
                    {[...Array(12)].map((_, i) => (
                        <div key={i} style={{
                            ...styles.levelBar,
                            backgroundColor: i < (audioLevel / 8) ? '#d4af37' : '#333333'
                        }} />
                    ))}
                </div>
            </div>

            <div style={styles.centerSection}>
                <div style={styles.controlsRow}>
                    {!isRecording ? (
                        <button style={styles.controlBtn} onClick={startRecording}>
                            <Mic size={18} fill="#ffffff" />
                            <span style={styles.btnLabel}>Record</span>
                        </button>
                    ) : (
                        <button style={styles.controlBtn} onClick={stopRecording}>
                            <Square size={18} fill="#ffffff" />
                            <span style={styles.btnLabel}>Stop</span>
                        </button>
                    )}

                    <div style={styles.separator} />

                    <button style={styles.controlBtn} onClick={togglePlay} disabled={isRecording || !activeAudioId}>
                        {audioStatus === 'playing' ? <Pause size={18} fill="#ffffff" /> : <Play size={18} fill="#ffffff" />}
                        <span style={styles.btnLabel}>{audioStatus === 'playing' ? 'Pause' : 'Play'}</span>
                    </button>

                    <div style={styles.progressArea}>
                        <div 
                            ref={progressBarRef}
                            style={{
                                ...styles.progressBar,
                                cursor: (!activeAudioId || isRecording) ? 'default' : 'pointer',
                                opacity: (!activeAudioId || isRecording) ? 0.5 : 1
                            }} 
                            onClick={handleProgressClick}
                        >
                            <div style={{
                                ...styles.progressFill,
                                width: `${(audioCurrentTime / (audioTotalTime || 1)) * 100}%`
                            }} />
                            {audioBookmarks.map((b, i) => (
                                <div key={i} style={{
                                    ...styles.bookmarkMark,
                                    left: `${(b.time / (audioTotalTime || 1)) * 100}%`
                                }} title={b.label} />
                            ))}
                            <div 
                                style={{
                                    ...styles.progressThumb,
                                    left: `${(audioCurrentTime / (audioTotalTime || 1)) * 100}%`,
                                    display: (!activeAudioId || isRecording) ? 'none' : 'block',
                                    transform: isDraggingThumb ? 'translate(-50%, -50%) scale(1.3)' : 'translate(-50%, -50%)',
                                    boxShadow: isDraggingThumb ? '0 0 10px rgba(255,255,255,0.8)' : 'none'
                                }} 
                                onMouseDown={handleThumbMouseDown}
                            />
                        </div>
                        <div style={styles.timeLabel}>
                            {formatTime(audioCurrentTime)} / {formatTime(audioTotalTime)}
                        </div>
                    </div>

                    <button style={styles.controlBtn} onClick={() => seek(-15)} disabled={isRecording || !activeAudioId}>
                        <div style={styles.seekIconContainer}>
                            <RotateCcw size={16} />
                            <span style={styles.seekText}>15</span>
                        </div>
                        <span style={styles.btnLabel}>Back 15 Seconds</span>
                    </button>

                    <button style={styles.controlBtn} onClick={() => seek(15)} disabled={isRecording || !activeAudioId}>
                        <div style={styles.seekIconContainer}>
                            <RotateCw size={16} />
                            <span style={styles.seekText}>15</span>
                        </div>
                        <span style={styles.btnLabel}>Forward 15 Seconds</span>
                    </button>

                    <div style={styles.separator} />

                    <button style={styles.controlBtn} onClick={handleAddBookmark} disabled={isRecording || !activeAudioId}>
                        <Bookmark size={18} />
                        <span style={styles.btnLabel}>Add Bookmark</span>
                    </button>
                </div>
            </div>

            <div style={styles.rightSection}>
                <button 
                    style={styles.minimizeBtn} 
                    onClick={() => setIsAudioStatusBarOpen(false)}
                    title="Minimize"
                >
                    <ChevronDown size={20} />
                </button>
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    statusBar: {
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: '60px',
        backgroundColor: '#1a1a1a',
        display: 'flex',
        alignItems: 'center',
        padding: '0 20px',
        color: '#ffffff',
        zIndex: 1000,
        borderTop: '1px solid #333333',
        fontFamily: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif'
    },
    leftSection: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '4px',
        minWidth: '100px',
        marginRight: '20px'
    },
    statusBadge: {
        fontSize: '10px',
        fontWeight: 'bold',
        padding: '2px 8px',
        borderRadius: '12px',
        minWidth: '80px',
        textAlign: 'center'
    },
    levelMeter: {
        display: 'flex',
        gap: '2px',
        height: '10px',
        alignItems: 'center'
    },
    levelBar: {
        width: '4px',
        height: '100%',
        borderRadius: '1px'
    },
    centerSection: {
        flex: 1,
        display: 'flex',
        justifyContent: 'center'
    },
    controlsRow: {
        display: 'flex',
        alignItems: 'center',
        gap: '16px'
    },
    controlBtn: {
        background: 'transparent',
        border: 'none',
        color: '#ffffff',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '4px',
        padding: '4px',
        transition: 'opacity 0.2s',
        minWidth: '60px'
    },
    btnLabel: {
        fontSize: '10px',
        whiteSpace: 'nowrap'
    },
    separator: {
        width: '1px',
        height: '40px',
        backgroundColor: '#333333'
    },
    progressArea: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '4px',
        minWidth: '250px'
    },
    progressBar: {
        width: '100%',
        height: '4px',
        backgroundColor: '#333333',
        borderRadius: '2px',
        position: 'relative',
        cursor: 'pointer'
    },
    progressFill: {
        height: '100%',
        backgroundColor: '#d1b3ff', // Light purple from screenshot
        borderRadius: '2px'
    },
    progressThumb: {
        position: 'absolute',
        top: '50%',
        width: '10px',
        height: '10px',
        backgroundColor: '#ffffff',
        borderRadius: '50%',
        transform: 'translate(-50%, -50%)',
        boxShadow: '0 0 4px rgba(0,0,0,0.5)',
        zIndex: 5
    },
    bookmarkMark: {
        position: 'absolute',
        top: '0',
        width: '2px',
        height: '100%',
        backgroundColor: '#ef4444',
        transform: 'translateX(-50%)',
        zIndex: 3
    },
    timeLabel: {
        fontSize: '12px',
        fontFamily: 'monospace'
    },
    seekIconContainer: {
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
    },
    seekText: {
        position: 'absolute',
        fontSize: '8px',
        fontWeight: 'bold'
    },
    rightSection: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        minWidth: '100px'
    },
    minimizeBtn: {
        background: 'transparent',
        border: 'none',
        color: '#666666',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '8px',
        borderRadius: '4px',
        transition: 'color 0.2s, background-color 0.2s'
    }
};

export default AudioStatusBar;
