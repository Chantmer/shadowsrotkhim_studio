-- damage: 9 записей (файл создан автоматически: npm run db:dump)
INSERT INTO damage (id, type, name, descr, data) VALUES ('arm_heavy', 'arm', 'Тяжёлая', NULL, '{"sk":-2}');
INSERT INTO damage (id, type, name, descr, data) VALUES ('arm_light', 'arm', 'Лёгкая', NULL, '{"sk":2}');
INSERT INTO damage (id, type, name, descr, data) VALUES ('arm_medium', 'arm', 'Средняя', NULL, '{"sk":0}');
INSERT INTO damage (id, type, name, descr, data) VALUES ('dt_blunt', 'dt', 'дробящий', NULL, '{"c":"y","inf":0.04,"resN":"дробящий","resS":"удар"}');
INSERT INTO damage (id, type, name, descr, data) VALUES ('dt_cold', 'dt', 'холод', NULL, '{"c":"","inf":0,"resN":"","resS":""}');
INSERT INTO damage (id, type, name, descr, data) VALUES ('dt_fire', 'dt', 'огонь', NULL, '{"c":"r","inf":0.1,"resN":"","resS":""}');
INSERT INTO damage (id, type, name, descr, data) VALUES ('dt_pierce', 'dt', 'колющий', NULL, '{"c":"y","inf":0.18,"resN":"колющий","resS":"укол"}');
INSERT INTO damage (id, type, name, descr, data) VALUES ('dt_poison', 'dt', 'яд', NULL, '{"c":"g","inf":0.05,"resN":"","resS":""}');
INSERT INTO damage (id, type, name, descr, data) VALUES ('dt_slash', 'dt', 'режущий', NULL, '{"c":"y","inf":0.12,"resN":"режущий","resS":"порез"}');
