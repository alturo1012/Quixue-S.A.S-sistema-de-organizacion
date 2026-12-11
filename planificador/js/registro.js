// registro.js: registro de ventas del día y lista de movimientos (ventas, entradas, devoluciones, ajustes).
// Cada área ve solo sus ventas; Gerencia ve las de todas.
window.Q = window.Q || {};
(function (Q) {
  const { EQ, $, esc, norm, fmt, dinero, num, leerNum, toast } = Q.util;
  const E = Q.estado, st = E.st;
  const I = () => Q.inventario;
  const f = { tipo: '', per: 'semana', area: '', q: '' };

  function skeleton() {
    const g = E.esGerente(), PER = I().PER;
    return `<section class="panel"><div class="ph"><h2>Ventas</h2><span class="hint">${g ? 'Todas las áreas' : 'Tu área: ' + EQ[E.rol()].n}</span></div><div class="kpis" id="rgK"></div></section>
    <section class="panel"><div class="ph"><h2>Registrar venta</h2><span class="hint" id="rgHint">Elige el producto y la cantidad</span></div>
      <form class="venta" id="frmV" novalidate>
        <label class="fld vp">Producto<input id="vProd" list="prodList" placeholder="Código o nombre del producto" autocomplete="off"></label>
        <label class="fld">Cantidad<input id="vCant" inputmode="decimal" placeholder="1"></label>
        <label class="fld">Precio unitario<input id="vPre" inputmode="decimal" placeholder="Precio"></label>
        ${g ? '<label class="fld">Área<select id="vArea"><option value="tienda">Ventas de tienda</option><option value="ventas">Ventas</option></select></label>' : ''}
        <label class="fld vn">Cliente o nota<input id="vNota" maxlength="120" placeholder="Opcional"></label>
        <label class="fld vr">Recibo<span class="rc-pick" id="vRecL">📎 Adjuntar<input id="vRec" type="file" multiple accept="image/*,application/pdf"></span></label>
        <button class="btn pri" type="submit" id="vOk">Registrar venta</button>
      </form>
      <p class="imp-res err" id="vErr" hidden></p>
    </section>
    <section class="panel"><div class="ph"><h2>Movimientos<small id="rgN"></small></h2>
      <div class="grp"><span class="hint" id="rgTot"></span><button type="button" class="btn" data-accion="movimiento">+ Otro movimiento</button></div></div>
      <div class="tools">
        <label>Tipo <select id="rgTipo"><option value="">Todos</option>${Object.entries(I().TIPOS).map(([k, t]) => `<option value="${k}">${t.n}</option>`).join('')}</select></label>
        <label>Período <select id="rgPer">${Object.entries(PER).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
        ${g ? '<label>Área <select id="rgArea"><option value="">Todas</option><option value="ventas">Ventas</option><option value="tienda">Ventas de tienda</option><option value="-">General</option></select></label>' : ''}
        <span class="q"><input id="rgQ" type="search" placeholder="Buscar producto, cliente o persona" aria-label="Buscar movimiento"></span>
      </div>
      <div class="tw scroll"><table class="stack"><thead><tr><th>Fecha</th><th>Tipo</th><th>Producto</th><th class="num">Cantidad</th><th class="num">Total</th><th>Área</th><th>Responsable</th><th>Nota</th><th>Recibo</th></tr></thead><tbody id="rgT"></tbody></table></div>
    </section>
    <section class="panel"><div class="ph"><h2>Más vendidos</h2><span class="hint" id="rgTopH"></span></div><div id="rgTop"></div></section>`;
  }

  function fill() {
    const inv = I(); inv.llenarLista();
    const ms = inv.movsVisibles(), ventas = ms.filter(m => m.tipo === 'venta'), dev = ms.filter(m => m.tipo === 'devolucion');
    const suma = (ls, per) => ls.filter(m => inv.enPeriodo(m.fecha, per)).reduce((a, m) => a + Number(m.total || 0), 0);
    const unid = per => ventas.filter(m => inv.enPeriodo(m.fecha, per)).reduce((a, m) => a + Number(m.cant || 0), 0);
    const nHoy = ventas.filter(m => inv.enPeriodo(m.fecha, 'hoy')).length;
    $('#rgK').innerHTML = `<div class="kp"><span class="lbl">Ventas de hoy</span><span class="v">${dinero(suma(ventas, 'hoy') - suma(dev, 'hoy'))}</span><span class="s">${nHoy} venta${nHoy === 1 ? '' : 's'} registrada${nHoy === 1 ? '' : 's'}</span></div>
      <div class="kp"><span class="lbl">Unidades vendidas hoy</span><span class="v">${num(unid('hoy'))}</span><span class="s">Sin contar devoluciones</span></div>
      <div class="kp"><span class="lbl">Esta semana</span><span class="v">${dinero(suma(ventas, 'semana') - suma(dev, 'semana'))}</span><span class="s">${num(unid('semana'))} unidades</span></div>
      <div class="kp"><span class="lbl">Este mes</span><span class="v">${dinero(suma(ventas, 'mes') - suma(dev, 'mes'))}</span><span class="s">${num(unid('mes'))} unidades</span></div>`;
    $('#rgTipo').value = f.tipo; $('#rgPer').value = f.per; if ($('#rgArea')) $('#rgArea').value = f.area;
    if (document.activeElement !== $('#rgQ')) $('#rgQ').value = f.q;
    const lista = ms.filter(m => (!f.tipo || m.tipo === f.tipo) && inv.enPeriodo(m.fecha, f.per) &&
      (!f.area || (f.area === '-' ? !m.area : m.area === f.area)) &&
      (!f.q || norm(m.nombre + ' ' + m.sku + ' ' + (m.nota || '') + ' ' + (m.resp || '')).includes(norm(f.q))))
      .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || (b.hora || 0) - (a.hora || 0));
    $('#rgN').textContent = lista.length;
    const tot = lista.reduce((a, m) => a + (m.tipo === 'venta' ? 1 : m.tipo === 'devolucion' ? -1 : 0) * Number(m.total || 0), 0);
    $('#rgTot').textContent = 'Total vendido en la lista: ' + dinero(tot);
    const g = E.esGerente();
    $('#rgT').innerHTML = lista.slice(0, 300).map(m => {
      const t = inv.TIPOS[m.tipo] || { n: m.tipo };
      return `<tr${g ? ` data-mov="${esc(m.id)}"` : ''}><td data-l="Fecha" class="dt">${esc(fmt(m.fecha))}</td><td data-l="Tipo"><span class="pill mv-${esc(m.tipo)}"><span class="dot"></span>${esc(t.n)}</span></td><td data-l="Producto">${esc(m.nombre)}</td><td class="num" data-l="Cantidad" style="color:${m.delta < 0 ? 'var(--late)' : 'var(--ok)'}">${m.delta > 0 ? '+' : ''}${num(m.delta)}</td><td class="num" data-l="Total">${m.total ? dinero(m.total) : '—'}</td><td data-l="Área">${m.area ? `<span class="tag" style="--c:${EQ[m.area].c}">${EQ[m.area].n}</span>` : '<span class="dt">General</span>'}</td><td data-l="Responsable">${esc(m.resp || '—')}</td><td data-l="Nota" class="dt" style="white-space:normal">${esc(m.nota || '')}</td><td data-l="Recibo">${Q.recibos.celda(m)}</td></tr>`;
    }).join('') || `<tr><td colspan="9"><div class="emptyb"><b>Sin movimientos</b><span>${ms.length ? 'Nada con estos filtros.' : 'Registra la primera venta arriba.'}</span></div></td></tr>`;
    // Más vendidos del período elegido
    const top = {};
    ventas.filter(m => inv.enPeriodo(m.fecha, f.per)).forEach(m => { top[m.prod] = top[m.prod] || { n: m.nombre, c: 0, t: 0 }; top[m.prod].c += Number(m.cant || 0); top[m.prod].t += Number(m.total || 0); });
    const tl = Object.values(top).sort((a, b) => b.c - a.c).slice(0, 6), mx = tl.length ? tl[0].c : 1;
    $('#rgTopH').textContent = I().PER[f.per];
    $('#rgTop').innerHTML = tl.length ? `<div class="bars">${tl.map(x => `<div class="bar-r"><span class="bn">${esc(x.n)}</span><span class="bt"><i style="width:${x.c / mx * 100}%"></i></span><span class="bv">${num(x.c)} · ${dinero(x.t)}</span></div>`).join('')}</div>` : '<p class="empty">Sin ventas en este período.</p>';
    vHint();
  }

  function vHint() {
    const p = I().buscarProducto($('#vProd').value);
    if (p) {
      const s = I().stocks()[p.id] || 0;
      $('#rgHint').textContent = `${p.nombre}: ${num(s)} ${p.unidad || ''} disponibles · ${dinero(p.precio)} c/u`;
      $('#vPre').placeholder = String(p.precio || 0);
    } else $('#rgHint').textContent = 'Elige el producto y la cantidad';
  }

  async function vender(e) {
    e.preventDefault();
    const p = I().buscarProducto($('#vProd').value);
    const pre = $('#vPre').value.trim() ? leerNum($('#vPre').value) : (p ? Number(p.precio || 0) : 0);
    const o = { precio: pre, nota: $('#vNota').value.trim(), archivos: [...$('#vRec').files] };
    if ($('#vArea')) o.area = $('#vArea').value;
    $('#vOk').disabled = true; $('#vOk').textContent = o.archivos.length ? 'Subiendo recibo…' : 'Registrando…';
    const err = await I().registrar('venta', $('#vProd').value, $('#vCant').value || '1', o);
    $('#vOk').disabled = false; $('#vOk').textContent = 'Registrar venta';
    if (err) { $('#vErr').textContent = err; $('#vErr').hidden = false; return; }
    $('#vErr').hidden = true;
    toast(`Venta registrada: ${p.nombre}${o.archivos.length ? ' (con recibo)' : ''}`);
    $('#vRec').value = ''; Q.recibos.etiqueta();
    $('#vProd').value = ''; $('#vCant').value = ''; $('#vPre').value = ''; $('#vNota').value = '';
    vHint(); $('#vProd').focus();
  }

  let anularId = null;
  function init() {
    const c = $('#content');
    c.addEventListener('submit', e => { if (e.target.id === 'frmV') vender(e); });
    c.addEventListener('input', e => {
      if (e.target.id === 'vProd') vHint();
      if (e.target.id === 'rgQ') { f.q = e.target.value; Q.render(); }
    });
    c.addEventListener('change', e => {
      if (e.target.id === 'rgTipo') { f.tipo = e.target.value; Q.render(); }
      if (e.target.id === 'rgPer') { f.per = e.target.value; Q.render(); }
      if (e.target.id === 'rgArea') { f.area = e.target.value; Q.render(); }
      if (e.target.id === 'vRec') Q.recibos.etiqueta();
    });
    // Gerencia puede anular un movimiento registrado por error
    c.addEventListener('click', e => {
      if (e.target.closest('[data-rec]')) return;   // botón de recibo (js/recibos.js)
      const r = e.target.closest('[data-mov]'); if (!r) return;
      const m = st.movs[r.dataset.mov]; if (!m) return;
      anularId = m.id;
      $('#anTxt').textContent = `${(I().TIPOS[m.tipo] || { n: m.tipo }).n} de ${num(m.cant)} × ${m.nombre} (${fmt(m.fecha)}${m.resp ? ', ' + m.resp : ''}). Al anularlo, el stock se corrige.`;
      $('#dlgAn').showModal();
    });
    $('#anCan').addEventListener('click', () => $('#dlgAn').close());
    $('#anOk').addEventListener('click', async () => {
      const m = st.movs[anularId]; $('#dlgAn').close(); if (!m) return;
      if (await Q.datos.anularMov(m.id)) toast('Movimiento anulado', () => Q.datos.guardarMov({ ...m }));
    });
  }

  Q.registro = { skeleton, fill, init };
})(window.Q);
