-- shops: 10 записей (файл создан автоматически: npm run db:dump)
INSERT INTO shops (id, name, descr, extra, misc) VALUES ('akray', 'Акрай, мастер меди', 'Лучшая медь Хоры. Акрай не торгуется, но не обманывает.', NULL, NULL);
INSERT INTO shops (id, name, descr, extra, misc) VALUES ('dmut', 'Дмут, торговец', 'Дмут говорит мало. Цены честные.', NULL, NULL);
INSERT INTO shops (id, name, descr, extra, misc) VALUES ('donhaesh', 'Кузница ДонХаэша', 'Горячий воздух и запах меди. ДонХаэш работает молча.', '{"when":{"$fn":"G => !F(''dh_gone'')"}}', NULL);
INSERT INTO shops (id, name, descr, extra, misc) VALUES ('evenmel', 'Соляной ряд', 'Соль, мясо свистунов и всё, что нужно охотнику.', NULL, NULL);
INSERT INTO shops (id, name, descr, extra, misc) VALUES ('korhaym', 'Корхеймский рынок', 'Шумный рынок на берегу озера. Торгуют все: олийцы, йорды, хатси. Здесь можно найти карту окрестностей.', NULL, NULL);
INSERT INTO shops (id, name, descr, extra, misc) VALUES ('makhasad', 'Орденский рынок', 'Орденцы продают снаряжение своим: оружие, броню и всё нужное в бою.', NULL, NULL);
INSERT INTO shops (id, name, descr, extra, misc) VALUES ('nitpas', 'Нитпас, охотник', 'Нитпас торгует с рук: стрелы, мясо, шкуры, простое оружие.', NULL, NULL);
INSERT INTO shops (id, name, descr, extra, misc) VALUES ('sham', 'Шам, торговец', 'У Шама самый большой прилавок в округе.', NULL, NULL);
INSERT INTO shops (id, name, descr, extra, misc) VALUES ('sokher', 'Диковинки Сохера', 'Олиец раскладывает товар из лесов Роткхима. Он улыбается каждому покупателю.', '{"when":{"$fn":"G => F(''sokher_here'')"}}', NULL);
INSERT INTO shops (id, name, descr, extra, misc) VALUES ('zovoti', 'ЗовОти, травница и ядовар', 'Череп на столе полон розоватого раствора.', NULL, NULL);
