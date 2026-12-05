# shadowsrotkhim_studio

Studio для игры «Тени Роткхима»: База, Баланс и Квесты как вкладки одного приложения поверх общей SQL-базы.

## Структура

```
db/
  schema.sql          структура таблиц (SQL)
  seed/*.sql          данные, по файлу на таблицу (SQL)
  migrations/         изменения структуры по номерам (на будущее)
  source/             исходная БЗ (rotkhim_bz_all.json), только для справки
tools/                сборка базы, импорт/экспорт, проверки
build/                собранная rotkhim.db (в git не попадает)
```

Источник правды — `db/schema.sql` + `db/seed/*.sql`. Файл `build/rotkhim.db` из них собирается.

## Команды

Нужны Node.js LTS и один раз `npm install`.

| Команда | Что делает |
|---|---|
| `npm run db:build` | schema.sql + seed → `build/rotkhim.db` |
| `npm run db:verify` | проверка, что JSON → SQL → JSON ничего не теряет |
| `npm run db:check` | отчёт о битых ссылках (id, которых нет в таблицах) |
| `npm run db:dump` | база → seed-SQL (после правок через Studio) |
| `npm run db:export` | база → JSON в формате БЗ |
| `npm run db:import` | разовая миграция JSON → seed (перезаписывает db/seed) |
