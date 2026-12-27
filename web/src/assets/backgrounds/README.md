# Фоны пейзажей NEXUS

Положите в эту папку локальные изображения для 3 тем (день и ночь):

- `mountains-day.jpg` / `mountains-night.jpg` — Горы
- `lake-day.jpg` / `lake-night.jpg` — Озеро
- `jungle-day.jpg` / `jungle-night.jpg` — Джунгли

Файлы подключаются автоматически через `import.meta.glob` в `web/src/config/landscapes.js`. Если какой-то файл ещё не добавлен, используется мягкий градиентный fallback в той же цветовой гамме без битых картинок.
