-- =====================================================================
-- Planificador Qixue · Datos de ejemplo (opcional)
-- Ejecutar después de 01_esquema.sql. Las fechas quedan relativas al día en
-- que se ejecute. Para borrarlos más adelante:
--   delete from movimientos where origen = 'ejemplo';
--   delete from productos  where origen = 'ejemplo';
--   delete from tareas     where origen = 'ejemplo';
-- =====================================================================

insert into public.productos (id, sku, nombre, categoria, unidad, precio, minimo, activo, creado, origen) values
  ('p_cam-001', 'CAM-001', 'Camiseta básica blanca', 'Ropa', 'und', 35000, 10, true, 1796900000000, 'ejemplo'),
  ('p_cam-002', 'CAM-002', 'Camiseta básica negra', 'Ropa', 'und', 35000, 10, true, 1796900000000, 'ejemplo'),
  ('p_jea-010', 'JEA-010', 'Jean clásico azul', 'Ropa', 'und', 89000, 6, true, 1796900000000, 'ejemplo'),
  ('p_cha-020', 'CHA-020', 'Chaqueta impermeable', 'Ropa', 'und', 159000, 4, true, 1796900000000, 'ejemplo'),
  ('p_gor-030', 'GOR-030', 'Gorra bordada', 'Accesorios', 'und', 28000, 8, true, 1796900000000, 'ejemplo'),
  ('p_med-040', 'MED-040', 'Medias deportivas (par)', 'Accesorios', 'par', 12000, 15, true, 1796900000000, 'ejemplo'),
  ('p_bol-050', 'BOL-050', 'Bolso de mano', 'Accesorios', 'und', 120000, 3, true, 1796900000000, 'ejemplo'),
  ('p_zap-060', 'ZAP-060', 'Tenis urbanos', 'Calzado', 'par', 210000, 5, true, 1796900000000, 'ejemplo'),
  ('p_cin-070', 'CIN-070', 'Cinturón de cuero', 'Accesorios', 'und', 45000, 5, true, 1796900000000, 'ejemplo'),
  ('p_buf-080', 'BUF-080', 'Bufanda de lana', 'Accesorios', 'und', 39000, 6, true, 1796900000000, 'ejemplo')
on conflict (id) do nothing;

-- Primero el stock inicial (entradas) y luego las ventas: la base valida que haya stock
insert into public.movimientos (id, tipo, prod, sku, nombre, cant, delta, precio, total, area, resp, fecha, hora, nota, origen) values
  ('mi0', 'entrada', 'p_cam-001', 'CAM-001', 'Camiseta básica blanca', 48, 48, 0, 0, '', 'Gerencia', current_date - 7, 1796295200000, 'Stock inicial', 'ejemplo'),
  ('mi1', 'entrada', 'p_cam-002', 'CAM-002', 'Camiseta básica negra', 12, 12, 0, 0, '', 'Gerencia', current_date - 7, 1796295200000, 'Stock inicial', 'ejemplo'),
  ('mi2', 'entrada', 'p_jea-010', 'JEA-010', 'Jean clásico azul', 20, 20, 0, 0, '', 'Gerencia', current_date - 7, 1796295200000, 'Stock inicial', 'ejemplo'),
  ('mi3', 'entrada', 'p_cha-020', 'CHA-020', 'Chaqueta impermeable', 5, 5, 0, 0, '', 'Gerencia', current_date - 7, 1796295200000, 'Stock inicial', 'ejemplo'),
  ('mi4', 'entrada', 'p_gor-030', 'GOR-030', 'Gorra bordada', 30, 30, 0, 0, '', 'Gerencia', current_date - 7, 1796295200000, 'Stock inicial', 'ejemplo'),
  ('mi5', 'entrada', 'p_med-040', 'MED-040', 'Medias deportivas (par)', 60, 60, 0, 0, '', 'Gerencia', current_date - 7, 1796295200000, 'Stock inicial', 'ejemplo'),
  ('mi6', 'entrada', 'p_bol-050', 'BOL-050', 'Bolso de mano', 4, 4, 0, 0, '', 'Gerencia', current_date - 7, 1796295200000, 'Stock inicial', 'ejemplo'),
  ('mi7', 'entrada', 'p_zap-060', 'ZAP-060', 'Tenis urbanos', 9, 9, 0, 0, '', 'Gerencia', current_date - 7, 1796295200000, 'Stock inicial', 'ejemplo'),
  ('mi8', 'entrada', 'p_cin-070', 'CIN-070', 'Cinturón de cuero', 3, 3, 0, 0, '', 'Gerencia', current_date - 7, 1796295200000, 'Stock inicial', 'ejemplo')
on conflict (id) do nothing;

insert into public.movimientos (id, tipo, prod, sku, nombre, cant, delta, precio, total, area, resp, fecha, hora, nota, origen) values
  ('mv10', 'venta', 'p_cam-002', 'CAM-002', 'Camiseta básica negra', 1, -1, 35000, 35000, 'tienda', 'Mateo Díaz', current_date - 4, 1796554400010, '', 'ejemplo'),
  ('mv8', 'venta', 'p_bol-050', 'BOL-050', 'Bolso de mano', 1, -1, 120000, 120000, 'tienda', 'Sofía Herrera', current_date - 3, 1796640800008, '', 'ejemplo'),
  ('mv9', 'venta', 'p_cin-070', 'CIN-070', 'Cinturón de cuero', 2, -2, 45000, 90000, 'tienda', 'Julián Castro', current_date - 3, 1796640800009, '', 'ejemplo'),
  ('mv6', 'venta', 'p_zap-060', 'ZAP-060', 'Tenis urbanos', 1, -1, 210000, 210000, 'ventas', 'Andrés Ruiz', current_date - 2, 1796727200006, '', 'ejemplo'),
  ('mv7', 'venta', 'p_cam-001', 'CAM-001', 'Camiseta básica blanca', 5, -5, 35000, 175000, 'ventas', 'Valeria Ríos', current_date - 2, 1796727200007, 'Distribuidor', 'ejemplo'),
  ('mv3', 'venta', 'p_jea-010', 'JEA-010', 'Jean clásico azul', 2, -2, 89000, 178000, 'ventas', 'Laura Gómez', current_date - 1, 1796813600003, 'Pedido cliente corporativo', 'ejemplo'),
  ('mv4', 'venta', 'p_med-040', 'MED-040', 'Medias deportivas (par)', 6, -6, 12000, 72000, 'tienda', 'Julián Castro', current_date - 1, 1796813600004, '', 'ejemplo'),
  ('mv5', 'venta', 'p_cha-020', 'CHA-020', 'Chaqueta impermeable', 1, -1, 159000, 159000, 'tienda', 'Mateo Díaz', current_date - 1, 1796813600005, '', 'ejemplo'),
  ('mv0', 'venta', 'p_cam-001', 'CAM-001', 'Camiseta básica blanca', 3, -3, 35000, 105000, 'tienda', 'Sofía Herrera', current_date, 1796900000000, '', 'ejemplo'),
  ('mv1', 'venta', 'p_cam-002', 'CAM-002', 'Camiseta básica negra', 2, -2, 35000, 70000, 'tienda', 'Mateo Díaz', current_date, 1796900000001, '', 'ejemplo'),
  ('mv2', 'venta', 'p_gor-030', 'GOR-030', 'Gorra bordada', 1, -1, 28000, 28000, 'tienda', 'Sofía Herrera', current_date, 1796900000002, '', 'ejemplo')
on conflict (id) do nothing;

insert into public.tareas (id, titulo, equipo, resp, fecha, estado, nota, creada, hecha_en, origen) values
  ('ej01', 'Llamar a clientes con cotización abierta', 'ventas', 'Laura Gómez', current_date - 1, 'curso', 'Ejemplo. 12 cotizaciones de noviembre sin respuesta.', 1796817000001, null, 'ejemplo'),
  ('ej02', 'Enviar propuesta a distribuidor del norte', 'ventas', 'Andrés Ruiz', current_date - 3, 'pendiente', 'Ejemplo.', 1796817000002, null, 'ejemplo'),
  ('ej03', 'Actualizar el registro de ventas de la semana', 'ventas', 'Laura Gómez', current_date - 2, 'hecha', 'Ejemplo.', 1796817000003, 1796817003000, 'ejemplo'),
  ('ej04', 'Visita comercial a cliente nuevo', 'ventas', 'Andrés Ruiz', current_date, 'pendiente', 'Ejemplo. Llevar catálogo y lista de precios.', 1796817000004, null, 'ejemplo'),
  ('ej05', 'Seguimiento a pedidos pendientes de despacho', 'ventas', 'Valeria Ríos', current_date - 1, 'pendiente', 'Ejemplo.', 1796817000005, null, 'ejemplo'),
  ('ej06', 'Reunión semanal de metas de ventas', 'ventas', 'Valeria Ríos', current_date - 2, 'hecha', 'Ejemplo.', 1796817000006, 1796817006000, 'ejemplo'),
  ('ej07', 'Publicaciones de la campaña de diciembre', 'marketing', 'Camila Torres', current_date - 1, 'curso', 'Ejemplo. Tres publicaciones programadas, falta el video.', 1796817000007, null, 'ejemplo'),
  ('ej08', 'Diseñar volante de promoción navideña', 'marketing', 'Diego Martín', current_date, 'pendiente', 'Ejemplo.', 1796817000008, null, 'ejemplo'),
  ('ej09', 'Informe de resultados de redes de noviembre', 'marketing', 'Camila Torres', current_date - 5, 'hecha', 'Ejemplo.', 1796817000009, 1796817009000, 'ejemplo'),
  ('ej10', 'Responder mensajes y reseñas de clientes', 'marketing', 'Diego Martín', current_date - 2, 'pendiente', 'Ejemplo.', 1796817000010, null, 'ejemplo'),
  ('ej11', 'Enviar boletín por correo a clientes', 'marketing', 'Camila Torres', current_date + 1, 'pendiente', 'Ejemplo.', 1796817000011, null, 'ejemplo'),
  ('ej12', 'Fotos de productos nuevos para la web', 'marketing', 'Diego Martín', current_date - 1, 'curso', 'Ejemplo.', 1796817000012, null, 'ejemplo'),
  ('ej13', 'Apertura de caja y revisión de vitrinas', 'tienda', 'Sofía Herrera', current_date - 1, 'hecha', 'Ejemplo.', 1796817000013, 1796817013000, 'ejemplo'),
  ('ej14', 'Conteo de inventario de la bodega', 'tienda', 'Julián Castro', current_date - 1, 'curso', 'Ejemplo. Falta el pasillo 3.', 1796817000014, null, 'ejemplo'),
  ('ej15', 'Montar exhibición de temporada', 'tienda', 'Sofía Herrera', current_date, 'pendiente', 'Ejemplo.', 1796817000015, null, 'ejemplo'),
  ('ej16', 'Cierre de caja y reporte del día', 'tienda', 'Julián Castro', current_date - 2, 'hecha', 'Ejemplo.', 1796817000016, 1796817016000, 'ejemplo'),
  ('ej17', 'Reponer productos en estantería', 'tienda', 'Mateo Díaz', current_date - 3, 'pendiente', 'Ejemplo.', 1796817000017, null, 'ejemplo'),
  ('ej18', 'Registrar devoluciones de clientes', 'tienda', 'Mateo Díaz', current_date - 1, 'pendiente', 'Ejemplo.', 1796817000018, null, 'ejemplo')
on conflict (id) do nothing;

-- ---------- Para borrar los datos de ejemplo (quitar los "--" y ejecutar) ----------
-- delete from public.movimientos where origen = 'ejemplo';
-- delete from public.productos   where origen = 'ejemplo';
-- delete from public.tareas      where origen = 'ejemplo';
