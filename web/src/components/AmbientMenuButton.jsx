import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Music,
  Pause,
  Play,
  Radio,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatDuration } from '../config/ambientTracks';
import { useAudioHub } from '../context/AudioHubContext';

const SOURCE_LABELS = {
  ambient: 'Фоновая музыка',
  yandex: 'Яндекс Музыка',
  spotify: 'Spotify',
};

export default function AmbientMenuButton() {
  const {
    activeSource,
    tracks,
    ambientTrackId,
    currentTrack,
    isPlaying,
    volume,
    autoFade,
    playAmbient,
    pauseAmbient,
    setAmbientTrack,
    setVolume,
    setAutoFade,
    releaseExternal,
  } = useAudioHub();

  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [open]);

  const isAnyActive = Boolean(activeSource);
  const isAmbientActive = activeSource === 'ambient' && isPlaying;
  const externalActive = activeSource === 'yandex' || activeSource === 'spotify';

  const handleTogglePlay = () => {
    if (isAmbientActive) {
      pauseAmbient({ fade: true, durationMs: 850 });
    } else if (currentTrack) {
      // Сразу переводит activeSource в 'ambient' (мгновенно глушит Яндекс / Spotify)
      playAmbient(currentTrack.id);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Меню фоновой музыки"
        aria-expanded={open}
        title="Фоновая музыка и управление источниками звука"
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium transition sm:h-8 sm:w-8 xl:w-auto xl:gap-1.5 xl:px-2.5 ${
          open
            ? 'border-sky-400/55 bg-sky-500/25 text-sky-100'
            : isAmbientActive
              ? 'border-sky-300/40 bg-sky-500/18 text-sky-100 hover:bg-sky-500/28'
              : externalActive
                ? 'border-emerald-300/40 bg-emerald-500/18 text-emerald-100 hover:bg-emerald-500/28'
                : 'border-white/15 bg-white/[0.08] text-white hover:bg-white/[0.16]'
        }`}
      >
        <Radio className={`w-3.5 h-3.5 ${isAmbientActive ? 'animate-pulse text-sky-300' : ''}`} />
        <span className="hidden xl:inline max-w-[92px] truncate">
          {isAnyActive ? SOURCE_LABELS[activeSource] : 'Звук'}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-72 rounded-2xl border border-white/15 bg-slate-950/92 p-3 text-slate-100 shadow-2xl backdrop-blur-2xl space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Radio className="w-4 h-4 shrink-0 text-sky-300" />
              <span className="truncate text-xs font-semibold text-white">
                Фоновая музыка
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Закрыть меню звука"
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Активный источник */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px]">
            <span className="text-slate-400">Активный источник:</span>
            {activeSource ? (
              <span className="font-semibold text-sky-200">
                {SOURCE_LABELS[activeSource]}
              </span>
            ) : (
              <span className="text-slate-500">Выключен</span>
            )}
          </div>

          {externalActive && (
            <button
              type="button"
              onClick={() => releaseExternal(activeSource)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 py-1.5 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/25"
            >
              <VolumeX className="w-3.5 h-3.5" />
              Остановить «{SOURCE_LABELS[activeSource]}»
            </button>
          )}

          {/* Текущий фоновый трек + Play/Pause */}
          <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.05] p-2">
            <button
              type="button"
              disabled={!currentTrack}
              onClick={handleTogglePlay}
              aria-label={isAmbientActive ? 'Пауза' : 'Включить фоновую музыку'}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white transition active:scale-95 disabled:opacity-40 ${
                isAmbientActive
                  ? 'bg-sky-500 hover:bg-sky-400'
                  : 'bg-white/15 hover:bg-sky-500/80'
              }`}
            >
              {isAmbientActive ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 translate-x-[1px]" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-white">
                {currentTrack ? currentTrack.title : 'Треки не добавлены'}
              </div>
              <div className="truncate text-[10px] text-slate-400">
                {currentTrack
                  ? `${currentTrack.artist} · ${formatDuration(currentTrack.duration)}`
                  : 'Добавьте файлы в виджете «Фоновая музыка»'}
              </div>
            </div>
          </div>

          {/* Громкость */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVolume(volume > 0 ? 0 : 0.45)}
              className="text-slate-300 hover:text-white"
              aria-label="Переключить звук"
            >
              {volume === 0 ? (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-sky-300" />
              )}
            </button>
            <input
              type="range"
              min="0"
              max="100"
              value={Math.round(volume * 100)}
              onChange={(e) => setVolume(Number(e.target.value) / 100)}
              className="nexus-slider h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-white/15 accent-sky-400"
            />
            <span className="w-8 text-right font-mono text-[10px] text-slate-300">
              {Math.round(volume * 100)}%
            </span>
          </div>

          {/* Тумблер автозатухания */}
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300 select-none">
            <span>Автозатухание</span>
            <button
              type="button"
              role="switch"
              aria-checked={autoFade}
              onClick={() => setAutoFade(!autoFade)}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
                autoFade
                  ? 'border-sky-300/50 bg-sky-500/75'
                  : 'border-white/15 bg-white/10'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition ${
                  autoFade ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Быстрый выбор трека */}
          {tracks.length > 0 && (
            <div className="nexus-scroll max-h-40 overflow-y-auto space-y-1 border-t border-white/10 pt-2">
              {tracks.map((track) => {
                const isSelected = ambientTrackId === track.id;
                const isTrackPlaying = isAmbientActive && currentTrack?.id === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => setAmbientTrack(track.id, { play: true })}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left text-[11px] transition ${
                      isTrackPlaying
                        ? 'bg-sky-500/25 text-white'
                        : isSelected
                          ? 'bg-white/[0.08] text-white'
                          : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Music className="w-3 h-3 shrink-0 text-sky-300" />
                      <span className="truncate">{track.title}</span>
                    </div>
                    {isSelected && <Check className="w-3 h-3 shrink-0 text-emerald-300" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
