# Planificador del equipo (Qixue)

Aplicativo web para controlar las labores diarias de las áreas de **Ventas**, **Marketing** y **Ventas de tienda**. Cada actividad tiene responsable, área, fecha y estado (Pendiente, En curso o Realizada).

Versión publicada: https://claude.ai/artifact/KvWBCmm8GVfyDG5dt57YAa

## Estructura del proyecto

```
index.html              Estructura de la página: barra lateral, encabezado, formularios
css/
  estilos.css           Todo el diseño (tema blanco fijo)
js/                     Se cargan en este orden desde index.html
  util.js               Constantes (áreas, estados, iconos) y funciones de fechas, texto y avisos
  estado.js             Estado de la app, roles (quién ve qué) y filtros
  ejemplos.js           Actividades de ejemplo para el modo local (fechas relativas a hoy)
  config.js             URL y clave anon de Supabase (vacío = sin Supabase)
  supabase.js           Conector de Supabase: inicio de sesión, tablas en vivo, archivos de evidencias
  datos.js              Conexión con la base de datos, lectura en vivo y guardado
  vistas.js             Dibuja la barra lateral, el encabezado, Inicio y cada módulo de área
  actividad.js          Formulario para crear, editar y eliminar una actividad
  importar.js           Carga de la lista de actividades de un área (pegar o subir CSV)
  personas.js           Asignación de área a cada persona (solo el dueño)
  evidencias.js         Fotos y documentos (PDF) adjuntos a cada actividad
  inventario.js         Productos, stock, vendido vs. disponible, alertas, formularios de producto y movimiento
  registro.js           Registro de ventas, lista de movimientos y más vendidos
  excel.js              Carga de Excel/CSV para actualizar el inventario (usa SheetJS desde cdnjs)
  app.js                Conecta botones, filtros y arrastrar y soltar; arranca la app
plantilla-actividades.csv  Ejemplo del formato para cargar actividades
plantilla-inventario.xlsx / .csv  Ejemplo del formato para cargar el inventario
inventario-ejemplo.json Productos y movimientos de ejemplo cargados en la base de datos
datos-ejemplo.json      Las actividades de ejemplo cargadas en la base de datos
captura-*.png           Capturas de referencia
supabase/
  01_esquema.sql        Tablas, permisos por área (RLS), stock, bucket de evidencias y Realtime
  02_primer_gerente.sql Convierte tu cuenta en Gerencia (se corre una vez)
  03_datos_ejemplo.sql  Datos de ejemplo opcionales (productos, movimientos y actividades)
```

Cada archivo de `js/` agrega su parte a un objeto global `Q` (`Q.util`, `Q.estado`, `Q.datos`, `Q.render`, `Q.actividad`, `Q.importar`, `Q.personas`). Son scripts normales, no módulos ES, así que funcionan también al abrir `index.html` directamente desde el disco.

## Funciones

- **Módulos por área**: la barra lateral tiene un módulo para cada área, con encabezado, paneles, tablas y pie de página en el estilo de la otra aplicación de la empresa.
- **Empleado**: solo ve el módulo de su área.
- **Gerencia**: ve todos los módulos y la pantalla **Inicio**, con el resumen por área, las actividades atrasadas y el avance por persona.
- **Cargar actividades** (solo Gerencia): se elige el área, se pega una lista (una actividad por línea) o se sube un CSV o TXT con el formato `Actividad ; Responsable ; Fecha ; Notas`. Solo la actividad es obligatoria. Si no se indica responsable o fecha, se usan los que se ponen en el formulario. Las fechas pueden ir como `DD/MM/AAAA` o `AAAA-MM-DD`. Antes de cargar se muestra una vista previa, y las actividades que ya están abiertas en el área se omiten. Desde Excel hay que guardar como CSV, o copiar las celdas y pegarlas.
- Cada módulo muestra indicadores (% realizadas, en curso, pendientes, atrasadas) y la vista **Tablero** (arrastrar o usar ‹ ›) o **Lista**.
- Filtros por persona y fecha, búsqueda, y edición y eliminación con opción de deshacer.
- **Personas y áreas** (solo el dueño de la página): asigna a cada persona su área o «Gerencia».
- **Evidencias**: cada actividad acepta fotos y PDF. Las fotos se ven en miniatura y se amplían con un clic.
- **Registro de ventas** (Ventas, Ventas de tienda y Gerencia): permite registrar una venta en una línea (producto, cantidad, precio y cliente). Muestra las ventas de hoy, de la semana y del mes, los movimientos con filtros y los productos más vendidos. No deja vender más de lo disponible. Gerencia puede anular un movimiento hecho por error.
- **Movimientos**: venta (resta), entrada (suma), devolución (suma) y ajuste por conteo (solo Gerencia).
- **Inventario**: lista de productos con lo vendido en el período, lo disponible, el mínimo, el precio y el estado. Incluye el valor del inventario.
- **Alertas**: un producto queda en «Stock bajo» cuando llega a su mínimo y en «Agotado» cuando llega a 0. Las alertas aparecen en la barra lateral (número en rojo), en Inventario, en Inicio y como aviso al registrar una venta.
- **Cargar Excel** (solo Gerencia): acepta `.xlsx`, `.xls` o `.csv` con las columnas Código, Producto, Categoría, Unidad, Stock, Mínimo y Precio. La columna Stock se puede leer como conteo actual (crea un ajuste por la diferencia) o como entradas (se suman). Antes de guardar se muestra una vista previa. Los productos nuevos se crean solos.
- Quién ve qué: Ventas y Ventas de tienda ven el inventario completo y solo sus propias ventas; Marketing no ve ventas ni inventario; Gerencia ve todo.
- Enlaces directos: `#inicio`, `#ventas`, `#marketing`, `#tienda`, `#registro` e `#inventario`.

## Datos

Dentro de Claude se usa la base de datos de la plataforma (`claude.use("db")`) y la identidad del usuario (`claude.use("user")`). Ahora tiene cargadas 18 actividades de ejemplo (ids `ej01` a `ej18`, con `origen: "ejemplo"` y nombres inventados), que se pueden borrar desde la página. Están también en `datos-ejemplo.json`.

- `tareas/{id}`: una actividad por documento, con los campos `id`, `titulo`, `equipo` (`ventas` | `marketing` | `tienda`), `resp`, `fecha` (AAAA-MM-DD), `estado` (`pendiente` | `curso` | `hecha`), `nota`, `creada`, `hechaEn`, `act` y `origen` (`carga` si vino de una lista).
- `productos/{id}`: `sku`, `nombre`, `categoria`, `unidad`, `precio`, `minimo`, `activo`.
- `movimientos/{id}`: `tipo` (`venta` | `entrada` | `devolucion` | `ajuste`), `prod`, `sku`, `nombre`, `cant`, `delta` (con signo), `precio`, `total`, `area` (`ventas` | `tienda` | vacío = general), `resp`, `fecha`, `hora`, `nota` y `origen`. **El stock de un producto es la suma de los `delta` de sus movimientos**. Así dos personas que venden al mismo tiempo nunca se pisan.
- Evidencias: campo `evidencias` de cada tarea, con `[{ ref, url, nombre, tipo, tam, fecha, por }]`. Dentro de Claude los archivos van al almacenamiento de la página (`claude.use("assets")`).
- `miembros/{idUsuario}`: cada persona se registra sola al abrir la página.
- `asignaciones/{idUsuario}`: `{ equipo }`, que puede ser `ventas`, `marketing`, `tienda` o `todos` (Gerencia). Solo el dueño puede escribirlo.

**Fuera de Claude** (por ejemplo, con Live Server en VS Code o abriendo `index.html` directamente), la página funciona en modo local. Entra como Gerencia, guarda en el `localStorage` del navegador y, si todavía no hay datos guardados, carga automáticamente las actividades, productos y ventas de ejemplo de `js/ejemplos.js`. Las evidencias se guardan en el navegador, con un máximo de unos 900 KB por archivo. Para volver a los ejemplos, borra todas las actividades o ejecuta `localStorage.removeItem('quixue.planificador.v1')` en la consola y recarga la página. Sirve para probar, pero no para uso compartido.

## Conectar con Supabase

Con Supabase cada persona entra con su correo y contraseña, y **la base de datos misma** bloquea lo que no es de su área (no solo la página). No hace falta cuenta de Claude.

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En **SQL Editor › New query** pega todo `supabase/01_esquema.sql` y pulsa **Run**. Crea las tablas `perfiles`, `tareas`, `productos` y `movimientos`, las reglas por área, el cálculo de stock, el bucket privado `evidencias` y los cambios en vivo. Se puede volver a correr sin perder datos.
3. En **Project Settings › API** copia la **Project URL** y la clave **anon public** (o *publishable key*) en `js/config.js`. Nunca uses la clave `service_role`/`secret` en la página.
4. Abre la página, pulsa **Crear una cuenta** y regístrate con tu correo.
5. En el SQL Editor corre `supabase/02_primer_gerente.sql` cambiando el correo por el tuyo. Recarga la página: ya entras como Gerencia.
6. (Opcional) Corre `supabase/03_datos_ejemplo.sql` para tener productos, ventas y actividades de prueba. Se borran con `delete from ... where origen = 'ejemplo'` (está al final del archivo).
7. Cada empleado crea su cuenta en la página. Aparece en **Administración › Personas y áreas**, donde Gerencia le asigna Ventas, Marketing, Ventas de tienda o Gerencia. Mientras no tenga área, no ve nada.

Notas:

- Por defecto Supabase pide confirmar el correo al registrarse. Para pruebas internas se puede apagar en **Authentication › Sign In / Providers › Email › Confirm email**. Si lo dejas, configura **Authentication › URL Configuration › Site URL** con la dirección donde publiques la página.
- Para publicarla basta un hosting de archivos estáticos (Netlify, Vercel, GitHub Pages o el mismo Live Server para pruebas).
- La librería `supabase-js` se carga desde jsDelivr (versión fijada 2.116.0) solo cuando `config.js` tiene datos.
- Las evidencias van a `evidencias/<área>/archivo` y son privadas: la página pide un enlace temporal (1 hora) cada vez que abres una actividad.
- El stock lo calcula la base (`stock_productos()`), así cada área ve el stock real aunque no vea las ventas de las demás. La base también impide vender más de lo disponible.
- Qué puede hacer cada área:

| | Actividades | Inventario | Movimientos | Productos, ajustes, anular, asignar áreas |
|---|---|---|---|---|
| Gerencia | Todas | Ve | Ve y registra todos | Sí |
| Ventas / Ventas de tienda | Solo su área | Ve | Ve los suyos y los generales; registra venta, entrada y devolución de su área | No |
| Marketing | Solo su área | No | No | No |
| Sin área | Nada | No | No | No |

Si `js/config.js` queda vacío, la página sigue funcionando como antes (base de Claude o modo local).

## Limitaciones

- Dentro de Claude, la separación por área la hace la página, porque esa base de datos no bloquea las lecturas por área. Con Supabase la bloquea la base de datos.
- Dentro de Claude, cada persona necesita una cuenta de Claude e invitación como **Colaborador** para crear actividades, subir evidencias y registrar ventas.
- Las evidencias aceptan fotos y PDF. Los archivos de Word o Excel hay que guardarlos como PDF.
- Dentro de Claude, cada movimiento es un documento y la base admite 25.000 documentos en total. Con Supabase el límite es el de tu plan.
- Con Supabase, la página lee cada tabla completa que la persona puede ver. Con muchos miles de ventas convendría paginar por fecha.
