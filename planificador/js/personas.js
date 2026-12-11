// personas.js: el dueño de la página asigna a cada persona su área (o Gerencia).
window.Q = window.Q || {};
(function (Q) {
  const { $, toast } = Q.util;
  const st = Q.estado.st;

  async function pintar() {
    const ids = Object.keys(st.miembros).filter(id => id !== st.me);
    let ps = {};
    try { ps = st.user ? await st.user.profiles(ids) : {}; } catch (e) {}
    const box = $('#plist'); box.textContent = '';
    if (!ids.length) {
      const p = document.createElement('p'); p.className = 'empty';
      p.textContent = st.supa ? 'Aún nadie más ha creado su cuenta. Comparte la dirección de la página: cada persona crea su cuenta y aparece aquí.'
        : 'Aún nadie más ha abierto la página. Compártela desde el menú Compartir y cada persona aparecerá aquí.';
      box.append(p); return;
    }
    const nombre = id => String((ps[id] || {}).name || '');
    ids.sort((a, b) => nombre(a).localeCompare(nombre(b), 'es'));
    for (const id of ids) {
      const row = document.createElement('div'); row.className = 'prow';
      const nm = document.createElement('span'); nm.textContent = nombre(id) || 'Persona sin nombre';
      const sm = document.createElement('small'); const d = st.miembros[id].desde;
      sm.textContent = d ? (st.supa ? 'Cuenta creada el ' : 'Entró por primera vez el ') + new Date(d).toLocaleDateString('es') : '';
      nm.append(sm);
      const sel = document.createElement('select'); sel.setAttribute('aria-label', 'Área');
      sel.innerHTML = '<option value="">Sin asignar</option><option value="ventas">Ventas</option><option value="marketing">Marketing</option><option value="tienda">Ventas de tienda</option><option value="todos">Gerencia (ve todo)</option>';
      sel.value = (st.asig[id] && st.asig[id].equipo) || '';
      sel.addEventListener('change', async () => {
        try { await Q.datos.asignar(id, sel.value); toast('Área actualizada'); }
        catch (e) { toast('No se pudo guardar la asignación.'); }
      });
      row.append(nm, sel); box.append(row);
    }
  }

  function abrir() { pintar(); $('#dlgP').showModal(); }
  function refrescar() { if ($('#dlgP').open) pintar(); }
  function init() { $('#bPC').addEventListener('click', () => $('#dlgP').close()); }

  Q.personas = { abrir, refrescar, init };
})(window.Q);
