import { useRef, useState, useEffect } from 'react';
import Hls from 'hls.js';
import { Play, Pause, Volume2, VolumeX, Maximize, Minimize, Settings } from 'lucide-react';

interface VideoPlayerProps {
    src: string;
}

interface QualityLevel {
    height: number;
    bitrate: number;
    level: number;
}

interface BufferedRange {
    start: number;
    end: number;
}

export function VideoPlayer({ src }: VideoPlayerProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const hlsRef = useRef<Hls | null>(null);
    const [isPlaying, setIsPlaying] = useState<boolean>(false);
    const [isMuted, setIsMuted] = useState<boolean>(false);
    const [volume, setVolume] = useState<number>(1);
    const [currentTime, setCurrentTime] = useState<number>(0);
    const [duration, setDuration] = useState<number>(0);
    const [qualities, setQualities] = useState<QualityLevel[]>([]);
    const [currentQuality, setCurrentQuality] = useState<number>(-1);
    const [showQualityMenu, setShowQualityMenu] = useState<boolean>(false);
    const [isDragging, setIsDragging] = useState<boolean>(false);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const [buffered, setBuffered] = useState<BufferedRange[]>([]);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        if (Hls.isSupported()) {
            const hls = new Hls({
                capLevelToPlayerSize: true,
                maxBufferLength: 10,
                maxMaxBufferLength: 10,
                maxBufferSize: 2000000,
                maxBufferHole: 0.5,
                highBufferWatchdogPeriod: 2,
                nudgeMaxRetry: 3,
                maxFragLookUpTolerance: 0.25,
                liveSyncDurationCount: 2,
            });

            hlsRef.current = hls;
            hls.loadSource(src);
            hls.attachMedia(video);

            hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
                const qualityLevels: QualityLevel[] = data.levels.map((level, index) => ({
                    height: level.height,
                    bitrate: level.bitrate,
                    level: index
                }));
                setQualities(qualityLevels);
                setCurrentQuality(hls.currentLevel);

                video.play().catch(() => {
                    console.log('Playback failed, probably needs user interaction first');
                });
            });

            hls.on(Hls.Events.LEVEL_SWITCHED, (event, data) => {
                setCurrentQuality(data.level);
            });

            return () => {
                hls.destroy();
            };
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            video.src = src;
        }
    }, [src]);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const timeUpdate = () => {
            if (!isDragging) {
                setCurrentTime(video.currentTime);
            }
        };

        const durationChange = () => {
            setDuration(video.duration);
        };

        // bug wtf
        const progressUpdate = () => {
            const bufferedRanges: BufferedRange[] = [];
            for (let i = 0; i < video.buffered.length; i++) {
                bufferedRanges.push({
                    start: video.buffered.start(i),
                    end: video.buffered.end(i)
                });
            }
            console.log('Buffered Ranges:', bufferedRanges);
            setBuffered(bufferedRanges);
        };

        video.addEventListener('timeupdate', timeUpdate);
        video.addEventListener('durationchange', durationChange);
        video.addEventListener('progress', progressUpdate);

        return () => {
            video.removeEventListener('timeupdate', timeUpdate);
            video.removeEventListener('durationchange', durationChange);
            video.removeEventListener('progress', progressUpdate);
        };
    }, [isDragging]);

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(document.fullscreenElement === containerRef.current);
        };

        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    const toggleFullscreen = async (): Promise<void> => {
        if (!isFullscreen) {
            try {
                await containerRef.current?.requestFullscreen();
            } catch (err) {
                console.error('Error attempting to enable fullscreen:', err);
            }
        } else {
            try {
                await document.exitFullscreen();
            } catch (err) {
                console.error('Error attempting to exit fullscreen:', err);
            }
        }
    };

    const togglePlay = (): void => {
        if (videoRef.current) {
            if (isPlaying) {
                videoRef.current.pause();
            } else {
                videoRef.current.play();
            }
            setIsPlaying(!isPlaying);
        }
    };

    const toggleMute = (): void => {
        if (videoRef.current) {
            videoRef.current.muted = !videoRef.current.muted;
            setIsMuted(!isMuted);
        }
    };

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
        const newVolume = parseFloat(e.target.value);
        if (videoRef.current) {
            videoRef.current.volume = newVolume;
            setVolume(newVolume);
            setIsMuted(newVolume === 0);
        }
    };

    const formatTime = (seconds: number): string => {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = Math.floor(seconds % 60);
        return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    };

    const handleSeek = (e: React.MouseEvent<HTMLDivElement>): void => {
        const rect = e.currentTarget.getBoundingClientRect();
        const pos = (e.clientX - rect.left) / rect.width;
        const newTime = pos * duration;
        if (videoRef.current) {
            videoRef.current.currentTime = newTime;
            setCurrentTime(newTime);
        }
    };

    const handleSeekStart = (): void => {
        setIsDragging(true);
    };

    const handleSeekEnd = (): void => {
        setIsDragging(false);
    };

    const changeQuality = (level: number): void => {
        if (hlsRef.current) {
            hlsRef.current.currentLevel = level;
            setShowQualityMenu(false);
        }
    };

    const formatQuality = (quality: QualityLevel): string => {
        return `${quality.height}p`;
    };

    return (
        <div ref={containerRef} className="relative group">
            <video
                ref={videoRef}
                className="w-full rounded-lg shadow-lg"
                playsInline
                controls={false}
            />
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="flex flex-col gap-2">
                    <div 
                        className="relative w-full h-1 bg-gray-600 rounded cursor-pointer group/progress"
                        onClick={handleSeek}
                        onMouseDown={handleSeekStart}
                        onMouseUp={handleSeekEnd}
                    >
                        {buffered.map((range, index) => (
                            <div
                                key={index}
                                className="absolute h-full bg-white/30"
                                style={{
                                    left: `${(range.start / duration) * 100}%`,
                                    width: `${((range.end - range.start) / duration) * 100}%`
                                }}
                            />
                        ))}
                        <div
                            className="absolute top-0 left-0 h-1 bg-blue-500 rounded"
                            style={{ width: `${(currentTime / duration) * 100}%` }}
                        >
                            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-blue-500 rounded-full transform translate-x-1/2 opacity-0 group-hover/progress:opacity-100 transition-opacity" />
                        </div>
                    </div>

                    <div>
                        <button
                            onClick={togglePlay}
                            className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
                        >
                            {isPlaying ? (
                                <Pause className="w-6 h-6 text-white" />
                            ) : (
                                <Play className="w-6 h-6 text-white" />
                            )}
                        </button>

                        <div className="flex items-center gap-2">
                            <button
                                onClick={toggleMute}
                                className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
                            >
                                {isMuted ? (
                                    <VolumeX className="w-6 h-6 text-white" />
                                ) : (
                                    <Volume2 className="w-6 h-6 text-white" />
                                )}
                            </button>
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.05"
                                value={isMuted ? 0 : volume}
                                onChange={handleVolumeChange}
                                className="w-24 h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer"
                            />
                        </div>

                        <span className="text-white text-sm">
                            {formatTime(currentTime)} / {formatTime(duration)}
                        </span>

                        <div className="relative ml-auto flex items-center gap-4">
                            <button
                                onClick={toggleFullscreen}
                                className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
                            >
                                {isFullscreen ? (
                                    <Minimize className="w-6 h-6 text-white" />
                                ) : (
                                    <Maximize className="w-6 h-6 text-white" />
                                )}
                            </button>

                            <button
                                onClick={() => setShowQualityMenu(!showQualityMenu)}
                                className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors flex items-center gap-2"
                            >
                                <Settings className="w-6 h-6 text-white" />
                                <span className="text-white text-sm">
                                    {currentQuality >= 0 && qualities[currentQuality]
                                        ? formatQuality(qualities[currentQuality])
                                        : 'Auto'}
                                </span>
                            </button>

                            {showQualityMenu && (
                                <div className="absolute bottom-full right-0 mb-2 bg-gray-900 rounded-lg shadow-lg overflow-hidden">
                                    <div className="py-1">
                                        <button
                                            onClick={() => changeQuality(-1)}
                                            className={`w-full px-4 py-2 text-left text-sm hover:bg-gray-800 ${currentQuality === -1 ? 'bg-blue-500/20 text-blue-400' : 'text-white'
                                                }`}
                                        >
                                            Auto
                                        </button>
                                        {qualities.map((quality) => (
                                            <button
                                                key={quality.level}
                                                onClick={() => changeQuality(quality.level)}
                                                className={`w-full px-4 py-2 text-left text-sm hover:bg-gray-800 ${currentQuality === quality.level ? 'bg-blue-500/20 text-blue-400' : 'text-white'
                                                    }`}
                                            >
                                                {formatQuality(quality)}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default VideoPlayer;