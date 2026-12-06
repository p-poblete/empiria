# Especificación — Base de calidad: multipágina, herramientas y retiro de la demo

Versión: 0.2 · Fecha: 2026-12-05 · Estado: revisada (pez dorado 1)

Fase 1 de `docs/plan-entrega-final.md`. No añade funcionalidad: deja el código ordenado y verificable antes de las fases 2 y 3.

## 1. Encuadre

- **Objetivo:** cada vista es una página HTML propia servida por `doGet`; el proyecto se sube con `clasp` desde `src/`; ESLint corre en `npm test` y en CI; no queda código ni datos de demostración salvo la simulación de Classroom y `CondicionesPrueba` (se retiran en la fase 3).
- **Usuario:** el docente o director que usa la app; el profesor que evalúa la calidad del código.
- **Métrica de éxito:** `npm test`, `npm run lint` y `npm run test:browser` en verde; `clasp push` sube el proyecto y el despliegue `/dev` abre cada vista por URL con una instancia real.
- **Fecha límite:** domingo 2026-12-06 (entrega final el jueves 2026-12-10).

## 2. Problema

Todo se sirve en una sola página (`Index.html` incluye las 7 vistas y 6 scripts); `Scripts.html` mezcla en 2218 líneas login, tareas, ciclo, plantillas y reportes. Los archivos se copian a mano al editor y `appsscript.json` no está versionado. Hay datos de prueba en el código (`BaseDatos.gs`, 2279 líneas; semillas `DEMO-`), un login simulado y una cuenta fija «Director Investigador · Cuenta de demostración». No hay linter.

## 3. Alcance

- Incluye:
  - Herramientas: ESLint, `clasp`, `src/appsscript.json`.
  - Retiro de la demo: login simulado, cuenta fija, `BaseDatos.gs`, semillas `DEMO-`, opción «Incluir datos de ejemplo», `Demostracion.html`, `servicios-rest/`.
  - Multipágina: router en `doGet`, layout común, una página y un script por vista.
  - Arreglo puntual de la auditoría: `fechaSubida` sin escapar (`Scripts.html:320`).
  - Los datos que `doGet` pasa al cliente se inyectan como JSON en un único `<script type="application/json">`.

### Fuera de alcance

- Simulación de Classroom (`publicarActividadDemo`, `cancelarActividadDemo`) y `CondicionesPrueba.html`: fase 3. Los nombres de endpoints no cambian en esta fase.
- Autorización por roles (`SYS - Usuarios`): fase 3. Aquí solo se muestra el correo del usuario.
- Instancia por ciclo y `esquema.json`: fase 2. Lecturas por posición en `Registro*.gs`: fase 2.
- Contenido nuevo de las vistas Inicio, Ciclo y Clases: fase 3 (se conservan como están).
- Refactor de `RegistroRecoleccion.gs` y de las funciones de descarga de Reportes (`abrirDescarga*`, `datosDescarga*`, `htmlDescargaInvestigador`): no se tocan salvo para moverlas de archivo y quitar `demostracion: true`.

## 4. Criterios de aceptación

Herramientas

- [ ] CA1. `npm run lint` ejecuta ESLint (configuración plana `eslint.config.cjs`, reglas `eslint:recommended`) sobre `src/**/*.gs`, `src/**/*.html` (con `eslint-plugin-html`), `tests/` y `scripts/`. `npm test` ejecuta el lint antes de los tests y CI lo hereda. Cero errores, sin `eslint-disable` en línea ni archivos excluidos de `src/` (salvo `src/estilos/Tailwind.html`, generado).
  - `.gs`: `sourceType: "script"`; globales de Apps Script (`HtmlService`, `SpreadsheetApp`, `DriveApp`, `Session`, `LockService`, `CacheService`, `ScriptApp`, `Utilities`, `PropertiesService`, `Classroom`, `Logger`); `no-undef` desactivado (las funciones de otros `.gs` son globales); `no-unused-vars` con `vars: "local"`.
  - `.html`: globales del navegador más `Alpine`, `google` y los que define `comun/Base` (lista explícita en la configuración: `llamarServidor`, `escaparHtml`, `avisar`, `datosServidor`, `sesionExpirada`, `urlVista`). Las funciones de una página que solo se llaman desde atributos `onclick`/`x-on` no cuentan: `no-unused-vars` con `vars: "local"`. `no-undef` activo.
  - Ningún `<script>` de JavaScript contiene escriptlets `<? … ?>`: los datos del servidor llegan por CA7b.
- [ ] CA2. `src/appsscript.json` versionado: `timeZone: "America/Lima"`, `runtimeVersion: "V8"`, `webapp: { executeAs: "USER_ACCESSING", access: "ANYONE" }`, servicio avanzado Classroom v1 en `dependencies.enabledAdvancedServices`. Sin `oauthScopes` explícitos (los detecta Apps Script).
- [ ] CA3. `.clasp.json` sigue ignorado; se versiona `.clasp.example.json` con `{ "scriptId": "PEGAR_ID", "rootDir": "src" }`. `package.json` añade `@google/clasp` como dependencia de desarrollo y el script `npm run subir` (`clasp push`). El README explica `npx clasp login` (lo hace Piero), copiar el ejemplo y `npm run subir`. `clasp` conserva las carpetas en el nombre: el archivo `src/vistas/Tareas.html` se llama `vistas/Tareas` en Apps Script, y todos los `include()` usan esa ruta.

Retiro de la demo

- [ ] CA4. No existen `src/servidor/BaseDatos.gs`, `src/vistas/Demostracion.html`, `src/vistas/Login.html`, `docs/ESCENARIOS_DEMOSTRACION.md` ni `servicios-rest/`. `crearInstancia` ya no acepta el parámetro de siembra; Config no muestra «Incluir datos de ejemplo»; ninguna semilla escribe filas `DEMO-` en tablas de datos. El reporte por investigador deja de incluir el campo `demostracion: true` (`Scripts.html:1865`). `rg -n "DEMO-|BASE_DATOS_EMPIRIA|iniciarSesion|cerrarSesion|sesionIniciada|demostracion" src` solo encuentra la simulación de Classroom (`TareasServidor.gs`, `FlujosTareas`, `CondicionesPrueba`) y las semillas de `clasesClassroom`, que la fase 3 retira.
- [ ] CA5. Los datos que usaban los tests viven en `tests/fixtures/` (JSON) y los cargan `tests/soporte.cjs` y `scripts/preview.cjs`; ningún archivo de `src/` los lee.
- [ ] CA6. Sin login: `doGet` con una instancia válida abre directamente la vista pedida. La cabecera muestra el correo de `Session.getActiveUser().getEmail()` inyectado por `doGet`, o «Cuenta de Google» si viene vacío. No hay botón «Cerrar sesión».
- [ ] CA6b. Las llamadas a `cerrarSesion()`/`iniciarSesion(…)` de `CondicionesPrueba.html` (líneas 175, 208, 209, 221) y `FlujosTareas.html` (212-213), que simulan la sesión expirada (FA-001, FA-008, FA-019), se sustituyen por `sesionExpirada()` de `comun/Base`. Esta función muestra el aviso «Tu sesión de Google expiró. Recarga la página para continuar.» con un botón «Recargar» que vuelve a cargar la vista actual (`window.top.location.href = urlVista(vistaActual)`), y no lanza errores. La fase 3 la reutiliza cuando `google.script.run` falle por autorización.

Multipágina

- [ ] CA7. `doGet(e)` lee `instancia`, `vista` y `ciclo`. `vista` admite `inicio`, `tareas`, `plantillas`, `reportes`, `ciclo`, `clases`, `configuracion`; vacía, usa `inicio`; desconocida, sirve la página `inicio` (sin error). Sin instancia válida sirve `vistas/Config` como hoy. El título de la pestaña es «<Vista> · Empiria». `ciclo` se valida contra la lista de ciclos de la instancia (CA7b); vacío, desconocido o con otro formato, se usa el vigente, sin error.
- [ ] CA7b. `doGet` inyecta un solo objeto `datos` con `{ vista, ciclo, ciclos: { lista: [{ nombre, estado }], vigente }, usuario: { correo }, urlApp, instancia, configuracionInicial }` dentro de `<script type="application/json" id="datos-servidor"><?!= datos ?></script>`, serializado siempre con `jsonParaHtml_`. `comun/Base` lo lee una vez con `JSON.parse` y lo expone como `datosServidor`. `ciclos` lo calcula el servidor con la misma lógica que `obtenerContextoTareas` (catálogo `ciclosAcademicos` + `CICLO_VIGENTE`), extraída a una función privada común; si el catálogo no se puede leer, `lista` contiene solo el vigente. `urlApp` es `ScriptApp.getService().getUrl()`; en `scripts/preview.cjs` y en los tests, el origen local. Config recibe `motivo` del mismo modo. Ningún valor de la URL se escribe en el HTML sin pasar por `jsonParaHtml_`.
- [ ] CA8. Cada vista tiene una página `src/vistas/<Vista>.html` (documento HTML completo) que incluye las piezas comunes de `src/comun/`: `Cabeza` (meta, estilos, Tailwind, Font Awesome, fuentes), `Barra` (barra lateral con navegación y marca), `Cabecera` (instancia, selector de ciclo, correo) y `Base` (JS común: `llamarServidor`, avisos, escape HTML, tema, plegado de la barra), más su script `src/scripts/<Vista>.html`. Una página no incluye el JS ni el marcado de otra vista. Las subpiezas de una vista (`ReporteCarrera`, `ReporteInvestigador`, `TablaPublicaciones`, `FlujosTareas`, `CondicionesPrueba`) van en `src/vistas/partes/`. Desaparecen `Index.html` y `Scripts.html`. Destino de los archivos compartidos actuales:

  | Hoy | Destino |
  |---|---|
  | `estilos/Estilos.html` (incluye `Tailwind`) | `comun/Estilos.html`, incluido por `comun/Cabeza` |
  | `estilos/Tailwind.html` | `comun/Tailwind.html`; `scripts/compilar-estilos.cjs` y `tests/estilos.test.cjs` apuntan a la ruta nueva |
  | `scripts/Reactivos.html` (`llamarServidor`) | dentro de `comun/Base` |
  | `vistas/Navegacion.html` (store `navegacion`) | se elimina; `comun/Barra` marca la vista actual con `datosServidor.vista`; `sesionIniciada` desaparece |
  | `vistas/Marca.html` | `comun/Marca.html` |
  | `scripts/AlpineSistema.html` (store `sistema`) | `scripts/partes/Sistema.html`, incluido por las páginas que lo usan (Configuración, Reportes) |
  | `scripts/AlpineTareas.html`, `vistas/FlujosTareas.html` (lógica) | `scripts/partes/Tareas.html`, incluido por Tareas y Plantillas |
  | `scripts/AlpineReportes.html` y los bloques de reportes de `Scripts.html` (397-2111) | `scripts/Reportes.html` |
  | `vistas/Config.html` | se queda; sus includes pasan a `comun/Cabeza` y `comun/Base` |
- [ ] CA9. La navegación es por enlaces `<a href target="_top">` generados con `urlVista(vista)` = `datosServidor.urlApp + '?instancia=…&vista=…&ciclo=…'` (parámetros con `encodeURIComponent`); la vista actual se marca con `aria-current="page"`. Cambiar el ciclo en la cabecera recarga la vista actual con el nuevo `ciclo`. Sin `ciclo` en la URL se usa el vigente. El tema y el plegado de la barra persisten en `localStorage`.
- [ ] CA10. `comun/Base` define el store mínimo `ciclo` (`{ lista, actual }`, desde `datosServidor.ciclos` y `datosServidor.ciclo`), del que leen la cabecera y los demás stores; `$store.tareas.ciclos` y `$store.sistema.cicloActivo` dejan de alimentar la cabecera. El resto de stores se definen solo en las páginas que los usan (tabla de CA8): `tareas` en Tareas y Plantillas, `reportes` en Reportes, `sistema` en Configuración y Reportes. No queda el store `navegacion`.
- [ ] CA11. Ningún `innerHTML` inserta datos sin `escaparHtml` (`comun/Base`); en concreto `fechaSubida` (hoy `Scripts.html:320`).

Pruebas

- [ ] CA12. `tests/soporte.cjs` compone cualquier página con un evaluador de plantillas que resuelve `include('ruta')` por ruta relativa a `src/` y sustituye el objeto `datos` (CA7b), construido en los tests con la misma función del servidor que usa `doGet`. `paginaCompuesta({ vista })` devuelve la página de esa vista; `scripts/preview.cjs` sirve `/?vista=…`.
- [ ] CA13. Las pruebas existentes que siguen aplicando pasan adaptadas a su página (las de login se eliminan). Nuevas: (a) `doGet` con cada vista válida, con vista desconocida, sin instancia, con `ciclo` desconocido (usa el vigente) y con `ciclo=</script><script>x()</script>` (el HTML servido no contiene `</script><script>x()`); (b) en navegador, cada página carga sin errores de consola, su enlace de navegación activo tiene `aria-current` y sus enlaces apuntan a `urlApp`; (c) el HTML de una página no contiene IDs del marcado de otra vista (p. ej. la de Tareas no contiene `reporte-carrera`); (d) en Tareas, con la condición «Sesión expirada» activa, publicar muestra el aviso de CA6b sin errores de consola.

## 5. Cortes verticales

| Corte | Qué se puede usar o enseñar al terminarlo | Criterios |
|---|---|---|
| 1 | `npm run lint` en verde y CI; `clasp push` sube el proyecto | CA1–CA3 |
| 2 | Sin login, cuenta fija ni datos de demo; tests con fixtures | CA4–CA6b |
| 3 | Una página por vista navegable por URL, local y en `/dev` | CA7–CA13 |

El corte 1 activa el lint sobre el código actual. Los escriptlets dentro de `<script>` de `Index.html` y `Config.html` se pasan ya a `<script type="application/json">` (adelanto mínimo de CA7b), para que el lint quede en verde desde el primer corte.

Orden 1 → 2 → 3: retirar el login antes simplifica el corte 3. En el corte 3, las rutas de `include()` cambian a la forma con carpeta (CA3) en el mismo commit.

## 6. Decisiones técnicas

- **Stack:** Google Apps Script (V8) + Alpine.js 3 + Tailwind 3 precompilado (sin cambios).
- **Por qué multipágina:** la app se organiza por módulos con poco estado compartido; cada página carga solo su código, que es lo que pide el profesor. Coste aceptado: recarga al navegar; el ciclo viaja en la URL.
- **Datos:** sin cambios en Drive/Sheets en esta fase.
- **Dependencias nuevas (desarrollo):** `eslint`, `@eslint/js`, `eslint-plugin-html`, `globals`, `@google/clasp`. Comprobar versiones vigentes al instalar.

## 7. Datos, privacidad y seguridad

- El correo del usuario se muestra solo en su propia cabecera; no se registra.
- `.clasp.json` (ID del proyecto) y `~/.clasprc.json` (token) nunca se versionan.
- Las fixtures de tests no contienen datos personales reales (nombres inventados).

## 8. Riesgos y supuestos

| Riesgo o supuesto | Probabilidad | Plan si ocurre |
|---|---|---|
| `clasp push` sobrescribe archivos editados a mano en el editor | Media | Antes del primer push, `clasp pull` a una carpeta aparte y comparar; Piero confirma |
| `getActiveUser()` vacío para cuentas fuera del dominio | Alta | Se muestra «Cuenta de Google»; la fase 3 decide el acceso |
| Navegación con `target="_top"` bloqueada en el iframe de Apps Script | Baja | Usar `window.top.location.href` desde un manejador; probar en `/dev` |
| La URL de `/dev` y `/exec` difieren | Segura | Usar `ScriptApp.getService().getUrl()` inyectado por `doGet` |

## 9. Preguntas abiertas

- [ ] `access` del despliegue: `ANYONE` (cualquier cuenta Google) o `DOMAIN` (solo ulasalle) · Piero · antes del corte 1. Por defecto `ANYONE`.

## 10. Revisiones (pez dorado)

| Fecha | Enfoque | Veredicto | Aplicados | Descartados (motivo) |
|---|---|---|---|---|
| 2026-12-05 | funcionalidad | LISTO CON CAMBIOS (0 bloqueantes, 6 importantes, 2 menores) | Login retirado pero llamado desde `CondicionesPrueba`/`FlujosTareas` → CA6b; fuente de ciclos de la cabecera → CA7b + store `ciclo` (CA10); lint con escriptlets y globales HTML → CA1 + JSON inyectado; parámetros de URL sin validar ni escapar → CA7/CA7b + test (a); destino de archivos compartidos → tabla en CA8; `demostracion: true` → CA4; fuente de `urlApp` → CA7b/CA9 | «Descarga duplicada»: no hay duplicación real (son dos pares con datos distintos sobre funciones ya comunes); se retira del alcance |
