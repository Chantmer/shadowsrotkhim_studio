'use strict';
// Отчёт о «висячих» ссылках: id, на которые ссылаются, но которых нет в таблицах.  npm run db:check
const path = require('path');
const Database = require('better-sqlite3');
const { ROOT } = require('./lib/sql');
const db = new Database(process.argv[2] || path.join(ROOT, 'build', 'rotkhim.db'), { readonly: true });

const checks = [
  ['enemy_loot.item_id → items', 'SELECT DISTINCT item_id v, enemy_id src FROM enemy_loot', 'items'],
  ['recipe_materials.item_id → items', 'SELECT DISTINCT item_id v, recipe_id src FROM recipe_materials', 'items'],
  ['recipes.out_item → items', 'SELECT DISTINCT out_item v, id src FROM recipes WHERE out_item IS NOT NULL', 'items'],
  ['shop_stock.item_id → items', 'SELECT DISTINCT item_id v, shop_id src FROM shop_stock', 'items'],
  ['rewards.item_id → items', 'SELECT DISTINCT item_id v, id src FROM rewards WHERE item_id IS NOT NULL', 'items'],
  ['encounter_foes.enemy_id → enemies', 'SELECT DISTINCT enemy_id v, encounter_id src FROM encounter_foes', 'enemies'],
  ['location_shops.shop_id → shops', 'SELECT DISTINCT shop_id v, location_id src FROM location_shops', 'shops'],
  ['scenes.loc → locations', "SELECT DISTINCT loc v, id src FROM scenes WHERE loc IS NOT NULL AND loc<>''", 'locations'],
  ['rewards.scene_id → scenes', 'SELECT DISTINCT scene_id v, id src FROM rewards WHERE scene_id IS NOT NULL', 'scenes'],
];
let bad = 0;
for (const [label, sql, target] of checks) {
  const ids = new Set(db.prepare(`SELECT id FROM ${target}`).all().map((r) => r.id));
  const miss = new Map();
  for (const r of db.prepare(sql).all()) if (!ids.has(r.v)) (miss.get(r.v) || miss.set(r.v, []).get(r.v)).push(r.src);
  console.log(`${miss.size ? '✗' : '✓'} ${label}${miss.size ? `: нет в таблице ${miss.size} шт.` : ''}`);
  for (const [v, s] of [...miss].slice(0, 8)) console.log(`     ${v}   (используется в: ${s.slice(0, 3).join(', ')}${s.length > 3 ? '…' : ''})`);
  if (miss.size > 8) console.log(`     … и ещё ${miss.size - 8}`);
  bad += miss.size;
}
console.log(bad ? `\nВсего битых ссылок: ${bad}` : '\nБитых ссылок нет');
