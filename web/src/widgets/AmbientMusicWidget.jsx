import { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  FileAudio,
  HardDrive,
  Info,
  Loader2,
  Music,
  Pause,
  Pencil,
  Play,
  Radio,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatBytes, formatDuration } from '../config/ambientTracks';
import { useAudioHub } from '../context/AudioHubContext';

const ACCEPTED_AUDIO = '.mp3,.wav,.ogg,.m4a,.flac,audio/*';

export default function AmbientMusicWidget() {
  const {
    activeSource,
    tracks,
    ambientTrackId,
    currentTrack,
    playingTrackId,
    isPlaying,
    volume,
    autoFade,
    autoplayBlocked,
    audioError,
    addAudioFiles,
    updateTrackMeta,
    deleteTrack,
    restoreDefaultTracks,
    playAmbient,
    playTrackById,
    pauseAmbient,
    setAmbientTrack,
    setVolume,
    setAutoFade,
  } = useAudioHub();

  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [artistDraft, setArtistDraft] = useState('');

  const fileInputRef = useRef(null);
  const dragDepthRef = useRef(0);

  const externalPlayingLabel =
    activeSource === 'yandex'
      ? 'Яндекс Музыка'
      : activeSource === 'spotify'
        ? 'Spotify'
        : null;

  const processFiles = async (files) => {
    if (!files || files.length === 0) return;
    setUploadError('');
    setUploading(true);
    try {
      await addAudioFiles(files);
    } catch (err) {
      setUploadError(err?.message || 'Не удалось сохранить аудиофайл.');
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e) => {
    const files = e.target.files;
    e.target.value = '';
    processFiles(files);
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    processFiles(e.dataTransfer?.files);
  };

  const startEditing = (track) => {
    setEditingId(track.id);
    setTitleDraft(track.title);
    setArtistDraft(track.artist);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setTitleDraft('');
    setArtistDraft('');
  };

  const saveEditing = (trackId) => {
    if (!titleDraft.trim()) return;
    updateTrackMeta(trackId, {
      title: titleDraft,
      artist: artistDraft,
    });
    cancelEditing();
  };

  const handleToggleMainPlay = () => {
    if (!currentTrack) return;
    if (isPlaying) {
      pauseAmbient({ fade: true, durationMs: 850 });
    } else {
      playAmbient();
    }
  };

  const handleToggleTrackPlay = (trackId) => {
    if (isPlaying && playingTrackId === trackId) {
      pauseAmbient({ fade: true, durationMs: 750 });
    } else {
      playTrackById(trackId, { fadeInMs: 850 });
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* Шапка виджета */}
      <div className="flex items-start justify-between gap-2 shrink-0">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-sky-500 text-white shadow-lg shadow-indigo-950/30">
            <Radio className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="truncate text-base font-semibold text-white">
                Фоновая музыка
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                <HardDrive className="h-2.5 w-2.5" />
                IndexedDB
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-400">
              Ваши аудиофайлы · плавный fade-in/out
            </p>
          </div>
        </div>

        {isPlaying && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/18 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-300 animate-pulse" />
            В эфире
          </span>
        )}
      </div>

      {/* Текущий фоновый трек, громкость и автозатухание */}
      <div className="shrink-0 rounded-2xl border border-white/12 bg-white/[0.05] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              disabled={!currentTrack}
              onClick={handleToggleMainPlay}
              aria-label={isPlaying ? 'Поставить на паузу' : 'Включить фоновую музыку'}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-lg transition active:scale-95 disabled:opacity-40 ${
                isPlaying
                  ? 'bg-sky-500 hover:bg-sky-400'
                  : 'bg-white/12 hover:bg-sky-500/80'
              }`}
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4 translate-x-[1px]" />
              )}
            </button>

            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">
                {currentTrack ? currentTrack.title : 'Фоновый трек не выбран'}
              </div>
              <p className="truncate text-[11px] text-slate-400">
                {currentTrack
                  ? `${currentTrack.artist} · ${formatDuration(currentTrack.duration)}`
                  : 'Загрузите аудиофайл ниже'}
              </p>
            </div>
          </div>

          <span className="shrink-0 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[10px] text-slate-300">
            {tracks.length} шт.
          </span>
        </div>

        {/* Громкость */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVolume(volume > 0 ? 0 : 0.45)}
            aria-label={volume > 0 ? 'Выключить звук' : 'Включить звук'}
            className="text-slate-300 transition hover:text-white"
          >
            {volume === 0 ? (
              <VolumeX className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-sky-300" />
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
        <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-300 select-none">
          <span className="truncate">Автозатухание при включении плееров</span>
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

        {externalPlayingLabel && (
          <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-500/12 px-2.5 py-1.5 text-[11px] text-amber-200">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>
              Активна {externalPlayingLabel}
              {autoFade ? ' — фон плавно приглушён.' : '.'}
            </span>
          </div>
        )}

        {autoplayBlocked && (
          <div className="flex items-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/15 px-2.5 py-1.5 text-[11px] text-sky-200">
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span>Браузер ограничил автозапуск — кликните в хабе или нажмите Play.</span>
          </div>
        )}

        {(audioError || uploadError) && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/15 px-2.5 py-1.5 text-[11px] text-rose-200">
            <div className="flex items-center gap-1.5 min-w-0">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{uploadError || audioError}</span>
            </div>
            {uploadError && (
              <button
                type="button"
                onClick={() => setUploadError('')}
                className="shrink-0 text-rose-200/70 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Dropzone для загрузки аудиофайлов */}
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`flex shrink-0 cursor-pointer items-center justify-between gap-3 rounded-2xl border border-dashed px-3.5 py-3 transition ${
          isDragging
            ? 'border-sky-300 bg-sky-500/20 text-white'
            : 'border-white/18 bg-white/[0.03] text-slate-300 hover:border-sky-300/45 hover:bg-sky-500/10'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_AUDIO}
          multiple
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/15 text-sky-300">
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-white">
              {isDragging
                ? 'Отпустите файлы для загрузки'
                : 'Перетащите аудиофайлы или нажмите'}
            </div>
            <div className="truncate text-[10px] text-slate-400">
              .mp3, .wav, .ogg, .m4a, .flac · сохраняются в браузере
            </div>
          </div>
        </div>

        <span className="shrink-0 rounded-xl border border-white/12 bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-medium text-sky-200">
          Выбрать
        </span>
      </div>

      {/* Список загруженных треков с редактированием */}
      <div className="nexus-scroll flex-1 min-h-[120px] overflow-y-auto space-y-1.5 pr-0.5">
        {tracks.length === 0 ? (
          <div className="flex h-full min-h-[104px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-black/15 px-4 py-6 text-center text-slate-400">
            <FileAudio className="mb-1.5 h-6 w-6 opacity-60" />
            <p className="text-xs font-medium text-slate-200">Список треков пуст</p>
            <p className="mt-0.5 max-w-xs text-[11px]">
              Загрузите свои аудиофайлы выше (сохраняются в IndexedDB) или верните базовую подборку.
            </p>
            <button
              type="button"
              onClick={restoreDefaultTracks}
              className="mt-3 rounded-xl border border-white/12 bg-white/[0.06] px-3 py-1.5 text-[11px] font-medium text-sky-200 transition hover:bg-white/[0.12] hover:text-white"
            >
              Вернуть 4 базовых трека
            </button>
          </div>
        ) : (
          tracks.map((track) => {
            const isTrackPlaying = isPlaying && playingTrackId === track.id;
            const isBackground = ambientTrackId === track.id;
            const isEditing = editingId === track.id;

            return (
              <div
                key={track.id}
                className={`rounded-xl border px-2.5 py-2 transition ${
                  isBackground
                    ? 'border-sky-300/40 bg-sky-500/12'
                    : isTrackPlaying
                      ? 'border-white/20 bg-white/[0.08]'
                      : 'border-white/8 bg-white/[0.03] hover:bg-white/[0.06]'
                }`}
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveEditing(track.id);
                    }}
                    className="space-y-1.5"
                  >
                    <input
                      type="text"
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') cancelEditing();
                      }}
                      placeholder="Название трека"
                      autoFocus
                      className="w-full rounded-lg border border-white/15 bg-black/35 px-2.5 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                    />
                    <input
                      type="text"
                      value={artistDraft}
                      onChange={(e) => setArtistDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') cancelEditing();
                      }}
                      placeholder="Исполнитель"
                      className="w-full rounded-lg border border-white/15 bg-black/35 px-2.5 py-1.5 text-[11px] text-white placeholder-slate-500 outline-none focus:border-sky-400"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={cancelEditing}
                        className="rounded-lg border border-white/12 px-2 py-1 text-[10px] font-medium text-slate-300 hover:text-white"
                      >
                        Отмена
                      </button>
                      <button
                        type="submit"
                        disabled={!titleDraft.trim()}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[10px] font-medium text-white hover:bg-sky-500 disabled:opacity-45"
                      >
                        <Check className="h-3 w-3" />
                        Сохранить
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-sky-300">
                          <Music className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-white">
                            {track.title}
                          </div>
                          <div className="truncate text-[10px] text-slate-400">
                            {track.artist}
                            {track.size > 0 ? ` · ${formatBytes(track.size)}` : ''}
                          </div>
                        </div>
                      </div>

                      <span className="shrink-0 font-mono text-[10px] text-slate-400">
                        {formatDuration(track.duration)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleTrackPlay(track.id)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-medium transition ${
                            isTrackPlaying
                              ? 'border-sky-400/50 bg-sky-500/30 text-white'
                              : 'border-white/12 bg-white/[0.06] text-slate-200 hover:border-sky-300/40 hover:bg-sky-500/18 hover:text-white'
                          }`}
                        >
                          {isTrackPlaying ? (
                            <>
                              <Pause className="h-2.5 w-2.5" />
                              Пауза
                            </>
                          ) : (
                            <>
                              <Play className="h-2.5 w-2.5" />
                              Слушать
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setAmbientTrack(track.id, { play: true })}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-medium transition ${
                            isBackground
                              ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                              : 'border-white/12 bg-white/[0.06] text-slate-200 hover:border-emerald-300/40 hover:bg-emerald-500/18 hover:text-white'
                          }`}
                        >
                          {isBackground ? (
                            <>
                              <Check className="h-2.5 w-2.5" />
                              Фоновый
                            </>
                          ) : (
                            <>
                              <Radio className="h-2.5 w-2.5" />
                              На фон
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditing(track)}
                          title="Переименовать трек"
                          aria-label={`Переименовать ${track.title}`}
                          className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-300 transition hover:border-sky-300/35 hover:text-white"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTrack(track.id)}
                          title="Удалить трек"
                          aria-label={`Удалить ${track.title}`}
                          className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-400 transition hover:border-rose-400/35 hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
