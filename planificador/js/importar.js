// importar.js: el gerente carga de una vez la lista de actividades de un área,
// pegándola (una por línea) o subiendo un archivo CSV / TXT.
// Formato por línea: Actividad ; Responsable ; Fecha ; Notas  (solo la actividad es obligatoria)
window.Q = window.Q || {};
(function (Q) {
  const { EQ, AREAS, $, esc, norm, hoy, fmt, leerFecha, nuevoId, toast } = Q.util;
  const E = Q.estado, st = E.st;
  const CABECERAS = ['actividad', 'actividades', 'titulo', 'tarea', 'tareas', 'descripcion'];
  let desdeCsv = false, filas = [];

  function partir(linea) {
    const sep = linea.includes('\t') ? '\t' : linea.includes(';') ? ';' : (desdeCsv && linea.includes(',')) ? ',' : null;
    const cols = sep ? linea.split(sep) : [linea];
    return cols.map(c => c.trim().replace(/^"(.*)"$/, '$1').replace(/""/g, '"').trim());
  }

  function analizar() {
    const area = $('#mEq').value, defFecha = $('#mFec').value, defResp = $('#mResp').value.trim();
    const existentes = new Set(E.delArea(area).filter(t => t.estado !== 'hecha').map(t => norm(t.titulo)));
    const vistos = new Set();
    filas = [];
    $('#mTxt').value.split(/\r?\n/).forEach((linea, i) => {
      linea = linea.replace(/^\s*([-*•]|\d+[.)])\s+/, '').trim();
      if (!linea) return;
      const c = partir(linea);
      if (!c[0]) return;
      if (i === 0 && CABECERAS.includes(norm(c[0]))) return;
      const titulo = c[0].slice(0, 140), clave = norm(titulo);
      const fechaTxt = c[2] || '', fecha = fechaTxt ? leerFecha(fechaTxt) : defFecha;
      let nota = '';
      if (fechaTxt && !fecha) nota = 'Fecha no reconocida: ' + fechaTxt;
      if (c[3]) nota = (nota ? nota + '. ' : '') + c[3];
      const repetida = existentes.has(clave) || vistos.has(clave);
      vistos.add(clave);
      filas.push({ titulo, resp: (c[1] || defResp).slice(0, 60), fecha: fecha || defFecha, nota: nota.slice(0, 600), repetida });
    });
    pintar(area);
  }

  function pintar(area) {
    const nuevas = filas.filter(f => !f.repetida), rep = filas.length - nuevas.length;
    $('#mOk').disabled = !nuevas.length;
    $('#mOk').textContent = nuevas.length ? `Cargar ${nuevas.length} actividad${nuevas.length > 1 ? 'es' : ''}` : 'Cargar actividades';
    $('#mRes').className = 'imp-res';
    $('#mRes').textContent = filas.length
      ? `${nuevas.length} nueva${nuevas.length === 1 ? '' : 's'} para ${EQ[area].n}${rep ? ` · ${rep} ya existe${rep > 1 ? 'n' : ''} y no se cargará${rep > 1 ? 'n' : ''}` : ''}`
      : 'Pega la lista o sube un archivo para ver la vista previa.';
    const muestra = filas.slice(0, 60);
    $('#mPrev').hidden = !filas.length;
    $('#mPrev').innerHTML = `<table><thead><tr><th>Actividad</th><th>Responsable</th><th>Fecha</th><th></th></tr></thead><tbody>${muestra.map(f =>
      `<tr style="${f.repetida ? 'opacity:.5' : ''}"><td>${esc(f.titulo)}${f.nota ? `<div class="dt" style="white-space:normal">${esc(f.nota)}</div>` : ''}</td><td>${esc(f.resp || 'Sin responsable')}</td><td class="dt">${esc(fmt(f.fecha))}</td><td class="dt">${f.repetida ? 'Ya existe' : ''}</td></tr>`).join('')}
      ${filas.length > muestra.length ? `<tr><td colspan="4" class="dt">y ${filas.length - muestra.length} más…</td></tr>` : ''}</tbody></table>`;
  }

  function abrir() {
    if (!E.esGerente()) return;
    const v = E.vista();
    $('#mEq').value = AREAS.includes(v) ? v : 'ventas';
    $('#mFec').value = hoy();
    $('#mResp').value = '';
    $('#mTxt').value = '';
    $('#mFile').value = '';
    desdeCsv = false; filas = [];
    pintar($('#mEq').value);
    $('#dlgI').showModal(); $('#mTxt').focus();
  }

  async function cargar(e) {
    e.preventDefault();
    const area = $('#mEq').value, nuevas = filas.filter(f => !f.repetida);
    if (!nuevas.length) return;
    const base = Date.now();
    const lista = nuevas.map((f, i) => ({
      id: nuevoId() + i, creada: base + i, titulo: f.titulo, equipo: area, resp: f.resp,
      fecha: f.fecha, estado: 'pendiente', nota: f.nota, hechaEn: null, origen: 'carga'
    }));
    $('#mOk').disabled = true; $('#mCan').disabled = true;
    const ok = await Q.datos.guardarVarias(lista, (n, tot) => { $('#mOk').textContent = `Cargando ${n} de ${tot}…`; });
    $('#mCan').disabled = false;
    if (ok < lista.length) {
      $('#mRes').className = 'imp-res err';
      $('#mRes').textContent = `Se cargaron ${ok} de ${lista.length}. Revisa tu permiso de edición o la conexión e inténtalo de nuevo.`;
      analizar();
      return;
    }
    $('#dlgI').close();
    toast(`Se cargaron ${ok} actividades en ${EQ[area].n}`);
    if (location.hash !== '#' + area) location.hash = area; else Q.render(true);
  }

  function init() {
    $('#mTxt').addEventListener('input', analizar);
    $('#mEq').addEventListener('change', analizar);
    $('#mFec').addEventListener('change', analizar);
    $('#mResp').addEventListener('input', analizar);
    $('#mFile').addEventListener('change', async () => {
      const file = $('#mFile').files[0]; if (!file) return;
      if (/\.xlsx?$/i.test(file.name)) {
        $('#mRes').className = 'imp-res err';
        $('#mRes').textContent = 'Para Excel, guarda la hoja como «CSV» (Archivo › Guardar como) y súbela, o copia las celdas y pégalas aquí.';
        return;
      }
      desdeCsv = /\.csv$/i.test(file.name);
      $('#mTxt').value = await file.text();
      analizar();
    });
    $('#frmI').addEventListener('submit', cargar);
    $('#mCan').addEventListener('click', () => $('#dlgI').close());
  }

  Q.importar = { abrir, init };
})(window.Q);
