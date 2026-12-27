import { useCallback, useEffect, useState } from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
} from 'lucide-react';

const TASHKENT_LAT = 41.2995;
const TASHKENT_LON = 69.2401;
const WEATHER_CACHE_KEY = 'nexus_weather_tashkent_v1';
const REFRESH_INTERVAL_MS = 15 * 60 * 1000;

const WEATHER_API_URL = `https://api.open-meteo.com/v1/forecast?latitude=${TASHKENT_LAT}&longitude=${TASHKENT_LON}&current=temperature_2m,weather_code,is_day&timezone=Asia%2FTashkent`;

export function getWeatherInfo(code, isDay = 1) {
  const day = Boolean(isDay);
  if (code === 0) {
    return {
      label: day ? 'Ясно' : 'Ясная ночь',
      icon: day ? Sun : Moon,
    };
  }
  if (code === 1) {
    return {
      label: day ? 'Преимущественно ясно' : 'Малооблачно',
      icon: day ? CloudSun : CloudMoon,
    };
  }
  if (code === 2) {
    return {
      label: 'Переменная облачность',
      icon: day ? CloudSun : CloudMoon,
    };
  }
  if (code === 3) {
    return { label: 'Пасмурно', icon: Cloud };
  }
  if (code === 45 || code === 48) {
    return { label: 'Туман', icon: CloudFog };
  }
  if (code >= 51 && code <= 57) {
    return { label: 'Морось', icon: CloudDrizzle };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: 'Дождь', icon: CloudRain };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: 'Снег', icon: CloudSnow };
  }
  if (code >= 95 && code <= 99) {
    return { label: 'Гроза', icon: CloudLightning };
  }
  return { label: 'Облачно', icon: Cloud };
}

function readCachedWeather() {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.temperature === 'number' &&
      typeof parsed.weatherCode === 'number'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedWeather(payload) {
  try {
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function useWeather() {
  const [weather, setWeather] = useState(() => readCachedWeather());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchWeather = useCallback(async (signal) => {
    setLoading(true);
    try {
      const response = await fetch(WEATHER_API_URL, { signal });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      const current = data?.current;
      if (!current || typeof current.temperature_2m !== 'number') {
        throw new Error('Некорректный ответ сервиса погоды');
      }

      const payload = {
        temperature: Math.round(current.temperature_2m * 10) / 10,
        weatherCode: Number(current.weather_code ?? 3),
        isDay: Number(current.is_day ?? 1),
        updatedAt: new Date().toISOString(),
        city: 'Ташкент',
      };

      writeCachedWeather(payload);
      setWeather(payload);
      setError('');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setError(err?.message || 'Нет соединения с Open-Meteo');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function loadInitialWeather() {
      try {
        const response = await fetch(WEATHER_API_URL, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data = await response.json();
        const current = data?.current;
        if (!current || typeof current.temperature_2m !== 'number') {
          throw new Error('Некорректный ответ сервиса погоды');
        }
        if (cancelled) return;

        const payload = {
          temperature: Math.round(current.temperature_2m * 10) / 10,
          weatherCode: Number(current.weather_code ?? 3),
          isDay: Number(current.is_day ?? 1),
          updatedAt: new Date().toISOString(),
          city: 'Ташкент',
        };

        writeCachedWeather(payload);
        setWeather(payload);
        setError('');
      } catch (err) {
        if (cancelled || err?.name === 'AbortError') return;
        setError(err?.message || 'Нет соединения с Open-Meteo');
      }
    }

    loadInitialWeather();

    const intervalId = setInterval(() => {
      fetchWeather();
    }, REFRESH_INTERVAL_MS);

    return () => {
      cancelled = true;
      controller.abort();
      clearInterval(intervalId);
    };
  }, [fetchWeather]);

  const info = weather
    ? getWeatherInfo(weather.weatherCode, weather.isDay)
    : { label: 'Загрузка…', icon: Cloud };

  const updatedLabel = weather?.updatedAt
    ? new Date(weather.updatedAt).toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return {
    weather,
    loading,
    error,
    icon: info.icon,
    description: info.label,
    updatedLabel,
    refresh: () => fetchWeather(),
  };
}
