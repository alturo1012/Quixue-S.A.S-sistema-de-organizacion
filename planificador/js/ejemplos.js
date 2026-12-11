// ejemplos.js: actividades de ejemplo para probar el planificador sin base de datos
// (por ejemplo, abriendo index.html con Live Server). Solo se usan en modo local
// cuando el navegador aún no tiene datos guardados (actividades e inventario). Las fechas son relativas a hoy.
window.Q = window.Q || {};
(function (Q) {
  const { ymd } = Q.util;
  // [área, actividad, responsable, notas, días desde hoy, estado]
  const FILAS = [
    ['ventas', "Llamar a clientes con cotización abierta", "Laura Gómez", "Ejemplo. 12 cotizaciones de noviembre sin respuesta.", 0, 'curso'],
    ['ventas', "Enviar propuesta a distribuidor del norte", "Andrés Ruiz", "Ejemplo.", -2, 'pendiente'],
    ['ventas', "Actualizar el registro de ventas de la semana", "Laura Gómez", "Ejemplo.", -1, 'hecha'],
    ['ventas', "Visita comercial a cliente nuevo", "Andrés Ruiz", "Ejemplo. Llevar catálogo y lista de precios.", 1, 'pendiente'],
    ['ventas', "Seguimiento a pedidos pendientes de despacho", "Valeria Ríos", "Ejemplo.", 0, 'pendiente'],
    ['ventas', "Reunión semanal de metas de ventas", "Valeria Ríos", "Ejemplo.", -1, 'hecha'],
    ['marketing', "Publicaciones de la campaña de diciembre", "Camila Torres", "Ejemplo. Tres publicaciones programadas, falta el video.", 0, 'curso'],
    ['marketing', "Diseñar volante de promoción navideña", "Diego Martín", "Ejemplo.", 1, 'pendiente'],
    ['marketing', "Informe de resultados de redes de noviembre", "Camila Torres", "Ejemplo.", -4, 'hecha'],
    ['marketing', "Responder mensajes y reseñas de clientes", "Diego Martín", "Ejemplo.", -1, 'pendiente'],
    ['marketing', "Enviar boletín por correo a clientes", "Camila Torres", "Ejemplo.", 2, 'pendiente'],
    ['marketing', "Fotos de productos nuevos para la web", "Diego Martín", "Ejemplo.", 0, 'curso'],
    ['tienda', "Apertura de caja y revisión de vitrinas", "Sofía Herrera", "Ejemplo.", 0, 'hecha'],
    ['tienda', "Conteo de inventario de la bodega", "Julián Castro", "Ejemplo. Falta el pasillo 3.", 0, 'curso'],
    ['tienda', "Montar exhibición de temporada", "Sofía Herrera", "Ejemplo.", 1, 'pendiente'],
    ['tienda', "Cierre de caja y reporte del día", "Julián Castro", "Ejemplo.", -1, 'hecha'],
    ['tienda', "Reponer productos en estantería", "Mateo Díaz", "Ejemplo.", -2, 'pendiente'],
    ['tienda', "Registrar devoluciones de clientes", "Mateo Díaz", "Ejemplo.", 0, 'pendiente']
  ];
  function crear() {
    const hoy = new Date(), base = Date.now(), m = {};
    FILAS.forEach(([equipo, titulo, resp, nota, dias, estado], i) => {
      const f = new Date(hoy); f.setDate(hoy.getDate() + dias);
      const id = 'ej' + String(i + 1).padStart(2, '0');
      m[id] = { id, titulo, equipo, resp, nota, fecha: ymd(f), estado, creada: base + i,
        hechaEn: estado === 'hecha' ? base + i : null, origen: 'ejemplo' };
    });
    return m;
  }

  // Inventario de ejemplo: [código, producto, categoría, unidad, precio, mínimo, stock inicial]
  const PRODUCTOS = [
    ['CAM-001', 'Camiseta básica blanca', 'Ropa', 'und', 35000, 10, 48],
    ['CAM-002', 'Camiseta básica negra', 'Ropa', 'und', 35000, 10, 12],
    ['JEA-010', 'Jean clásico azul', 'Ropa', 'und', 89000, 6, 20],
    ['CHA-020', 'Chaqueta impermeable', 'Ropa', 'und', 159000, 4, 5],
    ['GOR-030', 'Gorra bordada', 'Accesorios', 'und', 28000, 8, 30],
    ['MED-040', 'Medias deportivas (par)', 'Accesorios', 'par', 12000, 15, 60],
    ['BOL-050', 'Bolso de mano', 'Accesorios', 'und', 120000, 3, 4],
    ['ZAP-060', 'Tenis urbanos', 'Calzado', 'par', 210000, 5, 9],
    ['CIN-070', 'Cinturón de cuero', 'Accesorios', 'und', 45000, 5, 3],
    ['BUF-080', 'Bufanda de lana', 'Accesorios', 'und', 39000, 6, 0]
  ];
  // Ventas de ejemplo: [índice del producto, cantidad, días desde hoy, área, responsable, nota]
  const VENTAS = [
    [0, 3, 0, 'tienda', 'Sofía Herrera', ''], [1, 2, 0, 'tienda', 'Mateo Díaz', ''], [4, 1, 0, 'tienda', 'Sofía Herrera', ''],
    [2, 2, -1, 'ventas', 'Laura Gómez', 'Pedido cliente corporativo'], [5, 6, -1, 'tienda', 'Julián Castro', ''],
    [3, 1, -1, 'tienda', 'Mateo Díaz', ''], [7, 1, -2, 'ventas', 'Andrés Ruiz', ''], [0, 5, -2, 'ventas', 'Valeria Ríos', 'Distribuidor'],
    [6, 1, -3, 'tienda', 'Sofía Herrera', ''], [8, 2, -3, 'tienda', 'Julián Castro', ''], [1, 1, -4, 'tienda', 'Mateo Díaz', '']
  ];
  function inventario() {
    const hoy = new Date(), base = Date.now(), productos = {}, movs = {};
    const dia = d => { const f = new Date(hoy); f.setDate(hoy.getDate() + d); return ymd(f); };
    PRODUCTOS.forEach(([sku, nombre, categoria, unidad, precio, minimo, ini], i) => {
      const id = 'p_' + sku.toLowerCase();
      productos[id] = { id, sku, nombre, categoria, unidad, precio, minimo, activo: true, creado: base, origen: 'ejemplo' };
      if (ini) movs['mi' + i] = { id: 'mi' + i, tipo: 'entrada', prod: id, sku, nombre, cant: ini, delta: ini, precio: 0, total: 0,
        area: '', resp: 'Gerencia', fecha: dia(-7), hora: base - 7 * 864e5, nota: 'Stock inicial', origen: 'ejemplo' };
    });
    VENTAS.forEach(([pi, cant, d, area, resp, nota], i) => {
      const [sku, nombre, , , precio] = PRODUCTOS[pi], id = 'mv' + i;
      movs[id] = { id, tipo: 'venta', prod: 'p_' + sku.toLowerCase(), sku, nombre, cant, delta: -cant, precio, total: precio * cant,
        area, resp, fecha: dia(d), hora: base + d * 864e5 + i, nota, origen: 'ejemplo' };
    });
    return { productos, movs };
  }
  Q.ejemplos = { crear, inventario };
})(window.Q);
