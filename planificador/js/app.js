// app.js: conecta los botones, el tablero (arrastrar y soltar) y los filtros; arranca la aplicación.
window.Q = window.Q || {};
(function (Q) {
  const { ES, $ } = Q.util;
  const { st, saveF } = Q.estado;
  let dragId = null;

  function acciones(e) {
    const a = e.target.closest('[data-accion]');
    if (!a) return false;
    const k = a.dataset.accion;
    if (k === 'nueva') Q.actividad.abrir();
    else if (k === 'importar') Q.importar.abrir();
    else if (k === 'personas') Q.personas.abrir();
    else if (k === 'excel') Q.excel.abrir();
    else if (k === 'producto') Q.inventario.abrirProducto();
    else if (k === 'movimiento') Q.inventario.abrirMovimiento(Q.estado.vista() === 'registro' ? 'entrada' : 'venta');
    return true;
  }

  function iniciar() {
    Q.util.initToast();
    Q.actividad.init();
    Q.importar.init();
    Q.personas.init();
    Q.evidencias.init();
    Q.inventario.init();
    Q.registro.init();
    Q.recibos.init();
    Q.excel.init();

    const content = $('#content');
    content.addEventListener('click', e => {
      if (acciones(e)) return;
      const sv = e.target.closest('[data-vis]');
      if (sv) {
        st.f.vis = sv.dataset.vis; saveF();
        content.querySelectorAll('[data-vis]').forEach(b => b.setAttribute('aria-pressed', b === sv));
        Q.render(); return;
      }
      const mv = e.target.closest('[data-mv]'), c = e.target.closest('.card');
      if (mv && c) {
        const t = st.tareas[c.dataset.id];
        const i = ES.findIndex(x => x[0] === t.estado) + Number(mv.dataset.mv);
        if (ES[i]) Q.datos.mover(t.id, ES[i][0]);
        return;
      }
      if (c) { Q.actividad.abrir(c.dataset.id); return; }
      const tr = e.target.closest('tr[data-id]');
      if (tr && st.tareas[tr.dataset.id]) Q.actividad.abrir(tr.dataset.id);
    });
    content.addEventListener('change', e => {
      if (e.target.id === 'fPer') { st.f.per = e.target.value; Q.render(); }
      if (e.target.id === 'fFec') { st.f.fec = e.target.value; saveF(); Q.render(); }
    });
    content.addEventListener('input', e => { if (e.target.id === 'fQ') { st.f.q = e.target.value; Q.render(); } });
    content.addEventListener('keydown', e => {
      const c = e.target.closest('.card');
      if (c && e.target === c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); Q.actividad.abrir(c.dataset.id); }
    });

    // Arrastrar y soltar tarjetas entre columnas
    content.addEventListener('dragstart', e => {
      const c = e.target.closest('.card'); if (!c) return;
      dragId = c.dataset.id; c.classList.add('dragging');
      try { e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'move'; } catch (x) {}
    });
    content.addEventListener('dragend', () => {
      dragId = null;
      document.querySelectorAll('.dragging,.over').forEach(x => x.classList.remove('dragging', 'over'));
    });
    content.addEventListener('dragover', e => {
      const col = e.target.closest('.colm'); if (!col || !dragId) return;
      e.preventDefault();
      document.querySelectorAll('.colm.over').forEach(x => x !== col && x.classList.remove('over'));
      col.classList.add('over');
    });
    content.addEventListener('drop', e => {
      const col = e.target.closest('.colm'); if (!col || !dragId) return;
      e.preventDefault(); const id = dragId; dragId = null; col.classList.remove('over');
      Q.datos.mover(id, col.dataset.est);
    });

    $('#nav').addEventListener('click', acciones);
    addEventListener('hashchange', () => Q.render());

    Q.render();
    Q.datos.conectar();
    // Refresca fechas relativas (Hoy, Ayer, atrasadas) cada minuto
    setInterval(() => {
      if (!document.querySelector('dialog[open]') && document.activeElement !== $('#fQ')) Q.render();
    }, 60000);
  }

  iniciar();
})(window.Q);
