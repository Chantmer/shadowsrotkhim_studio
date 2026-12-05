-- trade: 6 записей (файл создан автоматически: npm run db:dump)
INSERT INTO trade (id, type, name, descr, data) VALUES ('quality_0', 'quality', 'ужасное', NULL, '{"atk":-1,"c":"r","def":-1,"dur":0.5,"p":0.4,"w":5}');
INSERT INTO trade (id, type, name, descr, data) VALUES ('quality_1', 'quality', 'плохое', NULL, '{"atk":0,"c":"y","def":0,"dur":0.75,"p":0.7,"w":35}');
INSERT INTO trade (id, type, name, descr, data) VALUES ('quality_2', 'quality', 'среднее', NULL, '{"atk":0,"c":"","def":0,"dur":1,"p":1,"w":40}');
INSERT INTO trade (id, type, name, descr, data) VALUES ('quality_3', 'quality', 'хорошее', NULL, '{"atk":0,"c":"g","def":0,"dur":1.25,"p":1.6,"w":15}');
INSERT INTO trade (id, type, name, descr, data) VALUES ('quality_4', 'quality', 'отличное', NULL, '{"atk":1,"c":"g","def":1,"dur":1.5,"p":2.5,"w":5}');
INSERT INTO trade (id, type, name, descr, data) VALUES ('rules', 'rule', NULL, NULL, '{"buyFriendMul":0.9,"buyFriendRep":6,"buyHostileMul":1.3,"buyHostileRep":-5,"haggleCool":5,"haggleMax":12,"haggleMin":8,"restockDays":5,"sellBase":0.5,"sellFriend":0.6,"sellFriendRep":5,"thriftMul":0.9}');
