-- Importação dos horários fornecidos em 21/12/2026.

-- Pode ser executado novamente sem duplicar os horários exatos.

-- Horários reais fornecidos pelo administrador; não define feriados/tarifas.

INSERT OR IGNORE INTO cities(name) VALUES ('Arez'),('Natal'),('São José de Mipibu');

INSERT OR IGNORE INTO companies(name) VALUES ('CJR'),('Barros / Litorânea');

INSERT INTO routes(company_id,origin_id,destination_id,name) SELECT c.id,o.id,d.id,'Arez → São José de Mipibu' FROM companies c,cities o,cities d WHERE c.name='Barros / Litorânea' AND o.name='Arez' AND d.name='São José de Mipibu' AND NOT EXISTS (SELECT 1 FROM routes r WHERE r.company_id=c.id AND r.origin_id=o.id AND r.destination_id=d.id);

INSERT INTO routes(company_id,origin_id,destination_id,name) SELECT c.id,o.id,d.id,'São José de Mipibu → Arez' FROM companies c,cities o,cities d WHERE c.name='Barros / Litorânea' AND o.name='São José de Mipibu' AND d.name='Arez' AND NOT EXISTS (SELECT 1 FROM routes r WHERE r.company_id=c.id AND r.origin_id=o.id AND r.destination_id=d.id);

INSERT INTO routes(company_id,origin_id,destination_id,name) SELECT c.id,o.id,d.id,'Arez → Natal' FROM companies c,cities o,cities d WHERE c.name='CJR' AND o.name='Arez' AND d.name='Natal' AND NOT EXISTS (SELECT 1 FROM routes r WHERE r.company_id=c.id AND r.origin_id=o.id AND r.destination_id=d.id);

INSERT INTO routes(company_id,origin_id,destination_id,name) SELECT c.id,o.id,d.id,'Arez → São José de Mipibu' FROM companies c,cities o,cities d WHERE c.name='CJR' AND o.name='Arez' AND d.name='São José de Mipibu' AND NOT EXISTS (SELECT 1 FROM routes r WHERE r.company_id=c.id AND r.origin_id=o.id AND r.destination_id=d.id);

INSERT INTO routes(company_id,origin_id,destination_id,name) SELECT c.id,o.id,d.id,'Natal → Arez' FROM companies c,cities o,cities d WHERE c.name='CJR' AND o.name='Natal' AND d.name='Arez' AND NOT EXISTS (SELECT 1 FROM routes r WHERE r.company_id=c.id AND r.origin_id=o.id AND r.destination_id=d.id);

INSERT INTO routes(company_id,origin_id,destination_id,name) SELECT c.id,o.id,d.id,'São José de Mipibu → Arez' FROM companies c,cities o,cities d WHERE c.name='CJR' AND o.name='São José de Mipibu' AND d.name='Arez' AND NOT EXISTS (SELECT 1 FROM routes r WHERE r.company_id=c.id AND r.origin_id=o.id AND r.destination_id=d.id);

WITH incoming(company,origin,destination,departure,day_type,notes) AS (VALUES
('CJR','Arez','Natal','04:50','uteis',''),
('CJR','Arez','Natal','05:50','uteis',''),
('CJR','Arez','Natal','08:50','uteis',''),
('CJR','Arez','Natal','10:00','uteis',''),
('CJR','Arez','Natal','13:00','uteis',''),
('CJR','Arez','Natal','14:30','uteis',''),
('CJR','Arez','Natal','04:50','sab',''),
('CJR','Arez','Natal','05:50','sab',''),
('CJR','Arez','Natal','08:50','sab',''),
('CJR','Arez','Natal','10:00','sab',''),
('CJR','Arez','Natal','13:00','sab',''),
('CJR','Arez','Natal','14:30','sab',''),
('CJR','Arez','São José de Mipibu','17:00','uteis','Viagem somente até São José de Mipibu.'),
('CJR','Arez','São José de Mipibu','17:00','sab','Viagem somente até São José de Mipibu.'),
('CJR','Natal','Arez','07:00','uteis',''),
('CJR','Natal','Arez','07:55','uteis',''),
('CJR','Natal','Arez','10:45','uteis',''),
('CJR','Natal','Arez','11:50','uteis',''),
('CJR','Natal','Arez','14:55','uteis',''),
('CJR','Natal','Arez','17:00','uteis',''),
('CJR','Natal','Arez','07:00','sab',''),
('CJR','Natal','Arez','07:55','sab',''),
('CJR','Natal','Arez','10:45','sab',''),
('CJR','Natal','Arez','11:50','sab',''),
('CJR','Natal','Arez','14:55','sab',''),
('CJR','Natal','Arez','17:00','sab',''),
('CJR','São José de Mipibu','Arez','08:00','uteis',''),
('CJR','São José de Mipibu','Arez','09:00','uteis',''),
('CJR','São José de Mipibu','Arez','12:00','uteis',''),
('CJR','São José de Mipibu','Arez','13:20','uteis',''),
('CJR','São José de Mipibu','Arez','16:10','uteis',''),
('CJR','São José de Mipibu','Arez','18:30','uteis',''),
('CJR','São José de Mipibu','Arez','08:00','sab',''),
('CJR','São José de Mipibu','Arez','09:00','sab',''),
('CJR','São José de Mipibu','Arez','12:00','sab',''),
('CJR','São José de Mipibu','Arez','13:20','sab',''),
('CJR','São José de Mipibu','Arez','16:10','sab',''),
('CJR','São José de Mipibu','Arez','18:30','sab',''),
('CJR','Arez','Natal','04:50','dom',''),
('CJR','Arez','Natal','13:45','dom',''),
('CJR','Arez','São José de Mipibu','08:50','dom','Viagem somente até São José de Mipibu.'),
('CJR','Natal','Arez','06:45','dom',''),
('CJR','Natal','Arez','15:15','dom',''),
('CJR','São José de Mipibu','Arez','07:50','dom',''),
('CJR','São José de Mipibu','Arez','16:30','dom',''),
('Barros / Litorânea','Arez','São José de Mipibu','04:30','uteis',''),
('Barros / Litorânea','Arez','São José de Mipibu','05:25','uteis',''),
('Barros / Litorânea','Arez','São José de Mipibu','08:10','uteis',''),
('Barros / Litorânea','Arez','São José de Mipibu','12:40','uteis',''),
('Barros / Litorânea','Arez','São José de Mipibu','16:10','uteis',''),
('Barros / Litorânea','Arez','São José de Mipibu','18:25','uteis',''),
('Barros / Litorânea','São José de Mipibu','Arez','07:15','uteis',''),
('Barros / Litorânea','São José de Mipibu','Arez','11:30','uteis',''),
('Barros / Litorânea','São José de Mipibu','Arez','15:10','uteis',''),
('Barros / Litorânea','São José de Mipibu','Arez','17:20','uteis',''),
('Barros / Litorânea','São José de Mipibu','Arez','19:25','uteis',''),
('Barros / Litorânea','Arez','São José de Mipibu','04:30','sab',''),
('Barros / Litorânea','Arez','São José de Mipibu','08:10','sab',''),
('Barros / Litorânea','Arez','São José de Mipibu','12:45','sab',''),
('Barros / Litorânea','São José de Mipibu','Arez','07:20','sab',''),
('Barros / Litorânea','São José de Mipibu','Arez','11:30','sab',''),
('Barros / Litorânea','São José de Mipibu','Arez','12:40','sab',''),
('Barros / Litorânea','São José de Mipibu','Arez','17:20','sab',''),
('Barros / Litorânea','Arez','São José de Mipibu','05:00','dom',''),
('Barros / Litorânea','Arez','São José de Mipibu','09:10','dom',''),
('Barros / Litorânea','Arez','São José de Mipibu','16:30','dom',''),
('Barros / Litorânea','São José de Mipibu','Arez','08:10','dom',''),
('Barros / Litorânea','São José de Mipibu','Arez','15:30','dom','')
), mapped AS (
 SELECT i.*,(SELECT r.id FROM routes r JOIN companies c ON c.id=r.company_id JOIN cities o ON o.id=r.origin_id JOIN cities d ON d.id=r.destination_id WHERE c.name=i.company AND o.name=i.origin AND d.name=i.destination ORDER BY r.active DESC,r.id LIMIT 1) route_id
 FROM incoming i
)
INSERT INTO schedules(route_id,departure,day_type,notes,status,active)
SELECT m.route_id,m.departure,m.day_type,m.notes,'programada',1 FROM mapped m
WHERE m.route_id IS NOT NULL AND NOT EXISTS (
 SELECT 1 FROM schedules s WHERE s.route_id=m.route_id AND s.departure=m.departure AND s.day_type=m.day_type AND s.specific_date=''
);

SELECT c.name AS empresa, o.name AS origem, d.name AS destino, s.day_type AS dia, COUNT(*) AS quantidade FROM schedules s JOIN routes r ON s.route_id=r.id JOIN companies c ON c.id=r.company_id JOIN cities o ON o.id=r.origin_id JOIN cities d ON d.id=r.destination_id WHERE c.name IN ('CJR','Barros / Litorânea') GROUP BY c.name,o.name,d.name,s.day_type ORDER BY c.name,o.name,d.name,s.day_type;
