import { useEffect, useState } from 'react';
import {
  AlarmClock,
  Bell,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react';

const PRESETS = [1, 5, 10, 15, 20, 30, 60];

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 660;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
    osc.onended = () => ctx.close?.();
  } catch {
    // Audio playback may be blocked by browser autoplay policies
  }
}

function formatDuration(total) {
  const hrs = Math.floor(total / 3600);
  const mins = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const secs = String(total % 60).padStart(2, '0');
  return hrs > 0 ? `${String(hrs).padStart(2, '0')}:${mins}:${secs}` : `${mins}:${secs}`;
}

function getCurrentTimeHM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export default function TimerWidget({ dark = true }) {
  const [mode, setMode] = useState('timer'); // timer | stopwatch | alarm
  const [seconds, setSeconds] = useState(5 * 60);
  const [selectedPreset, setSelectedPreset] = useState(5);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);

  const [alarmTime, setAlarmTime] = useState(() => {
    const d = new Date(Date.now() + 10 * 60 * 1000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [alarmArmed, setAlarmArmed] = useState(false);
  const [alarmTriggered, setAlarmTriggered] = useState(false);
  const [nowHM, setNowHM] = useState(() => getCurrentTimeHM());

  useEffect(() => {
    if (!running || mode === 'alarm') return;
    const id = setInterval(() => {
      setSeconds((prev) => {
        if (mode === 'stopwatch') return prev + 1;
        if (prev <= 1) {
          setRunning(false);
          setFinished(true);
          playBeep();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, mode]);

  useEffect(() => {
    const id = setInterval(() => {
      const current = getCurrentTimeHM();
      setNowHM(current);
      if (alarmArmed && !alarmTriggered && current === alarmTime) {
        setAlarmTriggered(true);
        setAlarmArmed(false);
        playBeep();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [alarmArmed, alarmTriggered, alarmTime]);

  const selectPreset = (mins) => {
    setRunning(false);
    setFinished(false);
    setMode('timer');
    setSelectedPreset(mins);
    setSeconds(mins * 60);
  };

  const switchMode = (nextMode) => {
    setRunning(false);
    setFinished(false);
    setMode(nextMode);
    if (nextMode === 'stopwatch') {
      setSeconds(0);
    } else if (nextMode === 'timer') {
      setSeconds(selectedPreset * 60);
    }
  };

  const handleReset = () => {
    setRunning(false);
    setFinished(false);
    if (mode === 'stopwatch') {
      setSeconds(0);
    } else if (mode === 'timer') {
      setSeconds(selectedPreset * 60);
    } else {
      setAlarmArmed(false);
      setAlarmTriggered(false);
    }
  };

  const titleClass = dark ? 'text-white' : 'text-slate-900';
  const subClass = dark ? 'text-slate-400' : 'text-slate-500';
  const surfaceClass = dark
    ? 'border-white/10 bg-black/35'
    : 'border-slate-300/80 bg-slate-100/80';
  const ghostBtnClass = dark
    ? 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
    : 'border-slate-300 bg-white/70 text-slate-700 hover:bg-white';

  return (
    <div className="flex flex-col sm:flex-row gap-4 h-full">
      <div className="flex-1 flex flex-col min-w-0">
        <div>
          <h2 className={`text-lg font-semibold ${titleClass}`}>
            {mode === 'timer' ? 'Таймер' : mode === 'stopwatch' ? 'Секундомер' : 'Будильник'}
          </h2>
          <p className={`text-xs ${subClass}`}>
            {mode === 'timer'
              ? 'Обратный отсчёт с пресетами от 1 до 60 мин'
              : mode === 'stopwatch'
                ? 'Точный подсчёт прошедшего времени'
                : `Сейчас: ${nowHM}`}
          </p>
        </div>

        {mode === 'timer' && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => selectPreset(p)}
                className={`rounded-lg px-2 py-1 text-[11px] font-medium border transition ${
                  selectedPreset === p && seconds === p * 60
                    ? dark
                      ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                      : 'border-sky-600/60 bg-sky-500/15 text-sky-900'
                    : ghostBtnClass
                }`}
              >
                {p}м
              </button>
            ))}
          </div>
        )}

        <div
          className={`my-3 flex flex-1 flex-col items-center justify-center rounded-2xl border px-4 py-5 ${surfaceClass}`}
        >
          {mode === 'alarm' ? (
            <div className="flex flex-col items-center gap-3 w-full">
              <input
                type="time"
                value={alarmTime}
                onChange={(e) => {
                  setAlarmTime(e.target.value);
                  setAlarmTriggered(false);
                }}
                className={`rounded-xl border px-3 py-2 font-mono text-2xl font-bold outline-none ${
                  dark
                    ? 'border-white/15 bg-slate-900 text-white focus:border-sky-400'
                    : 'border-slate-300 bg-white text-slate-900 focus:border-sky-600'
                }`}
              />
              {alarmTriggered ? (
                <div className="flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-medium text-amber-300">
                  <Bell className="w-3.5 h-3.5" />
                  Будильник сработал!
                </div>
              ) : (
                <span className={`text-xs ${subClass}`}>
                  {alarmArmed ? `Включён на ${alarmTime}` : 'Будильник выключен'}
                </span>
              )}
            </div>
          ) : (
            <>
              <span
                className={`font-mono text-4xl font-bold tracking-wider ${
                  finished ? 'text-emerald-400' : titleClass
                }`}
              >
                {formatDuration(seconds)}
              </span>
              {finished && (
                <span className="mt-1.5 flex items-center gap-1 text-xs font-medium text-emerald-400">
                  <Bell className="w-3.5 h-3.5" />
                  Время вышло
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex gap-2">
          {mode === 'alarm' ? (
            <button
              type="button"
              onClick={() => {
                if (alarmTriggered) {
                  setAlarmTriggered(false);
                  setAlarmArmed(false);
                } else {
                  setAlarmArmed((v) => !v);
                }
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold transition ${
                alarmTriggered
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : alarmArmed
                    ? 'bg-rose-500 text-white hover:bg-rose-400'
                    : dark
                      ? 'bg-white text-slate-950 hover:bg-slate-200'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <Bell className="w-4 h-4" />
              {alarmTriggered ? 'Выключить' : alarmArmed ? 'Снять' : 'Включить'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFinished(false);
                if (mode === 'timer' && seconds === 0) {
                  setSeconds(selectedPreset * 60);
                }
                setRunning((r) => !r);
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold transition ${
                dark
                  ? 'bg-white text-slate-950 hover:bg-slate-200'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {running ? 'Пауза' : 'Старт'}
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            className={`flex items-center justify-center gap-1 rounded-xl border px-3.5 py-2 text-sm transition ${ghostBtnClass}`}
          >
            <RotateCcw className="w-4 h-4" />
            Сброс
          </button>
        </div>
      </div>

      <div
        className={`sm:w-32 border-t sm:border-t-0 sm:border-l pt-3 sm:pt-0 sm:pl-3 flex sm:flex-col justify-center gap-1.5 ${
          dark ? 'border-white/10' : 'border-slate-300/80'
        }`}
      >
        <span className={`hidden sm:block text-[10px] uppercase tracking-wider mb-1 ${subClass}`}>
          Режимы
        </span>
        {[
          { id: 'timer', label: 'Таймер', icon: Timer },
          { id: 'stopwatch', label: 'Секундомер', icon: Clock },
          { id: 'alarm', label: 'Будильник', icon: AlarmClock },
        ].map((item) => {
          const Icon = item.icon;
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => switchMode(item.id)}
              className={`flex items-center justify-center sm:justify-start gap-2 rounded-xl px-2.5 py-2 text-xs transition flex-1 sm:flex-initial ${
                active
                  ? dark
                    ? 'bg-white/15 text-white font-medium'
                    : 'bg-slate-900 text-white font-medium'
                  : dark
                    ? 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
