'use strict';
// Русские подписи таблиц и полей. Чего нет здесь, показывается как есть (имя колонки).
window.LABELS = {
  groups: [
    ['Предметы и экономика', ['items', 'recipes', 'shops', 'trade', 'loot_tables']],
    ['Существа и персонажи', ['enemies', 'npc', 'companions', 'factions', 'skills']],
    ['Мир', ['locations', 'regions', 'encounters']],
    ['Правила боя', ['damage', 'resists', 'status']],
    ['Сюжет', ['quests', 'quest_sections', 'scenes', 'rewards', 'texts', 'check_skills']],
    ['Баланс', ['balance_packs']],
    ['Служебное', ['meta']],
  ],
  tables: {
    meta: 'Служебные данные', items: 'Предметы', enemies: 'Враги', enemy_loot: 'Добыча врагов',
    recipes: 'Рецепты', recipe_materials: 'Материалы рецептов', shops: 'Магазины', shop_stock: 'Товары магазинов',
    locations: 'Локации', location_shops: 'Магазины в локациях', encounters: 'Встречи', encounter_foes: 'Враги во встречах',
    npc: 'Персонажи', factions: 'Фракции', companions: 'Спутники', skills: 'Навыки и умения', regions: 'Регионы',
    loot_tables: 'Таблицы добычи', trade: 'Торговля', damage: 'Типы урона', resists: 'Сопротивления', status: 'Состояния',
    quests: 'Квесты', scenes: 'Сцены', rewards: 'Награды', texts: 'Тексты игры', check_skills: 'Навыки для проверок',
    quest_sections: 'Разделы схемы', quest_section_roots: 'Входы в разделы', scene_choices: 'Выборы в сценах',
    scene_combats: 'Бои в сценах', scene_combat_foes: 'Враги в боях сцен',
    balance_packs: 'Пакеты баланса', balance_overrides: 'Правки пакетов',
  },
  cols: {
    id: 'id', kind: 'Тип', subkind: 'Подтип', name: 'Название', descr: 'Описание', price: 'Цена', weight: 'Вес', dur: 'Прочность',
    atk: 'Бонус атаки', dice_n: 'Кубов', dice_d: 'Грани', dice_b: 'Бонус урона', dmg_type: 'Тип урона', light: 'Лёгкое',
    twoh: 'Двуручное', ranged: 'Дальнее', ammo: 'Боеприпас', is_unique: 'Уникальное', poison: 'Яд',
    armor_class: 'Класс брони', defense: 'Защита', dry: 'Сухость', slot: 'Слот', warm: 'Тепло', res: 'Сопротивления',
    comb: 'Горючесть', dish: 'Блюдо', shelf_f: 'Хранение (свеж.)', shelf_r: 'Хранение', use: 'Эффект', extra: 'Доп. поля', misc: 'Прочее',
    hp: 'HP', hp_b: 'HP бонус', kd: 'КД', kd_b: 'КД бонус', nat_atk: 'Ест. атака', dmg_n: 'Кубов урона', dmg_d: 'Грани урона',
    dmg_b: 'Бонус урона', str: 'Сила', dex: 'Ловкость', endurance: 'Выносливость', per: 'Восприятие', intel: 'Интеллект',
    spi: 'Дух', cha: 'Харизма', xp: 'Опыт', cu_min: 'Медь от', cu_max: 'Медь до', fly: 'Летает', human: 'Разумный',
    leader: 'Лидер', gear: 'Снаряжение', inv: 'Инвентарь', type: 'Тип', skill: 'Навык', grp: 'Группа', level: 'Уровень',
    need_int: 'Нужен интеллект', qty: 'Кол-во', out_item: 'Результат', tool: 'Инструмент', info: 'Инфо', is_open: 'Открыта',
    closed: 'Текст «закрыто»', x: 'X', y: 'Y', danger: 'Опасность', region: 'Регион', terrain: 'Местность', rest: 'Отдых',
    smith: 'Кузница', stash: 'Тайник', virtual: 'Виртуальная', wild: 'Дикая', forage: 'Сбор', hunt: 'Охота', ord: 'Порядок',
    t: 'Текст', role: 'Роль', data: 'Данные', quest_id: 'Квест', title: 'Заголовок', loc: 'Место', text: 'Текст', len: 'Длина',
    mark: 'Метка', chap: 'Глава', nxt: 'Далее', fnt: 'Текст кодом', fnti: 'Заголовок кодом', section: 'Раздел', is_new: 'Новая',
    pos_x: 'Блок X', pos_y: 'Блок Y', scene_id: 'Сцена', amount: 'Сумма', expr: 'Выражение', src_file: 'Файл', src_line: 'Строка',
    src: 'Исходник', file: 'Файл', fn: 'Функция', enemy_id: 'Враг', item_id: 'Предмет', chance: 'Шанс', qty_min: 'Мин.',
    qty_max: 'Макс.', pos: '№', recipe_id: 'Рецепт', shop_id: 'Магазин', location_id: 'Локация', encounter_id: 'Встреча',
    key: 'Ключ', value: 'Значение', created: 'Создан', pack_id: 'Пакет', entity: 'Таблица', entity_id: 'Запись', field: 'Поле',
    go: 'Ведёт в', ck_skill: 'Проверка: навык', ck_dc: 'Сложность', ck_ok: 'Успех →', ck_fail: 'Провал →', cost: 'Цена',
    once: 'Один раз', has_cond: 'Условие в коде', has_act: 'Действие в коде', win: 'Победа →', lose: 'Поражение →',
    flee: 'Бегство →', spare: 'Пощадить →', section_id: 'Раздел', hook: 'Как выглядит вход',
  },
  // Колонки, которые показываются в таблице по умолчанию (остальные — в «Колонки»).
  defaultCols: {
    items: ['id', 'kind', 'name', 'price', 'weight', 'atk', 'dice_n', 'dice_d', 'dice_b', 'defense'],
    enemies: ['id', 'name', 'hp', 'kd', 'atk', 'dmg_n', 'dmg_d', 'dmg_b', 'xp'],
    recipes: ['id', 'type', 'name', 'skill', 'level', 'out_item', 'qty', 'price'],
    locations: ['id', 'name', 'kind', 'region', 'danger', 'is_open'],
    scenes: ['id', 'quest_id', 'title', 'loc', 'chap'],
    texts: ['id', 'file', 'fn', 'text'],
    rewards: ['id', 'quest_id', 'scene_id', 'kind', 'item_id', 'amount'],
  },
  longText: new Set(['descr', 'text', 't', 'info', 'closed', 'src', 'value']),
};

// Разделы вкладки «База»: кнопки вверху, как в старой БЗ. Предметы разбиты по виду (kind).
window.LABELS.views = [
  ['Предметы', [
    { key: 'weapon', table: 'items', where: { kind: 'weapon' }, label: 'Оружие', cols: ['id', 'name', '$dice', 'atk', 'dmg_type', 'price', 'weight', '$flags'],
      note: 'Урон — кубы оружия (кубов × грани + бонус). Атака прибавляется к броску попадания.' },
    { key: 'armor', table: 'items', where: { kind: 'armor' }, label: 'Броня', cols: ['id', 'name', 'slot', 'armor_class', 'defense', 'warm', 'dry', 'price', 'weight', '$flags'] },
    { key: 'consumable', table: 'items', where: { kind: 'consumable' }, label: 'Расходники', cols: ['id', 'name', 'subkind', 'use', 'shelf_f', 'shelf_r', 'price', 'weight', '$flags'] },
    { key: 'material', table: 'items', where: { kind: 'material' }, label: 'Материалы', cols: ['id', 'name', 'subkind', 'comb', 'price', 'weight', 'descr'] },
  ]],
  ['Существа', [
    { key: 'enemies', table: 'enemies', label: 'Противники', cols: ['id', 'name', '$kind', 'hp', 'kd', '$hit', 'xp', '$copper', '$flags'],
      note: 'HP, КД и атака — итоговые значения. Бонусы (HP бонус, КД бонус) — осознанные исключения. Добыча — в карточке противника.' },
    { key: 'npc', table: 'npc', label: 'NPC' },
    { key: 'companions', table: 'companions', label: 'Компаньоны' },
    { key: 'factions', table: 'factions', label: 'Фракции' },
  ]],
  ['Мир', [
    { key: 'locations', table: 'locations', label: 'Локации' },
    { key: 'regions', table: 'regions', label: 'Регионы и погода' },
    { key: 'encounters', table: 'encounters', label: 'Энкаунтеры', cols: ['id', 'type', 'region', 'ord', 't'] },
    { key: 'loot_tables', table: 'loot_tables', label: 'Лут-таблицы' },
  ]],
  ['Экономика', [
    { key: 'shops', table: 'shops', label: 'Магазины' },
    { key: 'trade', table: 'trade', label: 'Правила цен' },
    { key: 'recipes', table: 'recipes', label: 'Крафт' },
    { key: 'rewards', table: 'rewards', label: 'Награды' },
  ]],
  ['Бой и состояния', [
    { key: 'damage', table: 'damage', label: 'Типы урона' },
    { key: 'resists', table: 'resists', label: 'Резисты врагов' },
    { key: 'status', table: 'status', label: 'Эффекты и статусы' },
  ]],
  ['Навыки', [
    { key: 'skills', table: 'skills', label: 'Навыки' },
    { key: 'check_skills', table: 'check_skills', label: 'Для проверок' },
  ]],
  ['Сюжет и тексты', [
    { key: 'quests', table: 'quests', label: 'Квесты' },
    { key: 'scenes', table: 'scenes', label: 'Сцены' },
    { key: 'quest_sections', table: 'quest_sections', label: 'Разделы схемы' },
    { key: 'texts', table: 'texts', label: 'Вне сюжета' },
  ]],
  ['Служебное', [
    { key: 'meta', table: 'meta', label: 'Meta' },
  ]],
];

// Блоки полей в карточке. Поля, которых нет в списке, уходят в «Другие поля» (свёрнуто).
window.LABELS.sections = {
  weapon: [['Основное', ['id', 'name', 'kind', 'subkind', 'descr']], ['Бой', ['dice_n', 'dice_d', 'dice_b', 'atk', 'dmg_type', 'dur']],
    ['Свойства', ['light', 'twoh', 'ranged', 'ammo', 'poison', 'is_unique']], ['Цена и вес', ['price', 'weight']]],
  armor: [['Основное', ['id', 'name', 'kind', 'subkind', 'descr']], ['Защита', ['slot', 'armor_class', 'defense', 'warm', 'dry', 'res', 'dur']],
    ['Свойства', ['is_unique']], ['Цена и вес', ['price', 'weight']]],
  consumable: [['Основное', ['id', 'name', 'kind', 'subkind', 'descr']], ['Действие', ['use', 'dish', 'shelf_f', 'shelf_r', 'poison']],
    ['Свойства', ['is_unique']], ['Цена и вес', ['price', 'weight']]],
  material: [['Основное', ['id', 'name', 'kind', 'subkind', 'descr']], ['Свойства', ['comb', 'is_unique']], ['Цена и вес', ['price', 'weight']]],
  enemies: [['Основное', ['id', 'name']], ['Бой', ['hp', 'hp_b', 'kd', 'kd_b', 'atk', 'nat_atk', 'dmg_n', 'dmg_d', 'dmg_b', 'dmg_type']],
    ['Характеристики', ['str', 'dex', 'endurance', 'per', 'intel', 'spi', 'cha']],
    ['Свойства', ['human', 'leader', 'ranged', 'light', 'is_unique', 'fly']], ['Награда', ['xp', 'cu_min', 'cu_max']],
    ['Снаряжение', ['gear', 'inv']]],
  locations: [['Основное', ['id', 'name', 'kind', 'region', 'terrain', 'danger', 'descr', 'info']],
    ['Доступ', ['is_open', 'closed']], ['На карте', ['x', 'y']], ['Что есть', ['rest', 'smith', 'stash', 'virtual', 'wild', 'forage', 'hunt']]],
  recipes: [['Основное', ['id', 'name', 'type', 'grp']], ['Навык', ['skill', 'level', 'need_int', 'tool']], ['Результат', ['out_item', 'qty', 'price']]],
  scenes: [['Основное', ['id', 'title', 'quest_id', 'chap', 'section', 'loc']], ['Текст', ['text']], ['Переходы', ['nxt']],
    ['Служебное', ['len', 'mark', 'fnt', 'fnti', 'is_new', 'pos_x', 'pos_y']]],
  rewards: [['Основное', ['id', 'quest_id', 'scene_id', 'kind', 'item_id', 'amount']], ['Откуда в коде', ['expr', 'src_file', 'src_line', 'src']]],
};
