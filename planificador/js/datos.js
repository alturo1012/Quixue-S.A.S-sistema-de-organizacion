// datos.js: conexión con la base de datos, lectura en vivo y guardado.
// Colecciones: tareas (actividades), productos (inventario), movimientos (ventas, entradas,
// devoluciones y ajustes), miembros y asignaciones (quién ve qué).
// Con Supabase configurado (js/config.js) usa Supabase (js/supabase.js);
// si no, dentro de Claude usa claude.use("db") y claude.use("assets") para las evidencias,
// y fuera de Claude guarda todo en el navegador (localStorage).
window.Q = window.Q || {};
(function (Q) {
  const { toast } = Q.util;
  const { st, rol, puedeInv } = Q.estado;
  const LS = { tareas: 'quixue.planificador.v1', productos: 'quixue.planificador.productos', movs: 'quixue.planificador.movs' };
  const COL = { tareas: 'tareas', productos: 'productos', movs: 'movimientos' };
  const lsLoad = k => { try { return JSON.parse(localStorage.getItem(LS[k]) || '{}') || {}; } catch (e) { return {}; } };
  const lsSave = k => {
    try { localStorage.setItem(LS[k], JSON.stringify(st[k])); return true; }
    catch (e) { toast('El navegador no tiene más espacio para guardar. Quita evidencias grandes.'); return false; }
  };
  const aviso = m => toast(m);

  // Guardado genérico de un documento de una colección (k = 'tareas' | 'productos' | 'movs')
  async function poner(k, obj) {
    obj.act = Date.now(); st[k][obj.id] = obj; Q.render();
    if (st.db) {
      try { await st.db.doc(COL[k] + '/' + obj.id).set(obj); }
      catch (e) {
        const m = String(e && e.message || '');
        aviso(/Stock insuficiente/.test(m) ? m : 'No se pudo guardar. Revisa tu permiso de edición o la conexión.');
        return false;
      }
      return true;
    }
    return lsSave(k);
  }
  async function quitar(k, id) {
    delete st[k][id]; Q.render();
    if (st.db) {
      try { await st.db.doc(COL[k] + '/' + id).delete(); }
      catch (e) { aviso('No se pudo eliminar. Revisa tu permiso de edición.'); return false; }
      return true;
    }
    return lsSave(k);
  }

  async function guardar(t) { const ok = await poner('tareas', t); Q.render(); return ok; }

  // Guarda varias actividades nuevas una tras otra; avisa el avance con onPaso(hechas, total)
  async function guardarVarias(lista, onPaso) {
    let ok = 0;
    for (const t of lista) {
      if (await poner('tareas', t)) ok++; else delete st.tareas[t.id];
      onPaso && onPaso(ok, lista.length);
    }
    Q.render();
    return ok;
  }

  async function borrar(id) {
    const t = st.tareas[id]; if (!t) return;
    const ok = await quitar('tareas', id); Q.render();
    if (ok) toast('Actividad eliminada', () => guardar({ ...t }));
  }

  function mover(id, est) {
    const t = st.tareas[id]; if (!t || t.estado === est) return;
    guardar({ ...t, estado: est, hechaEn: est === 'hecha' ? Date.now() : null });
  }

  // Inventario
  async function guardarProducto(p) { const ok = await poner('productos', p); Q.render(); return ok; }
  async function guardarMov(m) { const ok = await poner('movs', m); Q.render(); return ok; }
  async function anularMov(id) { const ok = await quitar('movs', id); Q.render(); return ok; }
  // Lote de cambios (carga de Excel): [{k:'productos'|'movs', obj}]
  async function guardarLote(items, onPaso) {
    let ok = 0;
    for (const it of items) {
      if (await poner(it.k, it.obj)) ok++;
      onPaso && onPaso(ok, items.length);
    }
    Q.render();
    return ok;
  }

  // Evidencias: sube el archivo y devuelve {ref, url}
  // equipo = área de la actividad (con Supabase el archivo se guarda en la carpeta de esa área)
  // carpeta = área (Supabase guarda cada archivo en la carpeta de su área); sub = 'recibos' para recibos de ventas
  async function subirArchivo(file, carpeta, sub) {
    if (st.db) {
      if (!st.assets) throw new Error('sin-permiso');
      const r = st.supa ? await st.assets.upload(file, carpeta, sub) : await st.assets.upload(file);
      return { ref: r.id, url: r.url || ('/_blob/' + r.id), tipo: r.contentType || file.type, tam: r.sizeBytes || file.size };
    }
    if (file.size > 900 * 1024) throw new Error('muy-grande-local');
    const url = await new Promise((ok, mal) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = mal; fr.readAsDataURL(file); });
    return { ref: '', url, tipo: file.type, tam: file.size };
  }
  // Agrega un recibo a un movimiento ya guardado. Con Supabase lo hace la base (cada área solo en lo suyo).
  async function agregarRecibo(id, rec) {
    const m = st.movs[id]; if (!m) return false;
    const recibos = [...(m.recibos || []), rec];
    if (st.supa) {
      st.movs[id] = { ...m, recibos }; Q.render();
      try {
        const guardados = await Q.supa.agregarRecibo(id, rec);
        // la base no guarda el enlace temporal: se conserva el que ya se tiene
        if (st.movs[id]) st.movs[id] = { ...st.movs[id], recibos: guardados.map(g => ({ ...g, url: (recibos.find(x => x.ref === g.ref) || {}).url })) };
        return true;
      } catch (e) {
        if (st.movs[id]) st.movs[id] = { ...st.movs[id], recibos: m.recibos || [] }; Q.render();
        const k = String(e && e.message);
        aviso(k === 'falta-sql' ? 'Falta correr supabase/04_recibos.sql en Supabase para guardar recibos.'
          : k === 'sin-permiso' ? 'Solo puedes adjuntar recibos a los movimientos de tu área.' : 'No se pudo guardar el recibo: ' + k);
        return false;
      }
    }
    return poner('movs', { ...m, recibos });
  }
  const puedeSubir = () => !st.db || !!st.assets;
  // Con Supabase los archivos son privados: renueva el enlace (vence en 1 hora) al abrir una actividad
  const firmar = ref => st.supa && ref ? Q.supa.firmar(ref) : Promise.resolve('');

  async function asignar(id, equipo) {
    if (equipo) await st.db.doc('asignaciones/' + id).set({ equipo, act: Date.now() });
    else await st.db.doc('asignaciones/' + id).delete();
  }

  // Modo local (sin Claude): entra como Gerencia; si el navegador no tiene datos, carga los ejemplos
  function usarLocal() {
    if (st.modo === 'db') return;
    st.modo = 'local';
    st.tareas = lsLoad('tareas'); st.productos = lsLoad('productos'); st.movs = lsLoad('movs');
    if (Q.ejemplos) {
      if (!Object.keys(st.tareas).length) { st.tareas = Q.ejemplos.crear(); lsSave('tareas'); }
      if (!Object.keys(st.productos).length) {
        const inv = Q.ejemplos.inventario(); st.productos = inv.productos; st.movs = inv.movs;
        lsSave('productos'); lsSave('movs');
      }
    }
    Q.render(true);
  }

  // Suscribe solo las actividades que este rol puede ver; se rehace si el rol cambia
  let unsubT = null, subRol, espera = null, invSub = false;
  function leer(s) { const m = {}; s.docs.forEach(x => { const v = { ...x.data() }; v.id = v.id || x.id; m[v.id] = v; }); return m; }
  function suscribir() {
    const r = rol(); if (r === null) return;
    if (r !== subRol) {
      subRol = r; if (unsubT) { unsubT(); unsubT = null; }
      st.tareas = {};
      if (!r) { Q.render(); }
      else {
        const col = st.db.collection('tareas');
        const q = r === 'todos' ? col : col.where('equipo', '==', r);
        try {
          unsubT = q.onSnapshot(s => {
            clearTimeout(espera); st.lento = false;
            st.tareas = leer(s); st.modo = 'db'; Q.render();
          }, () => { clearTimeout(espera); aviso('Se perdió la conexión con la base de datos. Recarga la página más tarde.'); });
        } catch (e) { aviso('No se pudo leer la base de datos.'); }
      }
    }
    // Inventario y movimientos: solo para Ventas, Ventas de tienda y Gerencia
    if (!invSub && puedeInv()) {
      invSub = true;
      st.db.collection('productos').onSnapshot(s => { st.productos = leer(s); Q.render(); }, () => {});
      st.db.collection('movimientos').onSnapshot(s => { st.movs = leer(s); Q.render(); }, () => {});
    }
  }

  async function conectar() {
    let d = null, user = null;
    if (Q.supa && Q.supa.activo()) {
      // Supabase: pide iniciar sesión y no cae al modo local
      try {
        const c = await Q.supa.iniciar();
        d = c.db; user = c.user; st.assets = c.assets; st.supa = true;
      } catch (e) {
        st.modo = 'local'; Q.render(true);
        aviso('No se pudo conectar con Supabase. Revisa js/config.js y tu conexión a internet.');
        return;
      }
    } else {
      espera = setTimeout(() => { if (!st.db) usarLocal(); else { st.lento = true; Q.render(true); } }, 10000);
      try { d = window.claude && window.claude.use ? await window.claude.use('db') : null; } catch (e) { d = null; }
      if (!d) { clearTimeout(espera); usarLocal(); return; }
      try { user = await window.claude.use('user'); } catch (e) { user = null; }
      try { st.assets = await window.claude.use('assets'); } catch (e) { st.assets = null; }
    }
    st.user = user;
    try { st.me = user ? await user.id() : null; } catch (e) { st.me = null; }
    try { st.esOwner = user ? !!(await user.isOwner()) : false; } catch (e) { st.esOwner = false; }
    try { const p = user ? await user.me() : null; st.miNombre = (p && p.name) || ''; } catch (e) { st.miNombre = ''; }
    st.db = d;
    if (st.modo === 'local') { st.modo = 'cargando'; st.tareas = {}; st.productos = {}; st.movs = {}; }

    // Cada persona se registra para que el gerente pueda asignarle un área
    if (st.me && !st.esOwner) {
      d.doc('miembros/' + st.me).get().then(s => {
        if (!s.exists && !s.metadata.fromCache) d.doc('miembros/' + st.me).set({ desde: Date.now() }).catch(() => {});
      }).catch(() => {});
    }
    d.collection('asignaciones').onSnapshot(s => {
      const m = {}; s.docs.forEach(x => { m[x.id] = { ...x.data() }; });
      st.asig = m; st.asigListo = true;
      suscribir(); Q.render(); Q.personas.refrescar();
    }, () => { st.asigListo = true; suscribir(); Q.render(); });
    if (st.esOwner) {
      d.collection('miembros').onSnapshot(s => {
        const m = {}; s.docs.forEach(x => { m[x.id] = { ...x.data() }; });
        st.miembros = m; Q.personas.refrescar();
      }, () => {});
    }
    suscribir(); Q.render();
  }

  Q.datos = { guardar, guardarVarias, borrar, mover, guardarProducto, guardarMov, anularMov, guardarLote, subirArchivo, agregarRecibo, puedeSubir, firmar, asignar, conectar };
})(window.Q);
