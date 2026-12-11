// util.js: constantes del negocio y funciones de apoyo (fechas, texto, avisos).
window.Q = window.Q || {};
(function (Q) {
  const EQ = {
    ventas: { n: 'Ventas', c: 'var(--ven)' },
    marketing: { n: 'Marketing', c: 'var(--mkt)' },
    tienda: { n: 'Ventas de tienda', c: 'var(--tie)' }
  };
  const AREAS = ['ventas', 'marketing', 'tienda'];
  const ES = [['pendiente', 'Pendiente'], ['curso', 'En curso'], ['hecha', 'Realizada']];
  const ROLN = { ventas: 'Área: Ventas', marketing: 'Área: Marketing', tienda: 'Área: Ventas de tienda', todos: 'Gerencia' };
  const IC = {
    inicio: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    ventas: '<svg viewBox="0 0 24 24"><path d="M4 19V10M10 19V5M16 19v-7M22 19H2"/></svg>',
    marketing: '<svg viewBox="0 0 24 24"><path d="M3 10v4h4l6 4V6L7 10zM17 9a4 4 0 0 1 0 6"/></svg>',
    tienda: '<svg viewBox="0 0 24 24"><path d="M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18M9 20v-6h6v6"/></svg>',
    personas: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.5.6 4 2.8 4 6"/></svg>',
    registro: '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3"/></svg>',
    inventario: '<svg viewBox="0 0 24 24"><path d="M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8"/></svg>',
    clip: '<svg viewBox="0 0 24 24"><path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/></svg>',
    cargar: '<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/></svg>'
  };

  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const hoy = () => ymd(new Date());
  const semana = () => {
    const d = parse(hoy()), w = (d.getDay() + 6) % 7;
    const a = new Date(d); a.setDate(d.getDate() - w);
    const b = new Date(a); b.setDate(a.getDate() + 6);
    return [ymd(a), ymd(b)];
  };
  const fmt = s => {
    if (!s) return 'Sin fecha';
    const t = hoy(); if (s === t) return 'Hoy';
    const diff = Math.round((parse(s) - parse(t)) / 864e5);
    if (diff === 1) return 'Mañana';
    if (diff === -1) return 'Ayer';
    return parse(s).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });
  };
  // Acepta AAAA-MM-DD o DD/MM/AAAA; devuelve AAAA-MM-DD o '' si no es válida
  const leerFecha = s => {
    s = String(s || '').trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) return m[1] + '-' + pad(+m[2]) + '-' + pad(+m[3]);
    m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if (m) return m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]);
    return '';
  };
  const atrasada = t => t.estado !== 'hecha' && t.fecha && t.fecha < hoy();
  const ini = n => norm(n).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  const cuenta = ls => {
    const h = ls.filter(t => t.estado === 'hecha').length, c = ls.filter(t => t.estado === 'curso').length;
    return { n: ls.length, h, c, p: ls.length - h - c, l: ls.filter(atrasada).length, pct: ls.length ? Math.round(h / ls.length * 100) : 0 };
  };
  // Dinero y cantidades (moneda genérica con símbolo $)
  const dinero = n => '$' + Number(n || 0).toLocaleString('es', { maximumFractionDigits: 0 });
  const num = n => Number(n || 0).toLocaleString('es', { maximumFractionDigits: 2 });
  const leerNum = v => {
    if (typeof v === 'number') return v;
    let s = String(v ?? '').trim().replace(/[$\s]/g, '');
    if (!s) return NaN;
    // 1.234,56 -> 1234.56 ; 1,234.56 -> 1234.56 ; 1.500 -> 1500
    if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (s.includes(',')) s = /,\d{3}$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return Number(s);
  };
  const mes = () => hoy().slice(0, 7);
  const tam = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const nuevoId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  let tTimer = null, tFn = null;
  function toast(msg, fn) {
    $('#tTxt').textContent = msg; tFn = fn || null; $('#tBtn').hidden = !fn;
    $('#toast').classList.add('on'); clearTimeout(tTimer);
    tTimer = setTimeout(() => $('#toast').classList.remove('on'), 6000);
  }
  function initToast() {
    $('#tBtn').addEventListener('click', () => { const fn = tFn; tFn = null; $('#toast').classList.remove('on'); fn && fn(); });
  }

  Q.util = { EQ, AREAS, ES, ROLN, IC, $, esc, norm, ymd, parse, hoy, semana, fmt, leerFecha, atrasada, ini, cuenta, nuevoId, toast, initToast, dinero, num, leerNum, mes, tam };
})(window.Q);
