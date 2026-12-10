// evidencias.js: fotos y documentos adjuntos a cada actividad como evidencia.
// Con Supabase van al bucket privado "evidencias" (carpeta del área); dentro de Claude
// se suben al almacenamiento de la página (claude.use("assets"));
// fuera de Claude se guardan en el navegador (máx. ~900 KB por archivo).
window.Q = window.Q || {};
(function (Q) {
  const { $, esc, tam, toast } = Q.util;
  const st = Q.estado.st;
  let lista = [], tareaId = null, subiendo = 0;

  // Solo se muestran direcciones seguras: archivos de la página, https o imágenes/PDF en línea
  const urlSegura = u => typeof u === 'string' && (u.startsWith('/_blob/') || u.startsWith('https://') || /^data:(image\/(png|jpe?g|gif|webp)|application\/pdf);/.test(u));
  const esImagen = e => /^image\//.test(e.tipo || '') && urlSegura(e.url);

  function pintar() {
    const box = $('#evList');
    box.innerHTML = lista.map((e, i) => {
      const u = urlSegura(e.url) ? esc(e.url) : '';
      const quien = [e.por, e.fecha ? new Date(e.fecha).toLocaleDateString('es') : ''].filter(Boolean).join(' · ');
      return `<div class="ev">${esImagen(e)
        ? `<button type="button" class="ev-img" data-ver="${i}" aria-label="Ver ${esc(e.nombre)}"><img src="${u}" alt=""></button>`
        : `<a class="ev-doc" ${u ? `href="${u}" target="_blank" rel="noopener"` : ''}>${esc((e.nombre.split('.').pop() || 'doc').slice(0, 4).toUpperCase())}</a>`}
        <div class="ev-i"><b title="${esc(e.nombre)}">${esc(e.nombre)}</b><span>${esc(tam(e.tam || 0))}${quien ? ' · ' + esc(quien) : ''}</span></div>
        <button type="button" class="ev-x" data-quitar="${i}" aria-label="Quitar ${esc(e.nombre)}">×</button></div>`;
    }).join('') || '<p class="empty" style="padding:6px 0;text-align:left">Sin evidencias. Adjunta fotos o documentos (PDF) del trabajo hecho.</p>';
    $('#evMsg').textContent = subiendo ? `Subiendo ${subiendo} archivo${subiendo > 1 ? 's' : ''}…` : '';
    $('#evAdd').hidden = !Q.datos.puedeSubir();
    $('#evNo').hidden = Q.datos.puedeSubir();
  }

  // Si la actividad ya existe, guarda de inmediato para no perder la evidencia
  async function persistir() {
    if (!tareaId || !st.tareas[tareaId]) return;
    await Q.datos.guardar({ ...st.tareas[tareaId], evidencias: lista.slice() });
  }

  async function subir(files) {
    for (const file of files) {
      subiendo++; pintar();
      try {
        const eq = (tareaId && st.tareas[tareaId] && st.tareas[tareaId].equipo) || $('#iEq').value;
        const r = await Q.datos.subirArchivo(file, eq);
        lista.push({ ref: r.ref, url: r.url, nombre: file.name.slice(0, 120), tipo: r.tipo || file.type, tam: r.tam || file.size, fecha: Date.now(), por: st.miNombre || '' });
        await persistir();
      } catch (e) {
        const m = String(e && e.message);
        toast(m === 'muy-grande-local' ? `${file.name} es muy grande para guardarlo en el navegador (máx. 900 KB).`
          : m === 'sin-permiso' ? 'Tu acceso no permite subir archivos. Pide al dueño de la página acceso de Colaborador.'
          : `No se pudo subir ${file.name}. Usa fotos o PDF.`);
      }
      subiendo--; pintar();
    }
  }

  function cargar(t) {
    tareaId = t ? t.id : null; lista = t && Array.isArray(t.evidencias) ? t.evidencias.slice() : []; subiendo = 0; pintar();
    // Supabase: los enlaces a los archivos vencen; se piden de nuevo al abrir la actividad
    if (st.supa) {
      const mia = lista;
      Promise.all(lista.map(async e => { if (e.ref) { const u = await Q.datos.firmar(e.ref); if (u) e.url = u; } }))
        .then(() => { if (lista === mia) pintar(); });
    }
  }
  const actuales = () => lista.slice();
  const ocupado = () => subiendo > 0;

  function init() {
    $('#evFile').addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; subir(fs); });
    $('#evList').addEventListener('click', async e => {
      const v = e.target.closest('[data-ver]');
      if (v) { const ev = lista[+v.dataset.ver]; $('#imgV').src = ev.url; $('#imgT').textContent = ev.nombre; $('#dlgImg').showModal(); return; }
      const q = e.target.closest('[data-quitar]');
      if (q) { lista.splice(+q.dataset.quitar, 1); pintar(); await persistir(); }
    });
    $('#imgC').addEventListener('click', () => $('#dlgImg').close());
  }

  Q.evidencias = { cargar, actuales, ocupado, init };
})(window.Q);
