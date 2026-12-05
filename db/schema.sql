-- ============================================================================
--  Тени Роткхима — схема базы данных (версия 2)
--  Источник правды: БЗ (rotkhim_bz_all.json), импортирована как есть.
--
--  Правила:
--   * id у всех записей строковые и стабильные (boget_bow), как в БЗ.
--   * Колонка misc / data хранит поля, для которых пока нет своей колонки
--     (JSON-объект). Так импорт ничего не теряет; со временем поля
--     переезжают из misc в настоящие колонки через миграции.
--   * Ссылки на предметы/врагов намеренно БЕЗ жёстких FOREIGN KEY: в данных
--     есть «висячие» ссылки, их показывает `npm run db:check`.
--   * Урон: dice_n × d(dice_d) + dice_b  (в игре это массив [N, D, B]).
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------- служебное
CREATE TABLE meta (
  key   TEXT PRIMARY KEY,
  value TEXT
);

-- ------------------------------------------------------------------ предметы
-- Оружие, броня, расходники и материалы в одной таблице. kind решает, какие
-- колонки заполнены.
CREATE TABLE items (
  id          TEXT PRIMARY KEY,
  kind        TEXT NOT NULL CHECK (kind IN ('weapon','armor','consumable','material')),
  subkind     TEXT,            -- у брони: armor / shield / trinket
  name        TEXT,
  descr       TEXT,
  price       INTEGER,
  weight      REAL,
  dur         INTEGER,         -- прочность
  -- оружие
  atk         INTEGER,
  dice_n      INTEGER,
  dice_d      INTEGER,
  dice_b      INTEGER,
  dmg_type    TEXT,
  light       INTEGER,
  twoh        INTEGER,
  ranged      INTEGER,
  ammo        INTEGER,
  is_unique   INTEGER,
  poison      INTEGER,
  -- броня
  armor_class TEXT,
  defense     INTEGER,
  dry         INTEGER,
  slot        TEXT,
  warm        INTEGER,
  res         TEXT,            -- JSON: сопротивления по типам урона
  -- расходники и материалы
  comb        INTEGER,
  dish        INTEGER,
  shelf_f     INTEGER,
  shelf_r     INTEGER,
  use         TEXT,            -- JSON: эффект применения
  extra       TEXT,            -- JSON
  misc        TEXT             -- JSON: прочие поля
);
CREATE INDEX idx_items_kind ON items(kind);

-- -------------------------------------------------------------------- враги
CREATE TABLE enemies (
  id         TEXT PRIMARY KEY,
  name       TEXT,
  hp         INTEGER,
  hp_b       INTEGER,
  kd         INTEGER,
  kd_b       INTEGER,
  atk        INTEGER,
  nat_atk    INTEGER,
  dmg_n      INTEGER,
  dmg_d      INTEGER,
  dmg_b      INTEGER,
  dmg_type   TEXT,
  str        INTEGER,
  dex        INTEGER,
  endurance  INTEGER,
  per        INTEGER,
  intel      INTEGER,
  spi        INTEGER,
  cha        INTEGER,
  xp         INTEGER,
  cu_min     INTEGER,
  cu_max     INTEGER,
  fly        INTEGER,
  ranged     INTEGER,
  human      INTEGER,
  light      INTEGER,
  leader     INTEGER,
  is_unique  INTEGER,
  gear       TEXT,            -- JSON: варианты снаряжения
  inv        TEXT,            -- JSON: варианты инвентаря
  extra      TEXT,            -- JSON
  misc       TEXT
);

CREATE TABLE enemy_loot (
  enemy_id TEXT NOT NULL REFERENCES enemies(id) ON DELETE CASCADE,
  pos      INTEGER NOT NULL,
  item_id  TEXT NOT NULL,
  chance   REAL,
  qty_min  INTEGER,
  qty_max  INTEGER,
  PRIMARY KEY (enemy_id, pos)
);

-- ------------------------------------------------------------------ рецепты
CREATE TABLE recipes (
  id        TEXT PRIMARY KEY,
  type      TEXT,
  name      TEXT,
  price     INTEGER,
  skill     TEXT,
  grp       TEXT,
  level     INTEGER,
  need_int  INTEGER,
  qty       INTEGER,
  out_item  TEXT,
  tool      TEXT,
  extra     TEXT,
  misc      TEXT
);

CREATE TABLE recipe_materials (
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  item_id   TEXT NOT NULL,
  qty       INTEGER NOT NULL,
  PRIMARY KEY (recipe_id, item_id)
);

-- ----------------------------------------------------------------- магазины
CREATE TABLE shops (
  id    TEXT PRIMARY KEY,
  name  TEXT,
  descr TEXT,
  extra TEXT,
  misc  TEXT
);

CREATE TABLE shop_stock (
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  pos     INTEGER NOT NULL,
  item_id TEXT NOT NULL,
  PRIMARY KEY (shop_id, pos)
);

-- ---------------------------------------------------------- локации и мир
CREATE TABLE locations (
  id      TEXT PRIMARY KEY,
  name    TEXT,
  kind    TEXT,
  descr   TEXT,
  info    TEXT,
  is_open INTEGER,
  closed  TEXT,               -- текст, пока место закрыто
  x       INTEGER,
  y       INTEGER,
  danger  INTEGER,
  region  TEXT,
  terrain TEXT,
  rest    INTEGER,
  smith   INTEGER,
  stash   INTEGER,
  virtual INTEGER,
  wild    INTEGER,
  forage  TEXT,               -- JSON
  hunt    TEXT,               -- JSON
  extra   TEXT,
  misc    TEXT
);

CREATE TABLE location_shops (
  location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  pos         INTEGER NOT NULL,
  shop_id     TEXT NOT NULL,
  PRIMARY KEY (location_id, pos)
);

CREATE TABLE encounters (
  id     TEXT PRIMARY KEY,
  type   TEXT,
  region TEXT,
  ord    INTEGER,
  t      TEXT,
  extra  TEXT,
  misc   TEXT
);

CREATE TABLE encounter_foes (
  encounter_id TEXT NOT NULL REFERENCES encounters(id) ON DELETE CASCADE,
  pos          INTEGER NOT NULL,
  enemy_id     TEXT NOT NULL,
  PRIMARY KEY (encounter_id, pos)
);

-- ------------------------------------------------ персонажи (пока без деталей)
CREATE TABLE npc (
  id    TEXT PRIMARY KEY,
  name  TEXT,
  role  TEXT,
  descr TEXT,
  extra TEXT,                 -- JSON; внутри встречаются JS-функции ($fn)
  misc  TEXT
);

CREATE TABLE factions (
  id   TEXT PRIMARY KEY,
  name TEXT,
  misc TEXT
);

-- Разнородные таблицы: общие поля вынесены, остальное в data (JSON).
-- Будут разбиты на типизированные таблицы следующим шагом.
CREATE TABLE companions (id TEXT PRIMARY KEY, type TEXT, name TEXT, descr TEXT, data TEXT);
CREATE TABLE skills     (id TEXT PRIMARY KEY, type TEXT, name TEXT, descr TEXT, data TEXT);
CREATE TABLE regions    (id TEXT PRIMARY KEY, type TEXT, name TEXT, descr TEXT, data TEXT);
CREATE TABLE loot_tables(id TEXT PRIMARY KEY, type TEXT, name TEXT, descr TEXT, data TEXT);
CREATE TABLE trade      (id TEXT PRIMARY KEY, type TEXT, name TEXT, descr TEXT, data TEXT);
CREATE TABLE damage     (id TEXT PRIMARY KEY, type TEXT, name TEXT, descr TEXT, data TEXT);
CREATE TABLE resists    (id TEXT PRIMARY KEY, type TEXT, name TEXT, descr TEXT, data TEXT);
CREATE TABLE status     (id TEXT PRIMARY KEY, type TEXT, name TEXT, descr TEXT, data TEXT);

-- ---------------------------------------------------------- сюжет и квесты
CREATE TABLE quests (
  id   TEXT PRIMARY KEY,      -- q01, q02, ... (в БЗ квесты были только строкой-названием)
  name TEXT NOT NULL UNIQUE,
  ord  INTEGER
);

CREATE TABLE scenes (
  id       TEXT PRIMARY KEY,
  quest_id TEXT REFERENCES quests(id),
  title    TEXT,
  loc      TEXT,
  text     TEXT,
  len      INTEGER,
  mark     TEXT,
  -- граф квестов (версия 2)
  chap     INTEGER,             -- глава
  nxt      TEXT,                -- «Далее», если выборов нет
  fnt      INTEGER,             -- 1: текст собирается кодом игры
  fnti     INTEGER,             -- 1: заголовок собирается кодом игры
  section  TEXT,               -- раздел схемы для сцен, созданных в Studio
  is_new   INTEGER,             -- 1: сцена создана в Studio, в игре её ещё нет
  pos_x    REAL,                -- ручное положение блока на схеме
  pos_y    REAL
);
CREATE INDEX idx_scenes_quest ON scenes(quest_id);

CREATE TABLE rewards (
  id       TEXT PRIMARY KEY,
  quest_id TEXT REFERENCES quests(id),
  scene_id TEXT,
  kind     TEXT,
  item_id  TEXT,
  amount   INTEGER,
  expr     INTEGER,
  src_file TEXT,
  src_line INTEGER,
  src      TEXT
);
CREATE INDEX idx_rewards_quest ON rewards(quest_id);

CREATE TABLE texts (
  id   TEXT PRIMARY KEY,
  file TEXT,
  fn   TEXT,
  text TEXT,
  mark TEXT
);

-- ----------------------------------------------------- граф квестов (версия 2)
-- Разделы схемы: глава основной линии или побочное задание.
CREATE TABLE quest_sections (
  id    TEXT PRIMARY KEY,        -- m1, w1, bh, ...
  title TEXT NOT NULL,
  kind  TEXT NOT NULL CHECK (kind IN ('main','side')),
  loc   TEXT,                    -- где начинается (текст)
  descr TEXT,
  ord   INTEGER
);

-- Входы в раздел: с каких сцен начинается ветка.
CREATE TABLE quest_section_roots (
  section_id TEXT NOT NULL REFERENCES quest_sections(id) ON DELETE CASCADE,
  pos        INTEGER NOT NULL,
  scene_id   TEXT NOT NULL,
  hook       TEXT,               -- как вход выглядит в игре: «Вас зовёт Ратс»
  PRIMARY KEY (section_id, pos)
);

-- Выборы в сцене. Обычный переход: go. Проверка навыка: ck_* (успех/провал).
-- Цели переходов без FOREIGN KEY: бывают служебные (@hub, @bg, @arrive).
CREATE TABLE scene_choices (
  scene_id TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
  pos      INTEGER NOT NULL,
  text     TEXT,
  go       TEXT,
  ck_skill TEXT,
  ck_dc    INTEGER,
  ck_ok    TEXT,
  ck_fail  TEXT,
  cost     INTEGER,              -- цена в меди
  once     INTEGER,              -- 1: выбор пропадает после использования
  has_cond INTEGER,              -- 1: условие появления задано кодом игры
  has_act  INTEGER,              -- 1: при выборе выполняется код игры
  PRIMARY KEY (scene_id, pos)
);

CREATE TABLE scene_combats (
  scene_id TEXT PRIMARY KEY REFERENCES scenes(id) ON DELETE CASCADE,
  win      TEXT,
  lose     TEXT,
  flee     TEXT,
  spare    TEXT
);

CREATE TABLE scene_combat_foes (
  scene_id TEXT NOT NULL REFERENCES scene_combats(scene_id) ON DELETE CASCADE,
  pos      INTEGER NOT NULL,
  enemy_id TEXT NOT NULL,
  PRIMARY KEY (scene_id, pos)
);

-- Навыки и характеристики, по которым бывают проверки в сценах.
CREATE TABLE check_skills (
  name TEXT PRIMARY KEY,
  ord  INTEGER
);

-- ------------------------------------------------------------------ баланс
-- Эксперименты Баланса не трогают базовые данные: это слой поверх них.
CREATE TABLE balance_packs (
  id      TEXT PRIMARY KEY,
  name    TEXT NOT NULL,
  created TEXT
);

CREATE TABLE balance_overrides (
  pack_id   TEXT NOT NULL REFERENCES balance_packs(id) ON DELETE CASCADE,
  entity    TEXT NOT NULL,    -- имя таблицы: items, enemies, ...
  entity_id TEXT NOT NULL,
  field     TEXT NOT NULL,    -- имя колонки
  value     TEXT,             -- JSON-значение
  PRIMARY KEY (pack_id, entity, entity_id, field)
);
