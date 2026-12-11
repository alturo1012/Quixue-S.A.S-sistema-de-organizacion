// evidencias.js: fotos y documentos adjuntos a cada actividad como evidencia.
// Con Supabase van al bucket privado "evidencias" (carpeta del área); dentro de Claude
// se suben al almacenamiento de la página (claude.use("assets"));
// fuera de Claude se guardan en el navegador (máx. ~900 KB por archivo).
window.Q = window.Q || {};
(function (Q) {
  const { $, esc, tam, toast } = Q.util;
  const st = Q.estado.st;
  let lista = [], tareaId = null, subiendo = 0;

  // ---------- Piezas comunes para archivos adjuntos (evidencias y recibos) ----------
  // Solo se muestran direcciones seguras: archivos de la página, https o imágenes/PDF en línea
  const urlSegura = u => typeof u === 'string' && (u.startsWith('/_blob/') || u.startsWith('https://') || /^data:(image\/(png|jpe?g|gif|webp)|application\/pdf);/.test(u));
  const esImagen = e => /^image\//.test(e.tipo || '') && urlSegura(e.url);
  const ACEPTA = /^(image\/|application\/pdf$)/;
  // Enlaces temporales ya pedidos (Supabase), por ruta del archivo
  const enlaces = {};
  const url = e => e.url || enlaces[e.ref] || '';

  // Lista de archivos: miniatura (foto) o etiqueta (PDF), nombre, tamaño, quién y cuándo
  function htmlLista(ls, quitar, vacio) {
    return ls.map((e, i) => {
      if (!e.url && enlaces[e.ref]) e.url = enlaces[e.ref];
      const u = urlSegura(e.url) ? esc(e.url) : '';
      const quien = [e.por, e.fecha ? new Date(e.fecha).toLocaleDateString('es') : ''].filter(Boolean).join(' · ');
      const ext = esc((String(e.nombre).split('.').pop() || 'doc').slice(0, 4).toUpperCase());
      return `<div class="ev">${esImagen(e)
        ? `<button type="button" class="ev-img" data-ver="${i}" aria-label="Ver ${esc(e.nombre)}"><img src="${u}" alt=""></button>`
        : u ? `<a class="ev-doc" href="${u}" target="_blank" rel="noopener" aria-label="Abrir ${esc(e.nombre)}">${ext}</a>`
          : `<span class="ev-doc cargando" title="Cargando…">${ext}</span>`}
        <div class="ev-i">${u ? `<a href="${u}" target="_blank" rel="noopener" title="Abrir ${esc(e.nombre)}">${esc(e.nombre)}</a>` : `<b title="${esc(e.nombre)}">${esc(e.nombre)}</b>`}<span>${esc(tam(e.tam || 0))}${quien ? ' · ' + esc(quien) : ''}</span></div>
        ${quitar ? `<button type="button" class="ev-x" data-quitar="${i}" aria-label="Quitar ${esc(e.nombre)}">×</button>` : ''}</div>`;
    }).join('') || `<p class="empty" style="padding:6px 0;text-align:left">${vacio}</p>`;
  }
  // Supabase: los archivos son privados y su enlace vence; se pide uno nuevo al mostrarlos
  async function firmarTodos(ls) {
    if (!st.supa) return;
    await Promise.all(ls.map(async e => { if (e.ref) { const u = await Q.datos.firmar(e.ref); if (u) { e.url = u; enlaces[e.ref] = u; } } }));
  }
  const faltanEnlaces = ls => !!st.supa && ls.some(e => e.ref && !url(e));
  function ver(e) { $('#imgV').src = e.url; $('#imgT').textContent = e.nombre; $('#dlgImg').showModal(); }
  function errorSubida(e, file) {
    const m = String(e && e.message);
    return m === 'muy-grande-local' ? `${file.name} es muy grande para guardarlo en el navegador (máx. 900 KB).`
      : m === 'muy-grande' ? `${file.name} pesa más de 20 MB. Reduce la foto o el PDF.`
      : m === 'tipo' ? `${file.name} no es foto ni PDF. Guárdalo como PDF o toma una foto.`
      : m === 'sin-permiso' ? 'Tu acceso no permite subir este archivo. Revisa con Gerencia que tengas un área asignada.'
      : `No se pudo subir ${file.name}. Revisa la conexión e intenta de nuevo.`;
  }
  // Sube un archivo y devuelve la ficha que se guarda en la actividad o el movimiento
  async function subirUno(file, carpeta, sub) {
    if (!ACEPTA.test(file.type || '')) throw new Error('tipo');
    const r = await Q.datos.subirArchivo(file, carpeta, sub);
    if (r.ref && r.url) enlaces[r.ref] = r.url;
    return { ref: r.ref, url: r.url, nombre: file.name.slice(0, 120), tipo: r.tipo || file.type, tam: r.tam || file.size, fecha: Date.now(), por: st.miNombre || '' };
  }
  Q.archivos = { htmlLista, firmarTodos, faltanEnlaces, ver, errorSubida, subirUno };

  // ---------- Evidencias de una actividad ----------
  function pintar() {
    $('#evList').innerHTML = htmlLista(lista, true, 'Sin evidencias. Adjunta fotos o documentos (PDF) del trabajo hecho.');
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
        lista.push(await subirUno(file, eq));
        await persistir();
      } catch (e) { toast(errorSubida(e, file)); }
      subiendo--; pintar();
    }
  }

  function cargar(t) {
    tareaId = t ? t.id : null; lista = t && Array.isArray(t.evidencias) ? t.evidencias.slice() : []; subiendo = 0; pintar();
    // Supabase: los enlaces a los archivos vencen; se piden de nuevo al abrir la actividad
    if (st.supa) { const mia = lista; firmarTodos(lista).then(() => { if (lista === mia) pintar(); }); }
  }
  const actuales = () => lista.slice();
  const ocupado = () => subiendo > 0;

  function init() {
    $('#evFile').addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; subir(fs); });
    $('#evList').addEventListener('click', async e => {
      const v = e.target.closest('[data-ver]');
      if (v) { ver(lista[+v.dataset.ver]); return; }
      const q = e.target.closest('[data-quitar]');
      if (q) { lista.splice(+q.dataset.quitar, 1); pintar(); await persistir(); }
    });
    $('#imgC').addEventListener('click', () => $('#dlgImg').close());
  }

  Q.evidencias = { cargar, actuales, ocupado, init };
})(window.Q);
