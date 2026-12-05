'use strict';
// Описание того, как таблицы БЗ (JSON) ложатся в SQL-таблицы и обратно.
//
//  jsonName   — имя таблицы в rotkhim_bz_all.json
//  table      — имя SQL-таблицы
//  map        — поле JSON -> колонка SQL (скаляры)
//  json       — поле JSON (строка с JSON внутри) -> колонка SQL (хранится как JSON-текст)
//  children   — списки, которые выносятся в связующие таблицы
//  miscCol    — куда падают все прочие поля (ничего не теряется)

const GENERIC = { type: 'type', n: 'name', d: 'descr' };

const ITEM_MAP = {
  n: 'name', d: 'descr', p: 'price', w: 'weight', dur: 'dur',
  atk: 'atk', diceN: 'dice_n', diceD: 'dice_d', diceB: 'dice_b', dt: 'dmg_type',
  light: 'light', twoh: 'twoh', ranged: 'ranged', ammo: 'ammo', unique: 'is_unique', poison: 'poison',
  cls: 'armor_class', def: 'defense', dry: 'dry', slot: 'slot', warm: 'warm', k: 'subkind',
  comb: 'comb', dish: 'dish', shelfF: 'shelf_f', shelfR: 'shelf_r',
};
const ITEM_JSON = { res: 'res', use: 'use', extra: 'extra' };

const ITEM_SOURCES = [
  { jsonName: 'weapons', kind: 'weapon' },
  { jsonName: 'armor', kind: 'armor' },
  { jsonName: 'consumables', kind: 'consumable' },
  { jsonName: 'materials', kind: 'material' },
];

const TABLES = [
  {
    table: 'items', sources: ITEM_SOURCES, map: ITEM_MAP, json: ITEM_JSON, miscCol: 'misc',
  },
  {
    table: 'enemies', jsonName: 'enemies', miscCol: 'misc',
    map: {
      n: 'name', hp: 'hp', hpB: 'hp_b', kd: 'kd', kdB: 'kd_b', atk: 'atk', natAtk: 'nat_atk',
      dmgN: 'dmg_n', dmgD: 'dmg_d', dmgB: 'dmg_b', dt: 'dmg_type',
      str: 'str', dex: 'dex', end: 'endurance', per: 'per', int: 'intel', spi: 'spi', cha: 'cha',
      xp: 'xp', cuMin: 'cu_min', cuMax: 'cu_max', fly: 'fly', ranged: 'ranged', human: 'human',
      light: 'light', leader: 'leader', unique: 'is_unique',
    },
    json: { gear: 'gear', inv: 'inv', extra: 'extra' },
    children: [{
      field: 'loot', table: 'enemy_loot', parentCol: 'enemy_id', posCol: 'pos',
      // [item, chance, min, max]
      toRow: (a) => {
        if (!Array.isArray(a) || a.length !== 4) throw new Error('enemy loot: ожидался массив из 4 элементов: ' + JSON.stringify(a));
        return { item_id: a[0], chance: a[1], qty_min: a[2], qty_max: a[3] };
      },
      fromRow: (r) => [r.item_id, r.chance, r.qty_min, r.qty_max],
    }],
  },
  {
    table: 'recipes', jsonName: 'recipes', miscCol: 'misc',
    map: {
      type: 'type', n: 'name', p: 'price', sk: 'skill', g: 'grp', lv: 'level', int: 'need_int',
      qty: 'qty', out: 'out_item', tool: 'tool',
    },
    json: { extra: 'extra' },
    mapChildren: [{ // mats: {item: qty}
      field: 'mats', table: 'recipe_materials', parentCol: 'recipe_id', keyCol: 'item_id', valCol: 'qty',
    }],
  },
  {
    table: 'shops', jsonName: 'shops', miscCol: 'misc',
    map: { n: 'name', d: 'descr' }, json: { extra: 'extra' },
    children: [{
      field: 'stock', table: 'shop_stock', parentCol: 'shop_id', posCol: 'pos',
      toRow: (id) => ({ item_id: id }), fromRow: (r) => r.item_id,
    }],
  },
  {
    table: 'locations', jsonName: 'locations', miscCol: 'misc',
    map: {
      n: 'name', kind: 'kind', d: 'descr', info: 'info', open: 'is_open', closed: 'closed',
      x: 'x', y: 'y', danger: 'danger', region: 'region', terrain: 'terrain',
      rest: 'rest', smith: 'smith', stash: 'stash', virtual: 'virtual', wild: 'wild',
    },
    json: { forage: 'forage', hunt: 'hunt', extra: 'extra' },
    children: [{
      field: 'shops', table: 'location_shops', parentCol: 'location_id', posCol: 'pos',
      toRow: (id) => ({ shop_id: id }), fromRow: (r) => r.shop_id,
    }],
  },
  {
    table: 'encounters', jsonName: 'encounters', miscCol: 'misc',
    map: { type: 'type', region: 'region', order: 'ord', t: 't' },
    json: { extra: 'extra' },
    children: [{
      field: 'foes', table: 'encounter_foes', parentCol: 'encounter_id', posCol: 'pos',
      toRow: (id) => ({ enemy_id: id }), fromRow: (r) => r.enemy_id,
    }],
  },
  {
    table: 'npc', jsonName: 'npc', miscCol: 'misc',
    map: { n: 'name', role: 'role', d: 'descr' }, json: { extra: 'extra' },
  },
  { table: 'factions', jsonName: 'factions', miscCol: 'misc', map: { n: 'name' } },

  { table: 'companions', jsonName: 'companions', miscCol: 'data', map: GENERIC },
  { table: 'skills', jsonName: 'skills', miscCol: 'data', map: GENERIC },
  { table: 'regions', jsonName: 'regions', miscCol: 'data', map: GENERIC },
  { table: 'loot_tables', jsonName: 'loot', miscCol: 'data', map: GENERIC },
  { table: 'trade', jsonName: 'trade', miscCol: 'data', map: GENERIC },
  { table: 'damage', jsonName: 'damage', miscCol: 'data', map: GENERIC },
  { table: 'resists', jsonName: 'resists', miscCol: 'data', map: GENERIC },
  { table: 'status', jsonName: 'status', miscCol: 'data', map: GENERIC },

  // сюжет: quest_id вычисляется из названия квеста, см. importer.js
  {
    table: 'scenes', jsonName: 'scenes', miscCol: null, questField: 'q',
    map: { ttl: 'title', loc: 'loc', tx: 'text', len: 'len', mark: 'mark' },
  },
  {
    table: 'rewards', jsonName: 'rewards', miscCol: null, questField: 'quest',
    map: {
      scene: 'scene_id', kind: 'kind', item: 'item_id', amount: 'amount', expr: 'expr',
      file: 'src_file', line: 'src_line', src: 'src',
    },
  },
  { table: 'texts', jsonName: 'texts', miscCol: null, map: { f: 'file', fn: 'fn', tx: 'text', mark: 'mark' } },
];

// порядок вставки/выгрузки: родители раньше детей
const SEED_ORDER = [
  'meta', 'items', 'enemies', 'enemy_loot', 'recipes', 'recipe_materials', 'shops', 'shop_stock',
  'locations', 'location_shops', 'encounters', 'encounter_foes', 'npc', 'factions',
  'companions', 'skills', 'regions', 'loot_tables', 'trade', 'damage', 'resists', 'status',
  'quests', 'scenes', 'rewards', 'texts',
  'check_skills', 'quest_sections', 'quest_section_roots', 'scene_choices', 'scene_combats', 'scene_combat_foes',
  'balance_packs', 'balance_overrides',
];

module.exports = { TABLES, SEED_ORDER };
