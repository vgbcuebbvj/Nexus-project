import { memo, useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';

function getCountdownSnapshot(now) {
  const month = now.getMonth();
  const dayOfMonth = now.getDate();

  // В течение всего дня 1 января показываем праздничное поздравление
  if (month === 0 && dayOfMonth === 1) {
    return { isNewYear: true, label: 'С Новым годом!' };
  }

  const targetYear = now.getFullYear() + 1;
  const target = new Date(targetYear, 0, 1, 0, 0, 0, 0);
  const diffMs = Math.max(0, target.getTime() - now.getTime());

  if (diffMs <= 0) {
    return { isNewYear: true, label: 'С Новым годом!' };
  }

  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  return {
    isNewYear: false,
    label: days > 0 ? `${days}д ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`,
  };
}

function NewYearCountdown() {
  const [snapshot, setSnapshot] = useState(() => getCountdownSnapshot(new Date()));

  useEffect(() => {
    const id = setInterval(() => {
      setSnapshot(getCountdownSnapshot(new Date()));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      title={
        snapshot.isNewYear
          ? 'С праздником!'
          : 'Обратный отсчёт до Нового года (1 января, 00:00:00)'
      }
      className={`inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-[10px] font-medium shadow-sm sm:h-8 sm:gap-1.5 sm:px-2.5 sm:text-[11px] ${
        snapshot.isNewYear
          ? 'border-amber-300/50 bg-amber-400/20 text-amber-100'
          : 'border-cyan-300/35 bg-sky-500/18 text-sky-100'
      }`}
    >
      <Sparkles
        className={`w-3 h-3 shrink-0 ${
          snapshot.isNewYear ? 'text-amber-300 animate-pulse' : 'text-cyan-200'
        }`}
      />
      <span
        className={
          snapshot.isNewYear
            ? 'font-semibold tracking-wide whitespace-nowrap'
            : 'font-mono font-semibold tracking-tight whitespace-nowrap'
        }
      >
        {snapshot.label}
      </span>
    </div>
  );
}

export default memo(NewYearCountdown);
