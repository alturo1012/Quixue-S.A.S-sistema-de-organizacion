// supabase.js: conecta el planificador con Supabase (base de datos, inicio de sesión y archivos).
// Se activa solo si js/config.js tiene url y anonKey. Entrega al resto del código los mismos
// objetos que usa dentro de Claude (db, user, assets), así datos.js no cambia de forma de trabajar.
//   · db.collection(n).where(c,'==',v).onSnapshot(cb)  → lee la tabla y se actualiza en vivo (Realtime)
//   · db.doc('tabla/id').get() / set(obj) / delete()     → lee, guarda (upsert) o borra una fila
//   · "asignaciones" y "miembros" se guardan en la tabla perfiles (columna area)
// Quién ve qué lo decide la base de datos con RLS (supabase/01_esquema.sql).
window.Q = window.Q || {};
(function (Q) {
  const CFG = window.QIXUE_SUPABASE || {};
  const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.116.0/dist/umd/supabase.js';
  const BUCKET = 'evidencias';
  const activo = () => !!(CFG.url && CFG.anonKey);

  // Deja solo https://<ref>.supabase.co aunque en config.js se pegue con /rest/v1/, una barra
  // final o la dirección del panel (supabase.com/dashboard/project/<ref>)
  function urlBase(u) {
    u = String(u || '').trim();
    const panel = u.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/i);
    if (panel) return 'https://' + panel[1] + '.supabase.co';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    return new URL(u).origin;
  }
  // La clave secreta / service_role nunca debe ir en la página
  function claveSecreta(k) {
    k = String(k || '').trim();
    if (/^sb_secret_/.test(k)) return true;
    try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch (e) { return false; }
  }

  // Columnas de cada tabla (lo demás que traiga el objeto no se envía)
  const COLS = {
    tareas: ['id', 'titulo', 'equipo', 'resp', 'fecha', 'estado', 'nota', 'evidencias', 'creada', 'hecha_en', 'act', 'origen'],
    productos: ['id', 'sku', 'nombre', 'categoria', 'unidad', 'precio', 'minimo', 'activo', 'creado', 'act', 'origen'],
    movimientos: ['id', 'tipo', 'prod', 'sku', 'nombre', 'cant', 'delta', 'precio', 'total', 'area', 'resp', 'fecha', 'hora', 'nota', 'origen', 'recibos', 'act']
  };
  const NUM = ['precio', 'minimo', 'cant', 'delta', 'total'];

  let sb = null, uid = null, perfil = null, perfiles = {};

  // ---------- Conversión fila ⇄ objeto de la app ----------
  function aApp(tabla, r) {
    const o = { ...r };
    if (tabla === 'tareas') { o.hechaEn = r.hecha_en; delete o.hecha_en; o.fecha = r.fecha || ''; o.evidencias = r.evidencias || []; }
    if (tabla === 'movimientos') o.recibos = r.recibos || [];
    NUM.forEach(k => { if (k in o && o[k] !== null) o[k] = Number(o[k]); });
    return o;
  }
  function aFila(tabla, obj) {
    const o = { ...obj };
    if (tabla === 'tareas') { o.hecha_en = obj.hechaEn ?? null; o.fecha = obj.fecha || null; }
    if (tabla === 'movimientos') o.area = obj.area || '';
    // El enlace temporal de cada archivo no se guarda (vence en 1 hora); se guarda solo su ruta (ref)
    ['evidencias', 'recibos'].forEach(k => { if (Array.isArray(o[k])) o[k] = o[k].map(({ url, ...x }) => x); });
    const f = {};
    COLS[tabla].forEach(k => { if (o[k] !== undefined) f[k] = o[k]; });
    return f;
  }
  const snap = (tabla, filas) => ({
    docs: filas.map(r => { const v = aApp(tabla, r); return { id: String(v.id), data: () => v }; }),
    metadata: { fromCache: false }
  });

  async function leerTodo(tabla, filtro) {
    const out = [];
    for (let desde = 0; ; desde += 1000) {
      let q = sb.from(tabla).select('*').range(desde, desde + 999);
      if (filtro) q = q.eq(filtro[0], filtro[1]);
      const { data, error } = await q;
      if (error) throw error;
      out.push(...data);
      if (data.length < 1000) return out;
    }
  }

  // Stock real (incluye las ventas de otras áreas que esta persona no ve)
  async function leerStock(movsVisibles) {
    const { data, error } = await sb.rpc('stock_productos');
    if (error) return;
    const vis = {};
    movsVisibles.forEach(m => { vis[m.prod] = (vis[m.prod] || 0) + Number(m.delta || 0); });
    const otros = {};
    data.forEach(r => { const d = Number(r.stock) - (vis[r.prod] || 0); if (Math.abs(d) > 1e-9) otros[r.prod] = d; });
    Q.estado.st.stockOtros = otros;
  }

  // ---------- Lectura en vivo ----------
  const refrescos = {};   // tabla -> [funciones que vuelven a leer]
  function refrescar(tabla) { (refrescos[tabla] || []).forEach(f => f()); }

  function enVivo(tabla, filtro, cb, err, transformar) {
    let vivo = true, t = null;
    const leer = async () => {
      try {
        const filas = await leerTodo(tabla, filtro);
        if (tabla === 'movimientos') await leerStock(filas);
        if (vivo) cb(transformar ? transformar(filas) : snap(tabla, filas));
      } catch (e) { if (vivo && err) err(e); }
    };
    const pronto = () => { clearTimeout(t); t = setTimeout(leer, 250); };
    (refrescos[tabla] = refrescos[tabla] || []).push(pronto);
    const canal = sb.channel('c-' + tabla + '-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: tabla }, pronto)
      .subscribe();
    // Las ventas de otras áreas no llegan por Realtime (RLS): el stock se relee cada minuto
    const iv = tabla === 'movimientos' ? setInterval(leer, 60000) : null;
    leer();
    return () => { vivo = false; clearTimeout(t); clearInterval(iv); sb.removeChannel(canal); };
  }

  // asignaciones/{id} = {equipo}  y  miembros/{id} = {desde}, ambos desde perfiles
  function guardarPerfiles(filas) { filas.forEach(p => { perfiles[p.id] = p; }); }
  const deAsig = filas => { guardarPerfiles(filas); return { docs: filas.filter(p => p.area).map(p => ({ id: p.id, data: () => ({ equipo: p.area }) })), metadata: { fromCache: false } }; };
  const deMiembros = filas => { guardarPerfiles(filas); return { docs: filas.map(p => ({ id: p.id, data: () => ({ desde: Date.parse(p.creado) || null, nombre: p.nombre }) })), metadata: { fromCache: false } }; };

  function coleccion(nombre, filtro) {
    return {
      where(c, op, v) { return coleccion(nombre, [c, v]); },
      onSnapshot(cb, err) {
        if (nombre === 'asignaciones') return enVivo('perfiles', null, cb, err, deAsig);
        if (nombre === 'miembros') return enVivo('perfiles', null, cb, err, deMiembros);
        return enVivo(nombre, filtro, cb, err);
      }
    };
  }

  function doc(ruta) {
    const [tabla, id] = ruta.split('/');
    const lanzar = (error, tbl) => { if (error) { refrescar(tbl); throw new Error(error.message || 'error'); } };
    return {
      async get() {
        if (tabla === 'miembros' || tabla === 'asignaciones') return { exists: true, data: () => ({}), metadata: { fromCache: false } };
        const { data, error } = await sb.from(tabla).select('*').eq('id', id).maybeSingle();
        lanzar(error, tabla);
        return { exists: !!data, id, data: () => data && aApp(tabla, data), metadata: { fromCache: false } };
      },
      async set(obj) {
        if (tabla === 'miembros') return;               // el perfil lo crea la base al registrarse
        if (tabla === 'asignaciones') {
          const { error } = await sb.from('perfiles').update({ area: obj.equipo || null }).eq('id', id);
          return lanzar(error, 'perfiles');
        }
        const { error } = await sb.from(tabla).upsert(aFila(tabla, { ...obj, id }));
        lanzar(error, tabla);
      },
      async delete() {
        if (tabla === 'miembros') return;
        if (tabla === 'asignaciones') {
          const { error } = await sb.from('perfiles').update({ area: null }).eq('id', id);
          return lanzar(error, 'perfiles');
        }
        const { error } = await sb.from(tabla).delete().eq('id', id);
        lanzar(error, tabla);
      }
    };
  }

  // ---------- Usuario y archivos ----------
  const user = {
    id: async () => uid,
    isOwner: async () => !!perfil && perfil.area === 'todos',
    me: async () => ({ name: (perfil && perfil.nombre) || '' }),
    profiles: async ids => { const m = {}; ids.forEach(i => { if (perfiles[i]) m[i] = { name: perfiles[i].nombre || perfiles[i].email || '' }; }); return m; }
  };

  const limpiar = n => String(n).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '_').slice(-80);
  const MAX = 20 * 1024 * 1024;   // igual que el límite del bucket en 01_esquema.sql
  const assets = {
    // carpeta = área de la actividad o del movimiento: el archivo va a evidencias/<área>/...
    // sub = subcarpeta opcional ("recibos" para los recibos de ventas)
    async upload(file, carpeta, sub) {
      if (file.size > MAX) throw new Error('muy-grande');
      const area = carpeta || (perfil && perfil.area !== 'todos' && perfil.area) || 'general';
      const ruta = `${area}/${sub ? sub + '/' : ''}${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${limpiar(file.name)}`;
      const { error } = await sb.storage.from(BUCKET).upload(ruta, file, { contentType: file.type || undefined, upsert: false });
      if (error) throw new Error(/row-level|policy|Unauthorized|403/i.test(error.message) ? 'sin-permiso' : /exceeded|too large|413/i.test(error.message) ? 'muy-grande' : error.message);
      return { id: ruta, url: await firmar(ruta), contentType: file.type, sizeBytes: file.size };
    }
  };
  // Los archivos son privados: se ven con un enlace firmado que vence en 1 hora
  async function firmar(ruta) {
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(ruta, 3600);
    return error ? '' : data.signedUrl;
  }

  // Agrega un recibo a un movimiento ya guardado (función agregar_recibo de 04_recibos.sql)
  async function agregarRecibo(id, rec) {
    const { data, error } = await sb.rpc('agregar_recibo', { p_id: id, p_recibo: rec });
    if (error) {
      refrescar('movimientos');
      throw new Error(/agregar_recibo|function/i.test(error.message) && /not find|does not exist|schema cache/i.test(error.message) ? 'falta-sql'
        : /sin-permiso/.test(error.message) ? 'sin-permiso' : error.message);
    }
    return data || [];
  }

  // ---------- Regreso desde el enlace del correo de confirmación ----------
  // Supabase vuelve a la página con #access_token=... (todo bien) o con #error=... (enlace vencido o usado).
  // Se lee antes de crear el cliente y luego se limpia la dirección para que no confunda las secciones (#ventas, etc.).
  function leerRegreso() {
    const h = new URLSearchParams(location.hash.replace(/^#/, '')), q = new URLSearchParams(location.search);
    const p = h.get('error') || h.get('error_code') ? h : q.get('error') || q.get('error_code') ? q : null;
    if (p) {
      const cod = p.get('error_code') || p.get('error') || '';
      return { error: /expired|otp/i.test(cod + p.get('error_description'))
        ? 'El enlace del correo ya se usó o venció. Si ya confirmaste, entra con tu correo y contraseña.'
        : 'No se pudo confirmar con ese enlace. Intenta entrar con tu correo y contraseña.' };
    }
    if (h.get('access_token') || q.get('code')) return { tipo: h.get('type') || q.get('type') || 'signup' };
    return null;
  }
  function limpiarDireccion() { history.replaceState(null, '', location.pathname); }
  // Dirección a la que debe volver el enlace del correo: la misma página donde está publicada
  const direccionPagina = () => location.origin + location.pathname;

  // ---------- Inicio de sesión ----------
  function cargarLib() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    return new Promise((ok, mal) => {
      const s = document.createElement('script'); s.src = LIB;
      s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar la librería de Supabase'));
      document.head.append(s);
    });
  }

  function pantallaLogin(aviso) {
    return new Promise(listo => {
      const w = document.createElement('div'); w.className = 'login';
      w.innerHTML = `<form class="login-c" novalidate>
        <div class="login-b"><span class="logo">PQ</span><div><b>Planificador</b><small>Qixue · Equipos</small></div></div>
        <h2 id="lgT">Iniciar sesión</h2>
        <label id="lgNomW" hidden>Nombre<input id="lgNom" autocomplete="name" maxlength="80"></label>
        <label>Correo<input id="lgMail" type="email" autocomplete="email" required></label>
        <label>Contraseña<input id="lgPass" type="password" autocomplete="current-password" minlength="6" required></label>
        <p class="login-m" id="lgMsg" role="status"></p>
        <button class="btn pri" id="lgOk" type="submit">Entrar</button>
        <button class="btn" id="lgAlt" type="button">Crear una cuenta</button>
      </form>`;
      document.body.append(w);
      const $ = s => w.querySelector(s);
      let registro = false;
      const modo = r => {
        registro = r; $('#lgNomW').hidden = !r;
        $('#lgT').textContent = r ? 'Crear cuenta' : 'Iniciar sesión';
        $('#lgOk').textContent = r ? 'Crear cuenta' : 'Entrar';
        $('#lgAlt').textContent = r ? 'Ya tengo cuenta' : 'Crear una cuenta';
        $('#lgPass').autocomplete = r ? 'new-password' : 'current-password';
        $('#lgMsg').textContent = '';
      };
      $('#lgAlt').addEventListener('click', () => modo(!registro));
      if (aviso) $('#lgMsg').textContent = aviso;
      $('form').addEventListener('submit', async e => {
        e.preventDefault();
        const email = $('#lgMail').value.trim(), password = $('#lgPass').value, nombre = $('#lgNom').value.trim();
        if (!email || password.length < 6) { $('#lgMsg').textContent = 'Escribe tu correo y una contraseña de al menos 6 caracteres.'; return; }
        if (registro && !nombre) { $('#lgMsg').textContent = 'Escribe tu nombre.'; return; }
        $('#lgOk').disabled = true; $('#lgMsg').textContent = registro ? 'Creando cuenta…' : 'Entrando…';
        const r = registro
          ? await sb.auth.signUp({ email, password, options: { data: { nombre }, emailRedirectTo: direccionPagina() } })
          : await sb.auth.signInWithPassword({ email, password });
        $('#lgOk').disabled = false;
        if (r.error) {
          $('#lgMsg').textContent = /Invalid login/i.test(r.error.message) ? 'Correo o contraseña incorrectos.'
            : /not confirmed/i.test(r.error.message) ? 'Confirma tu correo con el enlace que te llegó y vuelve a entrar.'
            : /already registered/i.test(r.error.message) ? 'Ese correo ya tiene cuenta. Inicia sesión.'
            : r.error.message;
          return;
        }
        if (!r.data.session) { modo(false); $('#lgMsg').textContent = 'Cuenta creada. Revisa tu correo, confirma la cuenta y luego entra.'; return; }
        w.remove(); listo(r.data.session);
      });
      $('#lgMail').focus();
    });
  }

  function botonSalir() {
    const hi = document.querySelector('.top .hi');
    if (!hi || hi.querySelector('.salir')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn salir'; b.textContent = 'Salir';
    b.addEventListener('click', async () => { await sb.auth.signOut(); location.reload(); });
    hi.append(b);
  }

  // Devuelve {db, user, assets} cuando la persona ya inició sesión
  async function iniciar() {
    await cargarLib();
    if (claveSecreta(CFG.anonKey)) {
      alert('js/config.js tiene la clave secreta (service_role). Cámbiala por la clave anon / publishable.');
      throw new Error('clave-secreta');
    }
    const regreso = leerRegreso();
    sb = window.supabase.createClient(urlBase(CFG.url), String(CFG.anonKey).trim(), { auth: { persistSession: true, autoRefreshToken: true } });
    let { data: { session } } = await sb.auth.getSession();
    if (regreso) limpiarDireccion();
    if (!session) session = await pantallaLogin(regreso && regreso.error);
    else if (regreso && !regreso.error) setTimeout(() => Q.util.toast('Tu correo quedó confirmado. ¡Bienvenido!'), 600);
    uid = session.user.id;
    const { data } = await sb.from('perfiles').select('*').eq('id', uid).maybeSingle();
    perfil = data || { id: uid, nombre: (session.user.user_metadata || {}).nombre || session.user.email, area: null };
    perfiles[uid] = perfil;
    sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') location.reload(); });
    botonSalir();
    return { db: { collection: n => coleccion(n), doc }, user, assets };
  }

  Q.supa = { activo, iniciar, agregarRecibo, firmar: r => sb ? firmar(r) : Promise.resolve('') };
})(window.Q);
