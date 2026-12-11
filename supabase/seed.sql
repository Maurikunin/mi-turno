-- Datos iniciales: configuración, servicios, profesional, cajas y plantillas.
-- Ejecutalo una sola vez, después de schema.sql.

insert into public.config (id, data) values
  ('main', '{"id":"main","name":"Gonzalo Fernández Hairdresser","slogan":"Expertos en lograr tu mejor versión","address":"Calle 57 689, La Plata","phone":"","online":true,"interval":15,"minAdvance":60,"maxDays":60,"cancelHours":12,"minAdvanceHours":1,"blocks":[0,15,30,45],"maxReschedules":2,"rescheduleHours":12,"showPrices":true,"rubro":"Peluquería","currency":"ARS","terms":[],"depositsEnabled":false,"defaultDeposit":50,"transferData":"","depositMessage":"","policy":"Podés cancelar o reprogramar hasta 12 horas antes.","timezone":"America/Argentina/Buenos_Aires"}'::jsonb)
on conflict (id) do nothing;

insert into public.staff (id, data) values
  ('gonza', '{"id":"gonza","name":"Gonza Fernandez","color":"#4646d8","roles":["Socio","Profesional"],"perms":["Estar disponible para reserva online","Agendar turnos en su agenda","Editar turnos en su agenda","Cargar cobranzas en sus turnos","Ver datos de contacto clientes","Cargar movimientos de stock","Recibir señas"],"pay":{"method":"Comisiones","pct":50,"fixed":0},"hours":{"0":{"on":false,"from":"9:00","to":"17:00"},"1":{"on":true,"from":"10:00","to":"19:00"},"2":{"on":true,"from":"10:00","to":"19:00"},"3":{"on":true,"from":"10:00","to":"19:00"},"4":{"on":true,"from":"9:00","to":"19:00"},"5":{"on":true,"from":"9:00","to":"19:00"},"6":{"on":false,"from":"9:00","to":"17:00"}},"services":[],"storeId":"","phone":""}'::jsonb)
on conflict (id) do nothing;

insert into public.services (id, data) values
  ('s01', '{"id":"s01","name":"Coloración Raíces","price":55000,"dur":90,"block":45,"mode":"Presencial","type":"Regular","desc":"El servicio incluye lavado hidratante y secado. Los precios pueden estar sujetos a modificaciones. Consultar.","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":0,"deposit":0}'::jsonb),
  ('s02', '{"id":"s02","name":"Mechas Balayage desde","price":130000,"dur":180,"block":180,"mode":"Presencial","type":"Regular","desc":"Incluye lavado premium y secado. Los precios pueden estar sujetos a modificaciones. Consultar.","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":1,"deposit":0}'::jsonb),
  ('s03', '{"id":"s03","name":"Reflejos con gorra desde","price":110000,"dur":180,"block":60,"mode":"Presencial","type":"Regular","desc":"Incluye lavado premium y secado. Los precios pueden estar sujetos a modificaciones. Consultar.","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":2,"deposit":0}'::jsonb),
  ('s04', '{"id":"s04","name":"Corte Femenino","price":60000,"dur":60,"block":60,"mode":"Presencial","type":"Regular","desc":"El servicio incluye lavado y secado.","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":3,"deposit":0}'::jsonb),
  ('s05', '{"id":"s05","name":"Corte Masculino","price":28000,"dur":30,"block":30,"mode":"Presencial","type":"Regular","desc":"Incluye lavado y secado.","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":4,"deposit":0}'::jsonb),
  ('s06', '{"id":"s06","name":"Alisado LUMINOLISS desde","price":130000,"dur":120,"block":120,"mode":"Presencial","type":"Regular","desc":"Incluye lavado. Los precios pueden estar sujetos a modificaciones. Consultar.","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":5,"deposit":0}'::jsonb),
  ('s07', '{"id":"s07","name":"Alisado Rejuvenecedor","price":80000,"dur":120,"block":120,"mode":"Presencial","type":"Regular","desc":"Incluye lavado. Los precios pueden estar sujetos a modificaciones. Consultar.","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":6,"deposit":0}'::jsonb),
  ('s08', '{"id":"s08","name":"Alisado flequillo","price":30000,"dur":90,"block":90,"mode":"Presencial","type":"Regular","desc":"","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":7,"deposit":0}'::jsonb),
  ('s09', '{"id":"s09","name":"Ácido hialurónico","price":60000,"dur":60,"block":60,"mode":"Presencial","type":"Regular","desc":"","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":8,"deposit":0}'::jsonb),
  ('s10', '{"id":"s10","name":"Coloración sin Amoniaco o Tono sobre Tono","price":65000,"dur":90,"block":45,"mode":"Presencial","type":"Regular","desc":"","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":9,"deposit":0}'::jsonb),
  ('s11', '{"id":"s11","name":"Brushing/Plancha/Ondas","price":40000,"dur":45,"block":30,"mode":"Presencial","type":"Regular","desc":"El precio varía de acuerdo al largo.","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":10,"deposit":0}'::jsonb),
  ('s12', '{"id":"s12","name":"Restructure (tratamiento de reparación profunda)","price":50000,"dur":45,"block":30,"mode":"Presencial","type":"Regular","desc":"Incluye secado.","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":11,"deposit":0}'::jsonb),
  ('s13', '{"id":"s13","name":"Lavado","price":15000,"dur":30,"block":30,"mode":"Presencial","type":"Regular","desc":"Lavado especial de ozono.","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":12,"deposit":0}'::jsonb),
  ('s14', '{"id":"s14","name":"Secado","price":20000,"dur":30,"block":30,"mode":"Presencial","type":"Regular","desc":"Secado y modelado.","notes":"","online":true,"staff":["gonza"],"resourceId":"","order":13,"deposit":0}'::jsonb)
on conflict (id) do nothing;

insert into public.wallets (id, data) values
  ('efectivo', '{"id":"efectivo","name":"Efectivo"}'::jsonb),
  ('mp', '{"id":"mp","name":"Mercado Pago / Banco"}'::jsonb)
on conflict (id) do nothing;

insert into public.templates (id, data) values
  ('rec', '{"id":"rec","name":"Recordatorio de turno","text":"Hola {nombre}! Te recordamos tu turno de {servicio} el {fecha} a las {hora} en {negocio}. ¡Te esperamos!"}'::jsonb),
  ('res', '{"id":"res","name":"Pedido de reseña","text":"Hola {nombre}, gracias por venir a {negocio}. ¿Nos dejás tu opinión sobre el servicio de {servicio}? ¡Nos ayuda muchísimo!"}'::jsonb),
  ('cum', '{"id":"cum","name":"Saludo de cumpleaños","text":"¡Feliz cumpleaños {nombre}! En {negocio} te regalamos un 10% de descuento en tu próximo turno."}'::jsonb),
  ('vol', '{"id":"vol","name":"Invitación a volver","text":"Hola {nombre}, hace un tiempo que no te vemos por {negocio}. ¿Agendamos tu próximo turno?"}'::jsonb)
on conflict (id) do nothing;

