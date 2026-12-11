// excel.js: Gerencia actualiza el inventario subiendo un Excel (.xlsx, .xls) o CSV.
// Columnas reconocidas (en cualquier orden): Código/SKU, Producto, Categoría, Unidad, Stock/Cantidad, Mínimo, Precio.
// Modo «stock actual»: el archivo trae el conteo real y se crea un ajuste por la diferencia.
// Modo «entradas»: el archivo trae unidades recibidas y se suman al stock.
// Usa la librería SheetJS (cdnjs), que se carga solo al abrir este formulario.
window.Q = window.Q || {};
(function (Q) {
  const { $, esc, norm, num, dinero, leerNum, toast } = Q.util;
  const st = Q.estado.st;
  const I = () => Q.inventario;
  const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  const CAMPOS = {
    sku: ['sku', 'codigo', 'cod', 'referencia', 'ref', 'codigo de barras', 'id'],
    nombre: ['producto', 'nombre', 'descripcion', 'articulo', 'item', 'nombre del producto'],
    categoria: ['categoria', 'linea', 'familia', 'grupo'],
    unidad: ['unidad', 'unidad de medida', 'um', 'medida'],
    stock: ['stock', 'cantidad', 'existencias', 'existencia', 'inventario', 'disponible', 'unidades', 'saldo', 'entrada', 'entradas'],
    minimo: ['minimo', 'stock minimo', 'min', 'alerta', 'punto de reorden', 'reorden'],
    precio: ['precio', 'precio venta', 'precio de venta', 'valor', 'pvp', 'precio unitario']
  };
  let plan = [], libro = null;

  function cargarLib() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((ok, mal) => {
      const s = document.createElement('script'); s.src = XLSX_URL;
      s.onload = () => ok(window.XLSX); s.onerror = () => mal(new Error('lib'));
      document.head.append(s);
    });
  }
  // CSV simple por si la librería no carga (sin internet)
  function csv(txt) {
    const lin = txt.split(/\r?\n/).filter(l => l.trim());
    const sep = lin[0] && (lin[0].includes(';') ? ';' : lin[0].includes('\t') ? '\t' : ',');
    return lin.map(l => l.split(sep).map(c => c.trim().replace(/^"(.*)"$/, '$1')));
  }

  function columnas(filas) {
    for (let i = 0; i < Math.min(filas.length, 10); i++) {
      const map = {};
      filas[i].forEach((h, j) => {
        const n = norm(h).replace(/[^a-z ]/g, '').trim();
        for (const [k, alias] of Object.entries(CAMPOS)) if (map[k] == null && alias.includes(n)) map[k] = j;
      });
      if (map.nombre != null || map.sku != null) return { fila: i, map };
    }
    return null;
  }

  function analizar(filas) {
    plan = [];
    const c = columnas(filas);
    if (!c) { resultado('No encontré las columnas. La primera fila debe tener encabezados como «Código», «Producto», «Stock», «Mínimo» y «Precio».', true); return; }
    const modo = $('#xModo').value, s = I().stocks(), ps = Object.values(st.productos), vistos = new Set();
    const val = (r, k) => c.map[k] == null ? '' : r[c.map[k]];
    for (const r of filas.slice(c.fila + 1)) {
      const sku = String(val(r, 'sku') ?? '').trim(), nombre = String(val(r, 'nombre') ?? '').trim();
      if (!sku && !nombre) continue;
      const clave = norm(sku || nombre);
      if (vistos.has(clave)) { plan.push({ tipo: 'error', nombre: nombre || sku, msg: 'Repetido en el archivo' }); continue; }
      vistos.add(clave);
      const ex = (sku && ps.find(p => p.sku && norm(p.sku) === norm(sku))) || (!sku && ps.find(p => norm(p.nombre) === norm(nombre))) || null;
      if (!ex && !nombre) { plan.push({ tipo: 'error', nombre: sku, msg: 'Falta el nombre del producto' }); continue; }
      const cant = leerNum(val(r, 'stock')), pre = leerNum(val(r, 'precio')), min = leerNum(val(r, 'minimo'));
      const p = { ...(ex || { id: I().nuevoProdId(sku, nombre) + (plan.some(x => x.p && x.p.id === I().nuevoProdId(sku, nombre)) ? '-' + plan.length : ''), creado: Date.now(), activo: true, unidad: 'und' }) };
      if (sku) p.sku = sku;
      if (nombre) p.nombre = nombre;
      if (val(r, 'categoria')) p.categoria = String(val(r, 'categoria')).trim();
      if (val(r, 'unidad')) p.unidad = String(val(r, 'unidad')).trim();
      if (!isNaN(pre)) p.precio = pre;
      if (!isNaN(min)) p.minimo = min;
      const actual = ex ? (s[ex.id] || 0) : 0;
      let delta = 0;
      if (!isNaN(cant)) delta = modo === 'suma' ? cant : cant - actual;
      const cambiaProd = !ex || ['sku', 'nombre', 'categoria', 'unidad', 'precio', 'minimo'].some(k => String(p[k] ?? '') !== String(ex[k] ?? ''));
      plan.push({ tipo: !ex ? 'nuevo' : (cambiaProd || delta) ? 'actualiza' : 'igual', p, actual, nuevo: actual + delta, delta, cambiaProd });
    }
    pintar();
  }

  function resultado(t, err) { $('#xRes').className = 'imp-res' + (err ? ' err' : ''); $('#xRes').textContent = t; }

  function pintar() {
    const n = k => plan.filter(x => x.tipo === k).length;
    const aplicar = plan.filter(x => x.tipo === 'nuevo' || x.tipo === 'actualiza');
    $('#xOk').disabled = !aplicar.length;
    $('#xOk').textContent = aplicar.length ? `Actualizar ${aplicar.length} producto${aplicar.length > 1 ? 's' : ''}` : 'Actualizar inventario';
    resultado(plan.length ? `${n('nuevo')} nuevos · ${n('actualiza')} con cambios · ${n('igual')} sin cambios${n('error') ? ` · ${n('error')} con error` : ''}` : 'El archivo no trae filas de productos.', !aplicar.length && plan.length > 0);
    const EST = { nuevo: 'Nuevo', actualiza: 'Actualiza', igual: 'Sin cambios', error: 'Error' };
    $('#xPrev').hidden = !plan.length;
    $('#xPrev').innerHTML = `<table><thead><tr><th>Producto</th><th class="num">Stock actual</th><th class="num">Nuevo</th><th class="num">Cambio</th><th class="num">Precio</th><th></th></tr></thead><tbody>${plan.slice(0, 200).map(x => x.tipo === 'error'
      ? `<tr><td>${esc(x.nombre)}</td><td colspan="4" class="dt">${esc(x.msg)}</td><td class="dt" style="color:var(--late)">Error</td></tr>`
      : `<tr style="${x.tipo === 'igual' ? 'opacity:.5' : ''}"><td>${esc(x.p.nombre)}<div class="dt">${esc(x.p.sku || '')}</div></td><td class="num">${num(x.actual)}</td><td class="num">${num(x.nuevo)}</td><td class="num" style="color:${x.delta < 0 ? 'var(--late)' : x.delta > 0 ? 'var(--ok)' : 'inherit'}">${x.delta > 0 ? '+' : ''}${num(x.delta)}</td><td class="num">${dinero(x.p.precio)}</td><td class="dt">${EST[x.tipo]}</td></tr>`).join('')}
      ${plan.length > 200 ? `<tr><td colspan="6" class="dt">y ${plan.length - 200} más…</td></tr>` : ''}</tbody></table>`;
  }

  async function leerArchivo() {
    const file = $('#xFile').files[0]; if (!file) return;
    resultado('Leyendo el archivo…');
    try {
      let filas;
      if (/\.csv$|\.txt$/i.test(file.name)) {
        const txt = await file.text();
        try { const X = await cargarLib(), wb = X.read(txt, { type: 'string' }); filas = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }); }
        catch (e) { filas = csv(txt); }
      } else {
        const X = await cargarLib();
        libro = X.read(await file.arrayBuffer(), { type: 'array' });
        const hojas = libro.SheetNames;
        $('#xHojaW').hidden = hojas.length < 2;
        $('#xHoja').innerHTML = hojas.map(h => `<option>${esc(h)}</option>`).join('');
        filas = X.utils.sheet_to_json(libro.Sheets[hojas[0]], { header: 1, defval: '' });
      }
      analizar(filas);
    } catch (e) {
      resultado('No se pudo leer el archivo. Si es Excel, revisa la conexión a internet (la lectura de Excel se descarga al usarla) o guárdalo como CSV.', true);
    }
  }
  function cambiarHoja() {
    if (!libro || !window.XLSX) return;
    analizar(window.XLSX.utils.sheet_to_json(libro.Sheets[$('#xHoja').value], { header: 1, defval: '' }));
  }

  async function aplicar(e) {
    e.preventDefault();
    const modo = $('#xModo').value, items = [];
    plan.filter(x => x.tipo === 'nuevo' || x.tipo === 'actualiza').forEach(x => {
      if (x.cambiaProd) items.push({ k: 'productos', obj: x.p });
      if (x.delta) items.push({ k: 'movs', obj: I().crearMov(modo === 'suma' ? 'entrada' : 'ajuste', x.p, Math.abs(x.delta), { delta: x.delta, precio: 0, area: '', origen: 'excel', nota: 'Carga de Excel: ' + ($('#xFile').files[0] || {}).name }) });
    });
    if (!items.length) return;
    $('#xOk').disabled = true; $('#xCan').disabled = true;
    const ok = await Q.datos.guardarLote(items, (n, t) => { $('#xOk').textContent = `Guardando ${n} de ${t}…`; });
    $('#xCan').disabled = false;
    if (ok < items.length) { resultado(`Se guardaron ${ok} de ${items.length} cambios. Vuelve a subir el archivo para completar.`, true); $('#xOk').disabled = false; return; }
    $('#dlgX').close();
    toast('Inventario actualizado desde el archivo');
  }

  function abrir() {
    if (!Q.estado.esGerente()) return;
    plan = []; libro = null;
    $('#xFile').value = ''; $('#xHojaW').hidden = true; $('#xPrev').hidden = true; $('#xOk').disabled = true;
    $('#xOk').textContent = 'Actualizar inventario';
    resultado('Sube el archivo para ver qué cambiará antes de guardar.');
    $('#dlgX').showModal();
    cargarLib().catch(() => {});
  }

  function init() {
    $('#xFile').addEventListener('change', leerArchivo);
    $('#xModo').addEventListener('change', () => { if ($('#xFile').files[0]) leerArchivo(); });
    $('#xHoja').addEventListener('change', cambiarHoja);
    $('#frmX').addEventListener('submit', aplicar);
    $('#xCan').addEventListener('click', () => $('#dlgX').close());
  }

  Q.excel = { abrir, init };
})(window.Q);
