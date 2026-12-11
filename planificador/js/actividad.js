// actividad.js: formulario para crear, editar y eliminar una actividad (con sus evidencias).
window.Q = window.Q || {};
(function (Q) {
  const { AREAS, $, hoy, nuevoId } = Q.util;
  const E = Q.estado, st = E.st;
  let editId = null;

  function abrir(id) {
    editId = id || null;
    const t = id ? st.tareas[id] : null, v = E.vista();
    $('#dlgT').textContent = t ? 'Editar actividad' : 'Nueva actividad';
    $('#iTit').value = t ? t.titulo : '';
    $('#iEq').value = E.fijo() || (t ? t.equipo : (AREAS.includes(v) ? v : 'ventas'));
    $('#iEq').disabled = !!E.fijo();
    $('#iResp').value = t ? (t.resp || '') : (st.f.per || '');
    $('#iFec').value = t ? (t.fecha || '') : hoy();
    $('#iEst').value = t ? t.estado : 'pendiente';
    $('#iNota').value = t ? (t.nota || '') : '';
    $('#bDel').hidden = !t; $('#err').hidden = true;
    Q.evidencias.cargar(t);
    $('#dlg').showModal(); $('#iTit').focus();
  }

  function init() {
    $('#frm').addEventListener('submit', e => {
      e.preventDefault();
      const tit = $('#iTit').value.trim();
      if (!tit) { $('#err').textContent = 'Escribe el nombre de la actividad.'; $('#err').hidden = false; $('#iTit').focus(); return; }
      if (Q.evidencias.ocupado()) { $('#err').textContent = 'Espera a que terminen de subir las evidencias.'; $('#err').hidden = false; return; }
      const old = editId ? st.tareas[editId] : null, est = $('#iEst').value;
      const t = {
        ...(old || { id: nuevoId(), creada: Date.now() }),
        titulo: tit, equipo: E.fijo() || $('#iEq').value, resp: $('#iResp').value.trim(),
        fecha: $('#iFec').value, estado: est, nota: $('#iNota').value.trim(),
        evidencias: Q.evidencias.actuales()
      };
      if (est === 'hecha' && (!old || old.estado !== 'hecha')) t.hechaEn = Date.now();
      if (est !== 'hecha') t.hechaEn = null;
      $('#dlg').close(); Q.datos.guardar(t);
    });
    $('#bCan').addEventListener('click', () => $('#dlg').close());
    $('#bDel').addEventListener('click', () => { const id = editId; $('#dlg').close(); Q.datos.borrar(id); });
  }

  Q.actividad = { abrir, init };
})(window.Q);
