// estado.js: estado de la aplicación, roles (quién ve qué) y filtros.
window.Q = window.Q || {};
(function (Q) {
  const { AREAS, ROLN, atrasada, hoy, semana, norm } = Q.util;
  const LSF = 'quixue.planificador.filtros';

  const st = {
    tareas: {},          // id -> actividad
    db: null,            // base de datos compartida (null = modo local)
    modo: 'cargando',    // 'cargando' | 'db' | 'local'
    lento: false,
    user: null, me: null, miNombre: '', esOwner: false,
    asig: {}, asigListo: false,   // asignaciones de área por persona
    miembros: {},                 // personas que han abierto la página
    productos: {},                // id -> producto del inventario
    movs: {},                     // id -> movimiento (venta, entrada, devolución, ajuste)
    supa: false,                  // true = conectado a Supabase
    stockOtros: {},               // Supabase: stock de movimientos de otras áreas que esta persona no ve
    f: { per: '', fec: 'todas', q: '', vis: 'tablero' }
  };
  try {
    const s = JSON.parse(localStorage.getItem(LSF) || '{}');
    if (s.fec) st.f.fec = s.fec;
    if (s.vis) st.f.vis = s.vis;
  } catch (e) {}
  const saveF = () => { try { localStorage.setItem(LSF, JSON.stringify({ fec: st.f.fec, vis: st.f.vis })); } catch (e) {} };

  // rol: 'todos' = Gerencia; un área = solo ese módulo; '' = sin asignar; null = aún no se sabe
  function rol() {
    if (st.modo === 'local' || st.esOwner) return 'todos';
    if (!st.db || !st.asigListo) return null;
    const a = st.asig[st.me];
    return a && ROLN[a.equipo] ? a.equipo : '';
  }
  const fijo = () => { const r = rol(); return r && r !== 'todos' ? r : null; };
  const esGerente = () => rol() === 'todos';
  // Ventas, Ventas de tienda y Gerencia usan el registro de ventas y el inventario; Marketing no
  const puedeInv = () => ['todos', 'ventas', 'tienda'].includes(rol());
  const EXTRA = ['registro', 'inventario'];
  function vista() {
    const r = rol(), h = location.hash.slice(1);
    if (r === 'todos') return ['inicio', ...AREAS, ...EXTRA].includes(h) ? h : 'inicio';
    if (r && puedeInv() && EXTRA.includes(h)) return h;
    return r || null;
  }

  const delArea = a => Object.values(st.tareas).filter(t => t.equipo === a);
  function pasaFecha(t) {
    const f = st.f;
    if (f.fec === 'hoy') return t.fecha === hoy();
    if (f.fec === 'semana') { const [a, b] = semana(); return !!t.fecha && t.fecha >= a && t.fecha <= b; }
    if (f.fec === 'atrasadas') return atrasada(t);
    return true;
  }
  const pasa = t => pasaFecha(t) && (!st.f.per || t.resp === st.f.per) &&
    (!st.f.q || norm(t.titulo + ' ' + (t.nota || '') + ' ' + (t.resp || '')).includes(norm(st.f.q)));

  Q.estado = { st, saveF, rol, fijo, esGerente, puedeInv, vista, delArea, pasaFecha, pasa };
})(window.Q);
