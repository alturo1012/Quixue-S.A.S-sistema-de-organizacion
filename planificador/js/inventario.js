// inventario.js: productos, stock disponible, lo vendido, alertas de stock bajo,
// y los formularios de producto y de movimiento (venta, entrada, devolución, ajuste).
// El stock de cada producto es la suma de sus movimientos: así nunca se pisa entre dos personas.
window.Q = window.Q || {};
(function (Q) {
  const { EQ, $, esc, norm, hoy, semana, mes, fmt, dinero, num, leerNum, nuevoId, toast } = Q.util;
  const E = Q.estado, st = E.st;

  const TIPOS = {
    venta: { n: 'Venta', signo: -1 },
    entrada: { n: 'Entrada', signo: 1 },
    devolucion: { n: 'Devolución', signo: 1 },
    ajuste: { n: 'Ajuste', signo: 0 }
  };
  const PER = { hoy: 'Hoy', semana: 'Esta semana', mes: 'Este mes', todo: 'Todo' };

  // ---------- Cálculos ----------
  function stocks() {
    const m = { ...(st.stockOtros || {}) };
    Object.values(st.movs).forEach(x => { m[x.prod] = (m[x.prod] || 0) + Number(x.delta || 0); });
    return m;
  }
  const estado = (p, s) => s <= 0 ? 'agotado' : (Number(p.minimo) > 0 && s <= Number(p.minimo)) ? 'bajo' : 'ok';
  const EST_N = { ok: 'Disponible', bajo: 'Stock bajo', agotado: 'Agotado' };
  const estPill = e => `<span class="pill est-${e}"><span class="dot"></span>${EST_N[e]}</span>`;
  function alertas() {
    const s = stocks();
    return Object.values(st.productos).filter(p => p.activo !== false)
      .map(p => ({ p, s: s[p.id] || 0, e: estado(p, s[p.id] || 0) }))
      .filter(x => x.e !== 'ok')
      .sort((a, b) => (a.e === b.e ? 0 : a.e === 'agotado' ? -1 : 1) || a.s - b.s);
  }
  function enPeriodo(f, per) {
    if (per === 'todo') return true;
    if (per === 'hoy') return f === hoy();
    if (per === 'mes') return String(f).slice(0, 7) === mes();
    const [a, b] = semana(); return f >= a && f <= b;
  }
  // Movimientos que ve esta persona: Gerencia todos; un área solo los suyos y los generales
  const movsVisibles = () => {
    const r = E.rol();
    return Object.values(st.movs).filter(m => r === 'todos' || !m.area || m.area === r);
  };
  function vendido(per) {
    const m = {};
    movsVisibles().filter(x => enPeriodo(x.fecha, per)).forEach(x => {
      if (x.tipo === 'venta') m[x.prod] = (m[x.prod] || 0) + Number(x.cant || 0);
      if (x.tipo === 'devolucion') m[x.prod] = (m[x.prod] || 0) - Number(x.cant || 0);
    });
    return m;
  }
  const etiqueta = p => (p.sku ? p.sku + ' · ' : '') + p.nombre;
  function buscarProducto(txt) {
    const t = norm(txt).trim(); if (!t) return null;
    const ps = Object.values(st.productos);
    return ps.find(p => norm(etiqueta(p)) === t) || ps.find(p => p.sku && norm(p.sku) === t) || ps.find(p => norm(p.nombre) === t) || null;
  }
  function llenarLista() {
    $('#prodList').innerHTML = Object.values(st.productos).filter(p => p.activo !== false)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map(p => `<option value="${esc(etiqueta(p))}">`).join('');
  }

  // ---------- Vista Inventario ----------
  const f = { q: '', cat: '', est: '', per: 'mes' };
  function skeleton() {
    const g = E.esGerente();
    return `<section class="panel"><div class="ph"><h2>Resumen del inventario</h2><span class="hint">El stock baja con cada venta y sube con entradas y devoluciones</span></div><div class="kpis" id="ivK"></div></section>
    <section class="panel" id="ivAp"></section>
    <section class="panel"><div class="ph"><h2>Productos<small id="ivN"></small></h2>
      <div class="grp">${g ? '<button type="button" class="btn" data-accion="excel">Cargar Excel</button><button type="button" class="btn" data-accion="producto">+ Producto</button>' : ''}
      <button type="button" class="btn pri" data-accion="movimiento">Registrar movimiento</button></div></div>
      <div class="tools">
        <span class="q"><input id="ivQ" type="search" placeholder="Buscar por código o producto" aria-label="Buscar producto"></span>
        <label>Categoría <select id="ivCat"></select></label>
        <label>Estado <select id="ivEst"><option value="">Todos</option><option value="ok">Disponible</option><option value="bajo">Stock bajo</option><option value="agotado">Agotado</option></select></label>
        <label>Vendido en <select id="ivPer">${Object.entries(PER).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
      </div>
      <div class="tw scroll"><table class="stack"><thead><tr><th>Código</th><th>Producto</th><th>Categoría</th><th class="num">Vendido</th><th class="num">Disponible</th><th class="num">Mínimo</th><th class="num">Precio</th><th>Estado</th></tr></thead><tbody id="ivT"></tbody></table></div>
    </section>`;
  }
  function fill() {
    llenarLista();
    const s = stocks(), v = vendido(f.per), ps = Object.values(st.productos).filter(p => p.activo !== false);
    const al = alertas(), unid = ps.reduce((a, p) => a + Math.max(0, s[p.id] || 0), 0);
    const valor = ps.reduce((a, p) => a + Math.max(0, s[p.id] || 0) * Number(p.precio || 0), 0);
    const vendMes = movsVisibles().filter(m => m.tipo === 'venta' && enPeriodo(m.fecha, 'mes')).reduce((a, m) => a + Number(m.cant || 0), 0);
    $('#ivK').innerHTML = `<div class="kp"><span class="lbl">Productos</span><span class="v">${ps.length}</span><span class="s">Activos en el inventario</span></div>
      <div class="kp"><span class="lbl">Unidades disponibles</span><span class="v">${num(unid)}</span><span class="s">Valor ${dinero(valor)}</span></div>
      <div class="kp"><span class="lbl">Vendido este mes</span><span class="v">${num(vendMes)}</span><span class="s">Unidades</span></div>
      <div class="kp${al.length ? ' late' : ''}"><span class="lbl">Alertas</span><span class="v">${al.length}</span><span class="s">${al.filter(x => x.e === 'agotado').length} agotados · ${al.filter(x => x.e === 'bajo').length} con stock bajo</span></div>`;
    $('#ivAp').hidden = !al.length;
    $('#ivAp').innerHTML = al.length ? `<div class="ph"><h2>Alertas de inventario<small>${al.length}</small></h2><span class="hint">Productos agotados o en el mínimo o por debajo</span></div>
      <div class="alertas">${al.map(x => `<button type="button" class="alerta a-${x.e}" data-prod="${esc(x.p.id)}"><b>${esc(x.p.nombre)}</b><span>${x.e === 'agotado' ? 'Agotado' : `Quedan ${num(x.s)} · mínimo ${num(x.p.minimo)}`}</span></button>`).join('')}</div>` : '';
    const cats = [...new Set(ps.map(p => p.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
    if (f.cat && !cats.includes(f.cat)) f.cat = '';
    $('#ivCat').innerHTML = '<option value="">Todas</option>' + cats.map(c => `<option${c === f.cat ? ' selected' : ''}>${esc(c)}</option>`).join('');
    $('#ivEst').value = f.est; $('#ivPer').value = f.per;
    if (document.activeElement !== $('#ivQ')) $('#ivQ').value = f.q;
    const lista = ps.filter(p => (!f.cat || p.categoria === f.cat) && (!f.est || estado(p, s[p.id] || 0) === f.est) && (!f.q || norm(etiqueta(p)).includes(norm(f.q))))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    $('#ivN').textContent = lista.length;
    $('#ivT').innerHTML = lista.map(p => {
      const sv = s[p.id] || 0, e = estado(p, sv);
      return `<tr data-prod="${esc(p.id)}"><td data-l="Código" class="dt">${esc(p.sku || '—')}</td><td data-l="Producto"><b style="font-weight:600">${esc(p.nombre)}</b></td><td data-l="Categoría">${esc(p.categoria || '—')}</td><td class="num" data-l="Vendido">${num(v[p.id] || 0)}</td><td class="num" data-l="Disponible" style="font-weight:600${e !== 'ok' ? ';color:var(--late)' : ''}">${num(sv)} <span class="dt">${esc(p.unidad || '')}</span></td><td class="num" data-l="Mínimo">${num(p.minimo || 0)}</td><td class="num" data-l="Precio">${dinero(p.precio)}</td><td data-l="Estado">${estPill(e)}</td></tr>`;
    }).join('') || `<tr><td colspan="8"><div class="emptyb"><b>${ps.length ? 'Ningún producto coincide' : 'Aún no hay productos'}</b><span>${ps.length ? 'Cambia la búsqueda o los filtros.' : (E.esGerente() ? 'Usa «Cargar Excel» para subir tu inventario o «+ Producto» para crear uno.' : 'Gerencia todavía no ha cargado el inventario.')}</span></div></td></tr>`;
  }

  // ---------- Formulario de producto ----------
  let prodId = null;
  function abrirProducto(id) {
    const p = id ? st.productos[id] : null, g = E.esGerente(), s = stocks();
    prodId = id || null;
    $('#prT').textContent = p ? p.nombre : 'Nuevo producto';
    $('#prSku').value = p ? (p.sku || '') : '';
    $('#prNom').value = p ? p.nombre : '';
    $('#prCat').value = p ? (p.categoria || '') : '';
    $('#prUni').value = p ? (p.unidad || '') : 'und';
    $('#prPre').value = p ? (p.precio || 0) : '';
    $('#prMin').value = p ? (p.minimo || 0) : '';
    $('#prIniW').hidden = !!p; $('#prIni').value = '';
    $('#prStock').textContent = p ? `Disponible: ${num(s[p.id] || 0)} ${p.unidad || ''} · ${EST_N[estado(p, s[p.id] || 0)]}` : '';
    $('#frmPr').querySelectorAll('input').forEach(i => { i.disabled = !g; });
    $('#prOk').hidden = !g; $('#prErr').hidden = true;
    const ms = p ? Object.values(st.movs).filter(m => m.prod === p.id && (g || !m.area || m.area === E.rol())).sort((a, b) => (b.hora || 0) - (a.hora || 0)).slice(0, 8) : [];
    $('#prMovs').innerHTML = p ? (ms.length ? `<div class="lbl" style="margin-bottom:6px">Últimos movimientos</div><div class="tw"><table><tbody>${ms.map(m => `<tr><td class="dt">${esc(fmt(m.fecha))}</td><td>${TIPOS[m.tipo] ? TIPOS[m.tipo].n : esc(m.tipo)}</td><td class="num" style="color:${m.delta < 0 ? 'var(--late)' : 'var(--ok)'}">${m.delta > 0 ? '+' : ''}${num(m.delta)}</td><td class="dt">${esc(m.resp || '')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Sin movimientos todavía.</p>') : '';
    $('#dlgPr').showModal();
  }
  const idDe = t => 'p_' + norm(t).replace(/[^a-z0-9_.~:@+-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  function nuevoProdId(sku, nombre) {
    let base = idDe(sku || nombre) || 'p_' + Date.now().toString(36), id = base, i = 2;
    while (st.productos[id]) id = base + '-' + i++;
    return id;
  }
  async function guardarProducto(e) {
    e.preventDefault();
    const nombre = $('#prNom').value.trim(), sku = $('#prSku').value.trim();
    if (!nombre) { $('#prErr').textContent = 'Escribe el nombre del producto.'; $('#prErr').hidden = false; return; }
    const dup = Object.values(st.productos).find(p => p.id !== prodId && sku && norm(p.sku) === norm(sku));
    if (dup) { $('#prErr').textContent = 'Ya existe un producto con ese código: ' + dup.nombre; $('#prErr').hidden = false; return; }
    const old = prodId ? st.productos[prodId] : null;
    const p = { ...(old || { id: nuevoProdId(sku, nombre), creado: Date.now(), activo: true }), sku, nombre,
      categoria: $('#prCat').value.trim(), unidad: $('#prUni').value.trim() || 'und',
      precio: leerNum($('#prPre').value) || 0, minimo: leerNum($('#prMin').value) || 0 };
    $('#dlgPr').close();
    await Q.datos.guardarProducto(p);
    const ini = leerNum($('#prIni').value);
    if (!old && ini > 0) await Q.datos.guardarMov(crearMov('entrada', p, ini, { nota: 'Stock inicial', area: '' }));
    toast(old ? 'Producto actualizado' : 'Producto creado');
  }

  // ---------- Movimientos ----------
  function crearMov(tipo, p, cant, o) {
    o = o || {};
    const precio = o.precio != null ? o.precio : Number(p.precio || 0);
    const delta = o.delta != null ? o.delta : TIPOS[tipo].signo * cant;
    return { id: nuevoId(), tipo, prod: p.id, sku: p.sku || '', nombre: p.nombre, cant, delta, precio,
      total: tipo === 'venta' || tipo === 'devolucion' ? Math.round(precio * cant * 100) / 100 : 0,
      area: o.area != null ? o.area : (E.fijo() || ''), resp: o.resp || st.miNombre || '', fecha: o.fecha || hoy(),
      hora: Date.now(), nota: o.nota || '', origen: o.origen || 'manual' };
  }
  // Sube los recibos elegidos (o.archivos) a la carpeta del área del movimiento, después de validar
  async function conRecibos(m, o) {
    if (!o.archivos || !o.archivos.length) return '';
    m.recibos = [];
    for (const file of o.archivos) {
      try { m.recibos.push(await Q.archivos.subirUno(file, m.area || 'general', 'recibos')); }
      catch (e) { return Q.archivos.errorSubida(e, file) + ' No se registró el movimiento.'; }
    }
    return '';
  }
  // Valida y guarda un movimiento; devuelve un texto de error o '' si salió bien
  async function registrar(tipo, txtProd, cantTxt, o) {
    const p = buscarProducto(txtProd);
    if (!p) return 'Elige un producto de la lista.';
    const cant = leerNum(cantTxt), s = stocks()[p.id] || 0;
    if (tipo === 'ajuste') {
      if (!(cant >= 0)) return 'Escribe el stock contado (0 o más).';
      if (cant === s) return 'El stock ya es ' + num(s) + '; no hay nada que ajustar.';
      const m = crearMov('ajuste', p, Math.abs(cant - s), { ...o, delta: cant - s, precio: 0 });
      const e1 = await conRecibos(m, o); if (e1) return e1;
      await Q.datos.guardarMov(m);
      return '';
    }
    if (!(cant > 0)) return 'Escribe una cantidad mayor que cero.';
    if (tipo === 'venta' && cant > s) return `Solo hay ${num(s)} ${p.unidad || ''} disponibles de ${p.nombre}.`;
    const m = crearMov(tipo, p, cant, o);
    const e2 = await conRecibos(m, o); if (e2) return e2;
    await Q.datos.guardarMov(m);
    if (tipo === 'venta') {
      const ns = s - cant, e = estado(p, ns);
      if (e !== 'ok') toast(e === 'agotado' ? `Alerta: ${p.nombre} quedó agotado` : `Alerta: ${p.nombre} quedó con stock bajo (${num(ns)})`);
    }
    return '';
  }

  function abrirMovimiento(tipo) {
    const g = E.esGerente();
    $('#mvTipo').innerHTML = Object.entries(TIPOS).filter(([k]) => g || k !== 'ajuste').map(([k, t]) => `<option value="${k}">${t.n}</option>`).join('');
    $('#mvTipo').value = tipo || 'venta';
    $('#mvProd').value = ''; $('#mvCant').value = ''; $('#mvPre').value = ''; $('#mvNota').value = ''; $('#mvRec').value = '';
    $('#mvFec').value = hoy(); $('#mvResp').value = st.miNombre || '';
    $('#mvAreaW').hidden = !g; $('#mvArea').value = 'tienda';
    $('#mvErr').hidden = true;
    llenarLista(); ajustarMov();
    $('#dlgMv').showModal(); $('#mvProd').focus();
  }
  function ajustarMov() {
    const tipo = $('#mvTipo').value, p = buscarProducto($('#mvProd').value), s = p ? (stocks()[p.id] || 0) : null;
    $('#mvCantL').firstChild.textContent = tipo === 'ajuste' ? 'Stock contado ' : 'Cantidad ';
    $('#mvPreW').hidden = !(tipo === 'venta' || tipo === 'devolucion');
    if (p && !$('#mvPre').value) $('#mvPre').placeholder = String(p.precio || 0);
    $('#mvHint').textContent = p ? `Disponible: ${num(s)} ${p.unidad || ''}${Number(p.minimo) ? ' · mínimo ' + num(p.minimo) : ''}` : '';
  }
  async function guardarMovForm(e) {
    e.preventDefault();
    const tipo = $('#mvTipo').value, p = buscarProducto($('#mvProd').value);
    const pre = $('#mvPre').value.trim() ? leerNum($('#mvPre').value) : (p ? Number(p.precio || 0) : 0);
    const o = { precio: pre, fecha: $('#mvFec').value || hoy(), resp: $('#mvResp').value.trim(), nota: $('#mvNota').value.trim(), archivos: [...$('#mvRec').files] };
    if (E.esGerente()) o.area = tipo === 'ajuste' ? '' : $('#mvArea').value;
    $('#mvOk').disabled = true;
    const err = await registrar(tipo, $('#mvProd').value, $('#mvCant').value, o);
    $('#mvOk').disabled = false;
    if (err) { $('#mvErr').textContent = err; $('#mvErr').hidden = false; return; }
    $('#dlgMv').close();
    toast(TIPOS[tipo].n + ' registrada');
  }

  function init() {
    $('#frmPr').addEventListener('submit', guardarProducto);
    $('#prCan').addEventListener('click', () => $('#dlgPr').close());
    $('#frmMv').addEventListener('submit', guardarMovForm);
    $('#mvCan').addEventListener('click', () => $('#dlgMv').close());
    ['#mvTipo', '#mvProd'].forEach(s => { $(s).addEventListener('input', ajustarMov); $(s).addEventListener('change', ajustarMov); });
    const c = $('#content');
    c.addEventListener('input', e => { if (e.target.id === 'ivQ') { f.q = e.target.value; Q.render(); } });
    c.addEventListener('change', e => {
      if (e.target.id === 'ivCat') { f.cat = e.target.value; Q.render(); }
      if (e.target.id === 'ivEst') { f.est = e.target.value; Q.render(); }
      if (e.target.id === 'ivPer') { f.per = e.target.value; Q.render(); }
    });
    c.addEventListener('click', e => { const r = e.target.closest('[data-prod]'); if (r) abrirProducto(r.dataset.prod); });
  }

  Q.inventario = { TIPOS, PER, stocks, estado, alertas, enPeriodo, movsVisibles, vendido, etiqueta, buscarProducto, llenarLista,
    skeleton, fill, abrirProducto, abrirMovimiento, registrar, crearMov, nuevoProdId, init };
})(window.Q);
