// config.js: conexión con Supabase.
// Copia aquí los datos de tu proyecto (Supabase › Project Settings › API):
//   url     = "Project URL"           p. ej. https://abcdefghijkl.supabase.co
//   anonKey = "anon public" (o "publishable key")
// La clave anon es pública por diseño: la seguridad la ponen las políticas RLS de supabase/01_esquema.sql.
// NUNCA pongas aquí la clave "service_role" / "secret".
// Si los dos campos quedan vacíos, la página funciona como antes: dentro de Claude usa su base
// de datos y fuera de Claude guarda en el navegador (modo local con datos de ejemplo).
window.QIXUE_SUPABASE = {
  url: 'https://ispeclmcdmcdsxahbgop.supabase.co/rest/v1/',
  anonKey: 'sb_publishable_9yEpMRasPwhFPUNf0QEY1Q_MDKYSOgT'
};
