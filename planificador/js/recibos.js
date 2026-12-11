// recibos.js: recibos (fotos o PDF) adjuntos a las ventas y demás movimientos.
// Se pueden adjuntar al registrar la venta o después, desde la columna «Recibo» de Movimientos.
// Con Supabase van al bucket privado "evidencias", en <área>/recibos/...: cada área solo ve y
// adjunta en lo suyo; Gerencia en todo y es la única que puede quitar un recibo.
window.Q = window.Q || {};
(function (Q) {
  const { $, esc, fmt, num, toast } = Q.util;
  const E = Q.estado, st = E.st;
  let movId = null, subiendo = 0, firmando = false;

  // Puede adjuntar: Gerencia en todo; Ventas / Ventas de tienda en los movimientos de su área
  const puedeAdjuntar = m => Q.datos.puedeSubir() && (E.esGerente() || (!!m.area && m.area === E.fijo()));

  // Celda de la tabla de movimientos
  function celda(m) {
    const n = (m.recibos || []).length;
    if (n) return `<button type="button" class="rc-btn tiene" data-rec="${esc(m.id)}" aria-label="Ver recibos">📎 ${n === 1 ? 'Ver' : n}</button>`;
    return puedeAdjuntar(m) ? `<button type="button" class="rc-btn" data-rec="${esc(m.id)}" aria-label="Adjuntar recibo">+ Adjuntar</button>` : '<span class="dt">—</span>';
  }

  // Texto del botón del formulario de venta con los archivos elegidos
  function etiqueta() {
    const fs = $('#vRec') ? [...$('#vRec').files] : [];
    const l = $('#vRecL'); if (!l) return;
    l.firstChild.textContent = fs.length ? `📎 ${fs.length === 1 ? fs[0].name : fs.length + ' archivos'}` : '📎 Adjuntar';
    l.classList.toggle('on', fs.length > 0); l.title = fs.map(f => f.name).join(', ');
  }

  function pintar() {
    const m = st.movs[movId]; if (!m) { $('#dlgRc').close(); return; }
    const t = (Q.inventario.TIPOS[m.tipo] || { n: m.tipo }).n;
    $('#rcSub').textContent = `${t} de ${num(m.cant)} × ${m.nombre} · ${fmt(m.fecha)}${m.resp ? ' · ' + m.resp : ''}`;
    const recs = m.recibos || [];
    $('#rcList').innerHTML = Q.archivos.htmlLista(recs, E.esGerente(), 'Este movimiento no tiene recibo.');
    // Archivos privados: si a alguno le falta el enlace temporal, se pide y se vuelve a pintar
    if (!firmando && Q.archivos.faltanEnlaces(recs)) {
      firmando = true; const id = movId;
      Q.archivos.firmarTodos(recs).then(() => { firmando = false; if (movId === id && $('#dlgRc').open && !Q.archivos.faltanEnlaces(recs)) pintar(); });
    }
    $('#rcMsg').textContent = subiendo ? 'Subiendo…' : '';
    $('#rcAdd').hidden = !puedeAdjuntar(m) || (m.recibos || []).length >= 10;
  }

  function abrir(id) {
    const m = st.movs[id]; if (!m) return;
    movId = id; subiendo = 0;
    $('#dlgRc').showModal(); pintar();
  }

  async function subir(files) {
    for (const file of files) {
      const m = st.movs[movId]; if (!m) return;
      subiendo++; pintar();
      try {
        const rec = await Q.archivos.subirUno(file, m.area || 'general', 'recibos');
        if (await Q.datos.agregarRecibo(m.id, rec)) toast('Recibo adjuntado');
      } catch (e) { toast(Q.archivos.errorSubida(e, file)); }
      subiendo--; pintar();
    }
  }

  function init() {
    $('#content').addEventListener('click', e => { const b = e.target.closest('[data-rec]'); if (b) abrir(b.dataset.rec); });
    $('#rcFile').addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; subir(fs); });
    $('#rcList').addEventListener('click', async e => {
      const m = st.movs[movId]; if (!m) return;
      const v = e.target.closest('[data-ver]');
      if (v) { Q.archivos.ver(m.recibos[+v.dataset.ver]); return; }
      const q = e.target.closest('[data-quitar]');
      if (q && E.esGerente()) {
        const recibos = m.recibos.filter((_, i) => i !== +q.dataset.quitar);
        if (await Q.datos.guardarMov({ ...m, recibos })) toast('Recibo quitado');
        pintar();
      }
    });
    $('#rcC').addEventListener('click', () => $('#dlgRc').close());
  }

  Q.recibos = { celda, etiqueta, abrir, init };
})(window.Q);
