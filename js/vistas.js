// vistas.js: dibuja la barra lateral, el encabezado, la pantalla Inicio (gerencia) y cada módulo de área.
window.Q = window.Q || {};
(function (Q) {
  const { EQ, AREAS, ES, ROLN, IC, $, esc, fmt, atrasada, ini, cuenta } = Q.util;
  const E = Q.estado, st = E.st;
  const VERSION = 'v2.0';
  let vistaPrevia = '';

  const orden = k => k === 'hecha'
    ? (a, b) => (b.hechaEn || 0) - (a.hechaEn || 0)
    : (a, b) => (atrasada(b) - atrasada(a)) || String(a.fecha || '9').localeCompare(String(b.fecha || '9')) || (a.creada || 0) - (b.creada || 0);
  const estPill = k => { const e = ES.find(x => x[0] === k) || ES[0]; return `<span class="pill"><span class="dot ${e[0]}"></span>${e[1]}</span>`; };
  const tag = a => `<span class="tag" style="--c:${EQ[a].c}">${EQ[a].n}</span>`;

  function renderNav() {
    const r = E.rol(), v = E.vista();
    if (r === null) { $('#nav').innerHTML = ''; return; }
    const item = (id, label, count) => `<a class="ni" href="#${id}" ${v === id ? 'aria-current="page"' : ''}>${IC[id]}<span>${label}</span>${count != null ? `<span class="ct">${count}</span>` : ''}</a>`;
    const abiertas = a => E.delArea(a).filter(t => t.estado !== 'hecha').length;
    let h = '';
    if (r === 'todos') h += `<div class="sec">General</div><div class="nav">${item('inicio', 'Inicio')}</div>`;
    const mods = r === 'todos' ? AREAS : (r ? [r] : []);
    if (mods.length) h += `<div class="sec">Módulos</div><div class="nav">${mods.map(a => item(a, EQ[a].n, abiertas(a))).join('')}</div>`;
    if (E.puedeInv()) {
      const al = Q.inventario.alertas().length;
      h += `<div class="sec">Ventas e inventario</div><div class="nav">${item('registro', 'Registro de ventas')}`
        + `<a class="ni" href="#inventario" ${v === 'inventario' ? 'aria-current="page"' : ''}>${IC.inventario}<span>Inventario</span>${al ? `<span class="ct alerta-n" title="Productos con alerta">${al}</span>` : ''}</a></div>`;
    }
    if (r === 'todos') {
      h += `<div class="sec">Administración</div><div class="nav">`;
      h += `<button type="button" class="ni" data-accion="importar">${IC.cargar}<span>Cargar actividades</span></button>`;
      if (st.esOwner && st.db) h += `<button type="button" class="ni" data-accion="personas">${IC.personas}<span>Personas y áreas</span></button>`;
      h += `</div>`;
    }
    $('#nav').innerHTML = h;
    $('#sideFoot').textContent = r === '' ? 'Sin área asignada' : ROLN[r] || '';
  }

  function renderTop() {
    const v = E.vista(), r = E.rol();
    const fecha = new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
    if (v === 'inicio') { $('#tTit').textContent = 'Inicio'; $('#tSub').textContent = 'Avance de todas las áreas · ' + fecha; }
    else if (v === 'registro') { $('#tTit').textContent = 'Registro de ventas'; $('#tSub').textContent = 'Ventas y movimientos de productos · ' + fecha; }
    else if (v === 'inventario') { $('#tTit').textContent = 'Inventario'; $('#tSub').textContent = 'Lo vendido y lo que aún se tiene · ' + fecha; }
    else if (v) { $('#tTit').textContent = EQ[v].n; $('#tSub').textContent = 'Labores diarias del área · ' + fecha; }
    else { $('#tTit').textContent = 'Planificador'; $('#tSub').textContent = r === '' ? 'Esperando asignación de área' : 'Cargando…'; }
    $('#hola').textContent = st.miNombre ? 'Hola, ' + st.miNombre.split(' ')[0] : '';
    const ch = $('#rolChip'); ch.hidden = !r; ch.textContent = r ? (r === 'todos' ? 'Gerencia' : EQ[r].n) : '';
    $('#fEst').textContent = (st.modo === 'local' ? 'Modo local: guardado solo en este navegador · ' : st.lento ? 'Conectando con la base de datos… · ' : '') + VERSION;
  }

  function card(t) {
    const e = EQ[t.equipo] || EQ.ventas, i = ES.findIndex(x => x[0] === t.estado), late = atrasada(t);
    return `<article class="card${t.estado === 'hecha' ? ' done' : ''}" draggable="true" data-id="${esc(t.id)}" style="--c:${e.c}" tabindex="0" aria-label="${esc(t.titulo)}">
      <h4>${esc(t.titulo)}</h4>
      ${t.nota ? `<p class="nt">${esc(t.nota)}</p>` : ''}
      <span class="dt${late ? ' late' : ''}">${late ? 'Atrasada · ' : ''}${esc(fmt(t.fecha))}${t.evidencias && t.evidencias.length ? `<span class="clip" title="Evidencias">${IC.clip}${t.evidencias.length}</span>` : ''}</span>
      <div class="cf"><span class="who"><i class="av">${esc(ini(t.resp))}</i>${esc(t.resp || 'Sin responsable')}</span>
        <span class="mv">${i > 0 ? `<button type="button" data-mv="-1" aria-label="Mover a ${ES[i - 1][1]}">‹</button>` : ''}${i < 2 ? `<button type="button" data-mv="1" aria-label="Mover a ${ES[i + 1][1]}">›</button>` : ''}</span></div>
    </article>`;
  }

  function viewInicio() {
    const all = Object.values(st.tareas);
    const areas = AREAS.map(a => {
      const k = cuenta(E.delArea(a));
      return `<a class="area" href="#${a}" style="--c:${EQ[a].c}">
        <span class="nm">${EQ[a].n}<span>Abrir módulo ›</span></span>
        <span class="lbl">Realizadas</span>
        <span class="kp" style="padding:0;border:0;background:none"><span class="v">${k.pct}%<small>${k.h} de ${k.n}</small></span></span>
        <span class="meter" aria-hidden="true"><i class="h" style="width:${k.n ? k.h / k.n * 100 : 0}%"></i><i class="k" style="width:${k.n ? k.c / k.n * 100 : 0}%"></i></span>
        <span class="s"><span>${k.c} en curso</span><span>${k.p} pendientes</span>${k.l ? `<span class="lt">${k.l} atrasada${k.l > 1 ? 's' : ''}</span>` : ''}</span></a>`;
    }).join('');
    const tot = cuenta(all);
    const late = all.filter(atrasada).sort(orden('pendiente'));
    const lateRows = late.map(t => `<tr data-id="${esc(t.id)}"><td data-l="Área">${tag(t.equipo)}</td><td data-l="Actividad">${esc(t.titulo)}</td><td data-l="Responsable">${esc(t.resp || 'Sin responsable')}</td><td data-l="Fecha" class="dt late">${esc(fmt(t.fecha))}</td><td data-l="Estado">${estPill(t.estado)}</td></tr>`).join('');
    const per = {};
    all.forEach(t => { const k = (t.resp || 'Sin responsable') + '|' + t.equipo; (per[k] = per[k] || []).push(t); });
    const perRows = Object.entries(per).sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([k, ls]) => {
      const [n, a] = k.split('|'), c = cuenta(ls);
      return `<tr><td data-l="Persona">${esc(n)}</td><td data-l="Área">${tag(a)}</td><td class="num" data-l="Pendientes">${c.p}</td><td class="num" data-l="En curso">${c.c}</td><td class="num" data-l="Realizadas">${c.h}</td><td class="num" data-l="Atrasadas" style="${c.l ? 'color:var(--late);font-weight:600' : ''}">${c.l}</td></tr>`;
    }).join('');
    const vacioIni = `<div class="emptyb"><b>Todavía no hay actividades</b><span>Usa «Cargar actividades» para subir la lista de cada área, o entra a un módulo y crea la primera.</span></div>`;
    const inv = Q.inventario, al = inv.alertas();
    const vHoy = Object.values(st.movs).filter(m => m.fecha === Q.util.hoy());
    const tHoy = vHoy.reduce((a, m) => a + (m.tipo === 'venta' ? 1 : m.tipo === 'devolucion' ? -1 : 0) * Number(m.total || 0), 0);
    const tMes = Object.values(st.movs).filter(m => inv.enPeriodo(m.fecha, 'mes')).reduce((a, m) => a + (m.tipo === 'venta' ? 1 : m.tipo === 'devolucion' ? -1 : 0) * Number(m.total || 0), 0);
    const panelInv = `<section class="panel"><div class="ph"><h2>Ventas e inventario</h2><div class="grp"><a class="btn" href="#registro" style="display:inline-grid;place-items:center;text-decoration:none">Registro de ventas</a><a class="btn" href="#inventario" style="display:inline-grid;place-items:center;text-decoration:none">Inventario</a></div></div>
      <div class="kpis"><div class="kp"><span class="lbl">Ventas de hoy</span><span class="v">${Q.util.dinero(tHoy)}</span><span class="s">${vHoy.filter(m => m.tipo === 'venta').length} ventas</span></div>
      <div class="kp"><span class="lbl">Ventas del mes</span><span class="v">${Q.util.dinero(tMes)}</span><span class="s">Todas las áreas</span></div>
      <div class="kp${al.some(x => x.e === 'agotado') ? ' late' : ''}"><span class="lbl">Agotados</span><span class="v">${al.filter(x => x.e === 'agotado').length}</span><span class="s">Productos sin stock</span></div>
      <div class="kp${al.some(x => x.e === 'bajo') ? ' late' : ''}"><span class="lbl">Stock bajo</span><span class="v">${al.filter(x => x.e === 'bajo').length}</span><span class="s">En el mínimo o por debajo</span></div></div>
      ${al.length ? `<div class="alertas" style="margin-top:12px">${al.slice(0, 6).map(x => `<button type="button" class="alerta a-${x.e}" data-prod="${esc(x.p.id)}"><b>${esc(x.p.nombre)}</b><span>${x.e === 'agotado' ? 'Agotado' : `Quedan ${Q.util.num(x.s)} · mínimo ${Q.util.num(x.p.minimo)}`}</span></button>`).join('')}${al.length > 6 ? `<a class="alerta" href="#inventario" style="text-decoration:none"><b>Ver ${al.length - 6} más</b><span>En Inventario</span></a>` : ''}</div>` : ''}</section>`;
    return `<section class="panel"><div class="ph"><h2>Resumen por área</h2><div class="grp"><span class="hint">${tot.n} actividades · ${tot.pct}% realizadas en total</span><button type="button" class="btn" data-accion="importar">Cargar actividades</button></div></div><div class="areas">${areas}</div></section>
    ${panelInv}
    <section class="panel"><div class="ph"><h2>Actividades atrasadas<small>${late.length}</small></h2><span class="hint">Pendientes o en curso con fecha vencida</span></div>
      <div class="tw scroll"><table class="stack"><thead><tr><th>Área</th><th>Actividad</th><th>Responsable</th><th>Fecha</th><th>Estado</th></tr></thead><tbody>${lateRows || `<tr><td colspan="5"><div class="emptyb"><b>No hay actividades atrasadas</b><span>Todo lo vencido está al día.</span></div></td></tr>`}</tbody></table></div></section>
    <section class="panel"><div class="ph"><h2>Avance por persona</h2><span class="hint">Todas las fechas</span></div>
      <div class="tw scroll"><table class="stack"><thead><tr><th>Persona</th><th>Área</th><th class="num">Pendientes</th><th class="num">En curso</th><th class="num">Realizadas</th><th class="num">Atrasadas</th></tr></thead><tbody>${perRows || `<tr><td colspan="6">${vacioIni}</td></tr>`}</tbody></table></div></section>
    <details class="panel"><summary>Cómo funciona el planificador</summary><div><ul>
      <li>Cada área tiene su módulo. Un empleado solo ve el módulo de su área; Gerencia ve todos.</li>
      <li>Gerencia puede cargar la lista de actividades de cada área de una vez, pegándola o subiendo un archivo CSV.</li>
      <li>Las actividades pasan por Pendiente, En curso y Realizada. Una actividad sin terminar con fecha vencida aparece como atrasada.</li>
      <li>Las áreas de cada persona se asignan en Administración › Personas y áreas.</li></ul></div></details>`;
  }

  function viewModulo() {
    const f = st.f;
    return `<section class="panel"><div class="ph"><h2>Avance del área</h2><span class="hint" id="kHint"></span></div><div class="kpis" id="kpis"></div></section>
    <section class="panel"><div class="ph"><h2>Actividades<small id="aCount"></small></h2>
      <div class="grp"><div class="seg" role="group" aria-label="Vista"><button type="button" data-vis="tablero" aria-pressed="${f.vis === 'tablero'}">Tablero</button><button type="button" data-vis="lista" aria-pressed="${f.vis === 'lista'}">Lista</button></div>
      ${E.esGerente() ? '<button type="button" class="btn" data-accion="importar">Cargar lista</button>' : ''}
      <button type="button" class="btn pri" data-accion="nueva">+ Nueva actividad</button></div></div>
      <div class="tools">
        <label>Persona <select id="fPer"></select></label>
        <label>Fecha <select id="fFec"><option value="todas">Todas</option><option value="hoy">Hoy</option><option value="semana">Esta semana</option><option value="atrasadas">Atrasadas</option></select></label>
        <span class="q"><input id="fQ" type="search" placeholder="Buscar actividad o persona" aria-label="Buscar"></span>
      </div>
      <div id="zona"></div></section>
    <details class="panel"><summary>Cómo funciona este módulo</summary><div><ul>
      <li>Crea una actividad con «Nueva actividad» y asígnale responsable y fecha.</li>
      <li>Muévela entre columnas arrastrándola o con las flechas ‹ ›. Al marcarla Realizada queda registrada la hora.</li>
      <li>Haz clic en una actividad para editarla o eliminarla. Después de eliminar puedes deshacer.</li></ul></div></details>`;
  }

  function renderModulo(a) {
    const f = st.f, todas = E.delArea(a);
    const base = todas.filter(t => E.pasaFecha(t) && (!f.per || t.resp === f.per)), k = cuenta(base);
    $('#kHint').textContent = { todas: 'Todas las fechas', hoy: 'Hoy', semana: 'Esta semana', atrasadas: 'Solo atrasadas' }[f.fec];
    $('#kpis').innerHTML = `<div class="kp" style="--c:${EQ[a].c}"><span class="lbl">Realizadas</span><span class="v">${k.pct}%<small>${k.h} de ${k.n}</small></span><span class="meter"><i class="h" style="width:${k.n ? k.h / k.n * 100 : 0}%"></i><i class="k" style="width:${k.n ? k.c / k.n * 100 : 0}%"></i></span></div>
      <div class="kp"><span class="lbl">En curso</span><span class="v">${k.c}</span><span class="s">Se están trabajando ahora</span></div>
      <div class="kp"><span class="lbl">Pendientes</span><span class="v">${k.p}</span><span class="s">Aún sin empezar</span></div>
      <div class="kp${k.l ? ' late' : ''}"><span class="lbl">Atrasadas</span><span class="v">${k.l}</span><span class="s">Fecha vencida sin terminar</span></div>`;
    const ppl = [...new Set(todas.map(t => t.resp).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'es'));
    if (f.per && !ppl.includes(f.per)) f.per = '';
    $('#fPer').innerHTML = '<option value="">Todas</option>' + ppl.map(p => `<option${p === f.per ? ' selected' : ''}>${esc(p)}</option>`).join('');
    $('#fFec').value = f.fec;
    if (document.activeElement !== $('#fQ')) $('#fQ').value = f.q;
    $('#gente').innerHTML = ppl.map(p => `<option value="${esc(p)}">`).join('');
    const ls = todas.filter(E.pasa);
    $('#aCount').textContent = ls.length;
    const vacio = !todas.length
      ? (E.esGerente() ? 'Aún no hay actividades en esta área. Usa «Cargar lista» o «Nueva actividad».' : 'Aún no hay actividades en esta área. Crea la primera con «Nueva actividad».')
      : 'Nada aquí con estos filtros.';
    if (f.vis === 'lista') {
      const idx = t => ES.findIndex(e => e[0] === t.estado);
      const rows = [...ls].sort((x, y) => (idx(x) - idx(y)) || orden(x.estado)(x, y)).map(t => `<tr data-id="${esc(t.id)}"><td data-l="Actividad"><b style="font-weight:600">${esc(t.titulo)}</b>${t.nota ? `<div class="dt" style="white-space:normal">${esc(t.nota)}</div>` : ''}</td><td data-l="Responsable">${esc(t.resp || 'Sin responsable')}</td><td data-l="Fecha" class="dt${atrasada(t) ? ' late' : ''}">${atrasada(t) ? 'Atrasada · ' : ''}${esc(fmt(t.fecha))}</td><td data-l="Estado">${estPill(t.estado)}</td></tr>`).join('');
      $('#zona').innerHTML = `<div class="tw scroll"><table class="stack"><thead><tr><th>Actividad</th><th>Responsable</th><th>Fecha</th><th>Estado</th></tr></thead><tbody>${rows || `<tr><td colspan="4"><div class="emptyb"><b>Sin actividades</b><span>${vacio}</span></div></td></tr>`}</tbody></table></div>`;
    } else {
      $('#zona').innerHTML = `<div class="board">${ES.map(([k, n]) => {
        const it = ls.filter(t => t.estado === k).sort(orden(k));
        return `<section class="colm" data-est="${k}" aria-label="${n}"><h3><span class="dot ${k}"></span>${n}<span class="n">${it.length}</span></h3><div class="list">${it.map(card).join('') || `<p class="empty">${k === 'pendiente' || todas.length ? vacio : ''}</p>`}</div></section>`;
      }).join('')}</div>`;
    }
  }

  // render(true) obliga a redibujar la pantalla completa
  function render(forzar) {
    if (forzar) vistaPrevia = '';
    renderNav(); renderTop();
    const r = E.rol(), v = E.vista(), c = $('#content');
    if (r === null || (st.modo === 'cargando' && r !== '')) {
      if (vistaPrevia !== 'carga') {
        vistaPrevia = 'carga';
        c.innerHTML = `<section class="panel"><p class="empty">${st.lento ? 'No se pudo conectar todavía con la base de datos; sigue intentando…' : 'Cargando actividades…'}</p></section>`;
      }
      return;
    }
    if (r === '') {
      vistaPrevia = '';
      c.innerHTML = `<section class="panel"><div class="emptyb"><b>Todavía no tienes un área asignada</b><span>Pide al gerente que te asigne a Ventas, Marketing o Ventas de tienda. Cuando lo haga, aquí aparecerá tu módulo sin recargar la página.</span></div></section>`;
      return;
    }
    if (v === 'inicio') { vistaPrevia = 'inicio'; c.innerHTML = viewInicio(); return; }
    if (v === 'registro' || v === 'inventario') {
      const m = v === 'registro' ? Q.registro : Q.inventario;
      if (vistaPrevia !== v) { vistaPrevia = v; c.innerHTML = m.skeleton(); }
      m.fill(); return;
    }
    if (vistaPrevia !== v) { vistaPrevia = v; st.f.per = ''; st.f.q = ''; c.innerHTML = viewModulo(); }
    renderModulo(v);
  }

  Q.render = render;
})(window.Q);
