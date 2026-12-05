'use strict';
// Ссылки между таблицами и проверка «висячих» id. Без привязки к драйверу SQLite.

// Колонки, которые ссылаются на другие таблицы (для подсказок в Studio и проверок).
const REFS = {
  enemy_loot: { item_id: 'items', enemy_id: 'enemies' },
  recipes: { out_item: 'items' },
  recipe_materials: { item_id: 'items', recipe_id: 'recipes' },
  shop_stock: { item_id: 'items', shop_id: 'shops' },
  location_shops: { shop_id: 'shops', location_id: 'locations' },
  encounter_foes: { enemy_id: 'enemies', encounter_id: 'encounters' },
  scenes: { loc: 'locations', quest_id: 'quests', section: 'quest_sections' },
  rewards: { item_id: 'items', scene_id: 'scenes', quest_id: 'quests' },
  quest_section_roots: { scene_id: 'scenes', section_id: 'quest_sections' },
  scene_choices: { scene_id: 'scenes', go: 'scenes', ck_ok: 'scenes', ck_fail: 'scenes', ck_skill: 'check_skills' },
  scene_combats: { scene_id: 'scenes', win: 'scenes', lose: 'scenes', flee: 'scenes', spare: 'scenes' },
  scene_combat_foes: { enemy_id: 'enemies', scene_id: 'scenes' },
};

// Служебные цели переходов в сценах: не сцены, но и не ошибки.
const SPECIAL_TARGETS = new Set(['@hub', 'hub', '@bg', '@arrive', '(fn)']);

const CHECKS = [
  ['enemy_loot.item_id → items', 'SELECT DISTINCT item_id v, enemy_id src FROM enemy_loot', 'items'],
  ['recipe_materials.item_id → items', 'SELECT DISTINCT item_id v, recipe_id src FROM recipe_materials', 'items'],
  ['recipes.out_item → items', 'SELECT DISTINCT out_item v, id src FROM recipes WHERE out_item IS NOT NULL', 'items'],
  ['shop_stock.item_id → items', 'SELECT DISTINCT item_id v, shop_id src FROM shop_stock', 'items'],
  ['rewards.item_id → items', 'SELECT DISTINCT item_id v, id src FROM rewards WHERE item_id IS NOT NULL', 'items'],
  ['encounter_foes.enemy_id → enemies', 'SELECT DISTINCT enemy_id v, encounter_id src FROM encounter_foes', 'enemies'],
  ['location_shops.shop_id → shops', 'SELECT DISTINCT shop_id v, location_id src FROM location_shops', 'shops'],
  ['scenes.loc → locations', "SELECT DISTINCT loc v, id src FROM scenes WHERE loc IS NOT NULL AND loc<>''", 'locations'],
  ['rewards.scene_id → scenes', 'SELECT DISTINCT scene_id v, id src FROM rewards WHERE scene_id IS NOT NULL', 'scenes'],
  ['scene_combat_foes.enemy_id → enemies', 'SELECT DISTINCT enemy_id v, scene_id src FROM scene_combat_foes', 'enemies'],
  ['quest_section_roots.scene_id → scenes', 'SELECT DISTINCT scene_id v, section_id src FROM quest_section_roots', 'scenes'],
  ['переходы сцен → scenes', `SELECT v, src FROM (
      SELECT go v, scene_id src FROM scene_choices WHERE ck_skill IS NULL
      UNION SELECT ck_ok, scene_id FROM scene_choices UNION SELECT ck_fail, scene_id FROM scene_choices
      UNION SELECT win, scene_id FROM scene_combats UNION SELECT lose, scene_id FROM scene_combats
      UNION SELECT flee, scene_id FROM scene_combats UNION SELECT spare, scene_id FROM scene_combats
      UNION SELECT nxt, id FROM scenes) WHERE v IS NOT NULL AND v<>''`, 'scenes', SPECIAL_TARGETS],
];

// -> [{label, target, missing: [{id, usedIn: [...]}]}]
function runChecks(db) {
  const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((t) => t.name));
  const out = [];
  for (const [label, sql, target, skip] of CHECKS) {
    const needs = [target, ...[...sql.matchAll(/FROM (\w+)/g)].map((m) => m[1])];
    if (!needs.every((t) => tables.has(t))) continue;
    const ids = new Set(db.prepare(`SELECT id FROM ${target}`).all().map((r) => r.id));
    const miss = new Map();
    for (const r of db.prepare(sql).all()) {
      if (ids.has(r.v) || (skip && skip.has(r.v))) continue;
      if (!miss.has(r.v)) miss.set(r.v, []);
      miss.get(r.v).push(r.src);
    }
    out.push({ label, target, missing: [...miss].map(([id, usedIn]) => ({ id, usedIn })) });
  }
  return out;
}

module.exports = { REFS, SPECIAL_TARGETS, CHECKS, runChecks };
