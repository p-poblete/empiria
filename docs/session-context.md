# Rendimiento de carga (2026-12-11)

- Medido en /dev (Playwright, Navigation Timing): `doGet` tardaba 15,7 s (Tareas) y 22,8 s (Reportes) porque siempre corría `validarInstancia_` (auditoría completa: Drive + 3 libros) sin usar la caché de 5 min. Reportes sumaba después llamadas de 8,9 s y 2,2 s.
- Cambio: `recordarInstancia_` guarda también `pagina` (nombre y carpeta Plantillas del ciclo activo); `doGet` usa `validacionGuardada_` si hay caché 'ok' (salvo `vista=config`) y no renueva su plazo. Test nuevo en `paginas.test.cjs`. `npm test` 172/172, navegador 39/39, subido a /dev (HEAD; @15 sin tocar). Sin commit.
- Resultado: `doGet` de Reportes 3,8 s con caché; la primera carga tras 5 min sigue auditando (~20 s). Siguen lentas las llamadas de Reportes (6 s + 1,9 s).
- Ronda 2: caché de instancia/esquema a 30 min (`SEGUNDOS_CACHE_INSTANCIA_`), roles siguen en 5 min (`SEGUNDOS_CACHE_ROL_`); `leerFilasInstancia_` lee cada pestaña con un solo `getDataRange().getValues()`; Reportes pide catálogos en paralelo con los datos. 172/172, navegador 39/39, en /dev.
- Perfil real de `obtenerDatosReportes`: servidor 3,2–5,4 s (`abrirInstanciaCiclo_` 0,5–1,6 s por abrir `SYS - Ciclos`; 15 pestañas × ~150 ms); cada `google.script.run` cuesta ~1,5 s de ida y vuelta aunque no haga nada.
- Resultado en caliente: Reportes con datos a los ~10 s desde el clic (antes ~35 s).
- Ronda 3: lista de ciclos en caché (`ciclosInstanciaGuardados_`, clave `EMPIRIA_CICLOS_`, la borra `olvidarInstancia_`) para lecturas, `doGet` y comparativo; escrituras, vista Ciclo y publicar leen `SYS - Ciclos`. 173/173, navegador 39/39, en /dev: `doGet` ~2 s en todas las vistas.
- Commits en `feat/flujos-reales`: `75f7fa2` (trabajo de entrega del 10/12) y `b646001` (rendimiento), con push. Despliegue nuevo @16 «Presentación 2026-12-11» (`AKfycbz0ePZinPRBj-CqTj1pvH6rUXqyPIksV8PPSyK-N1RL0i-phMezNelAPTBKnVBx_RvqvQ`, /exec); las 7 vistas cargan sin errores (3–3,6 s; Reportes con datos ~9 s; la primera tras desplegar ~10 s). @15 sin tocar. `docs/entrega/` (PDF generados) y `docs/CONSIGNA_INSTANCIAS.*` quedan sin seguimiento.
- Siguiente posible: leer las 15 pestañas en una petición con el servicio avanzado Sheets (`Values.batchGet`; ojo: fechas llegan como número serial); catálogos dentro de `doGet` para ahorrar la llamada.

# Entrega final: documentos de CU (2026-12-10)

- Seis CU (000–005) en `docs/GCC_Empiria_CU-00X.md`, ajustados a la implementación; PDF en `docs/entrega/` con `node scripts/cu-pdf.cjs` (necesita `EMPIRIA_CHROMIUM_PATH`). Sin commit.
- Parámetros `HORA_ENTREGA`, `INSTRUCCIONES_TAREA` y `MAX_PLANTILLAS` (`PARAMETROS_PREDETERMINADOS_`): se siembran en raíces nuevas; en las anteriores se muestran y se escriben al guardar. Verificado: `npm test` 170/170, navegador 39/39.
- Publicada la versión @13 «Entrega final 2026-12-10» (remoto idéntico a `src/`), sin abrirla aún en el navegador.
- EG de los CU (1 revisor): listo con cambios, sin bloqueantes; aplicados los 4 importantes y los menores de contenido. Descartado: documentar modo oscuro, barra y atajos (no son del flujo).
- Recolección real de Davis verificada (1 recolectada, 0 errores). El desplegable de registros salía vacío: la fórmula de `SYS - Listas` daba `#ERROR!` por separar con «,»; ahora «;». Además, sin registro elegido se enlaza si la sección tiene uno solo. Reportes muestra también a quien aportó registros sin ficha. `npm test` 171/171, navegador 39/39; mismo despliegue, ahora @15.
- Pendiente: compartir Apps Script e instancia con el docente, commit y push.

# Captura asistida y entrega de Davis (2026-12-10)

- La primera entrega de la cuenta de prueba (tarea del 08/12) no se recolecta: pestañas renombradas (ya se restauran solas por ID de pestaña) e ID inventados en Participantes/Actividades. Se sustituye por «Prueba Empiria 2 — Proyectos internos y Semilleros (2026-12-10)», vence 12/12.
- Permisos: el estudiante es editor de las protecciones de su copia de Classroom; no se pueden imponer. Lo decide el servidor (`src/servidor/RegistroReglas.gs`): desplegables en la copia y `validarDatosRegistro_` antes de escribir (error con hoja/fila/columna).
- Participantes/Actividades enlazan por el nombre del registro (hoja oculta `SYS - Listas`); personas, por nombre. Listas abiertas (sugerencias sin fuente oficial): `LISTAS_ABIERTAS_`.
- Verificado: `npm test` 169/169, navegador 39/39, subido a /dev; validaciones revisadas en la copia publicada. Sin commit.
- Pendiente: Davis entrega → recolectar → Reportes. `LEER PRIMERO` nuevo solo sale en ciclos nuevos o Registro recreado. `prepararReferenciasEntregaRegistro_` sigue sin uso.

# Fase 4 — cierre (2026-12-08)

- Revisión visual (linceo, 2 iteraciones) de las 8 vistas a 1280/390 px: la cabecera se encogía en vistas largas (`flex-shrink: 0` en `.glass-header`); menú móvil en 4 columnas (la regla efectiva está en el segundo `@media (max-width: 767px)` de Estilos, ~l. 544); pestañas de Reportes en una línea con scroll; botones de Clases unificados; «Asignar tarea» a ancho completo en móvil; ranking «No registrado» más pequeño. Los pendientes de la fase 1 quedan resueltos o no se reproducen.
- `scripts/preview.cjs` expone los endpoints de la fase 3 (Ciclo, Clases, recolección, comparativo). README actualizado al estado real (sin demo, clasp `--force`, recorrido con Classroom).
- minos: sin bloqueantes; cerbero: sin críticos/altos/medios (bajos: `drive` completo, mensaje interno en `Instancia.gs:589`, `sinEntregar` cae al `userId`, que se deja así a propósito). Corregidos los textos que decían «solo TURNED_IN».
- Menores aceptados: la 3.ª pestaña de Reportes no asoma a 390 px; cabecera móvil 170–200 px; título de cabecera duplica el de la vista; `RegistroGoogle.gs:66` copia siempre `ids.registro` sea cual sea la plantilla; falta un test del texto «sin entregar» en el diálogo de cierre.
- Verificado: `npm test` 164/164, navegador 39/39.
- Pendiente: (1) la cuenta de prueba entrega R - Semilleros → recolectar → Reportes (con `npm run subir` antes); (2) decidir el documento de entrega (la explicación actual es de noviembre). Entrega: jueves 2026-12-10.

# Recorrido con Classroom real (2026-12-08)

- En /dev con la instancia «Empiria · Prueba fase 3 (2026-12-06)»: los permisos de Classroom funcionan con la cuenta institucional; clase «Empiria — Pruebas» vinculada al ciclo 2026-II (roster en vivo: 1 estudiante, la cuenta de prueba); tarea «Prueba Empiria — Semilleros (2026-12-08)» publicada (≈60 s, solo R - Semilleros, vence el 12/12); recolectar sin entregas → «Sin entregar: 1», con el nombre.
- Cambios (164/164, navegador 39/39, subidos con `npm run subir`): Empiria_Registro del ciclo encabeza Plantillas/Tareas como plantilla base (`base: true`, no se mueve en Drive); las entregas RETURNED que se enviaron antes se recolectan y cuentan como pendientes (`entregaEnviada_`); el informe nombra a quien no entregó (`sinEntregar`); el aviso de cierre muestra «sin entregar» y que las tareas siguen abiertas en Classroom.
- Casos límite revisados sin cambio: entrega en blanco cuenta como «Sin cambios»; vencida la fecha no hay corte (Classroom acepta tardías y Empiria no marca «tarde»); tras cerrar el ciclo no se recolecta.
- Pendiente: la cuenta de prueba debe llenar R - Semilleros y pulsar Entregar → recolectar → ver en Reportes. Texto del diálogo «Nueva plantilla» dice «Sheets en blanco» pero copia el Registro. Después, fase 4.

# Prueba real en Apps Script (2026-12-06, noche)

- Subido con `npx clasp push --force` (sin `--force`, clasp salta la subida al cambiar el manifiesto). CA22 aprobado en real con la cuenta institucional: raíz nueva «Empiria · Prueba fase 3 (2026-12-06)» → ciclo 2026-II → 7 vistas sin errores de consola → columna «Prueba CA22» en `R - Semilleros` y `DB - Semilleros`.
- Tres fallos reales corregidos (163/163): `requireNumber` no existe en Apps Script (ahora `requireNumberBetween`); `abrirCiclo` interrumpido indica «Comprobar» → «Generar lo que falta»; `regenerarRegistroInstancia_` usaba una pestaña inicial ya borrada (ahora por ID). El doble de hojas lanza error al usar una pestaña borrada, como Apps Script.
- Pendiente conocido: `guardarEsquema` guarda `esquema.json` antes de aplicar; si aplicar falla, la versión ya subió.
- Siguiente: recorrido con Classroom (clase de prueba + segunda cuenta como alumno para entrega → recolección → reporte); después fase 4.

# Estado vigente — fase 3: flujos reales (2026-12-06)

- Fase 3 en `feat/flujos-reales`, spec `docs/spec-flujos-reales.md`, ejecutada con /minerva. Cortes aprobados: 1 Acceso y roles, 2 Ciclo, 3 Clases, 4 CU-002 real, 5 Recolección, 6 Multiciclo. El corte 5 necesitó 2 iteraciones: la huella base64 a veces empezaba por «-» y se escapaba con «'»; ahora lleva prefijo «h». Revisión final: minos sin bloqueantes; cerbero sin hallazgos críticos ni altos.
- Verificado: `npm test` 162/162 con lint; navegador 39/39. Playwright 1.65 busca Chromium 1254 y solo hay 1243: `EMPIRIA_CHROMIUM_PATH=$HOME/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell npm run test:browser` (sin la variable se cuelga). Todo probado con dobles en memoria; Classroom real aún no probado.
- Riesgos: `cerrarCiclo` usa `getUserLock` y publicar usa `getScriptLock` (carrera improbable); si «Cerrar y abrir» falla en la apertura, el diálogo da error al reintentar; huellas antiguas sin «h» se recolectan una vez como actualización; el lector puede leer `SYS - Personas` en Drive (README); ámbito `drive` completo; `script.scriptapp` no declarado (confirmar en Apps Script).
- Siguiente: subir con `npm run subir`; en Apps Script real, CA22 de la fase 2 y recorrido completo con una clase de prueba de Classroom (scopes con cuenta institucional); después fase 4 de `docs/plan-entrega-final.md`. Entrega: jueves 2026-12-10.

# Estado vigente — fase 2: instancia por ciclo (2026-12-06)

- Fase 2 en `feat/instancia-ciclo` (desde feat/calidad). Spec `docs/spec-instancia-ciclo.md` (2 rondas de pez dorado). 4 cortes aprobados en 1 iteración cada uno; minos sin bloqueantes (1/2).
- Commit de implementación `23d6bd5`: esquema v4 fuente única (`esquema/predeterminado.json` → `src/servidor/EsquemaPredeterminado.gs`) con validador; raíz de instancia + subcarpeta por ciclo; `SYS - Ciclos` sustituye `ciclosAcademicos`/`CICLO_VIGENTE`; reparar no destructivo; endpoints de datos con (instancia, ciclo); editor del esquema en Config.
- Verificado: `npm test` 115/115 con lint; navegador 33/33 con Chromium `chromium_headless_shell-1243`.
- Menores aceptados: `?ciclo=2026-II` sin prefijo «Ciclo» cae en el ciclo activo; Restaurar exige raíz con `CFG - Catálogos`; reparar con raíz incompleta y esquema inválido escribe la raíz antes de rechazar.
- Riesgo: cada endpoint de datos abre también `Empiria_Instancia` (medir en Apps Script).
- 2026-12-06: fase 2 subida con `npm run subir` (41 archivos; reclonado y verificado igual a `src/`).
- Pendiente: CA22 en Apps Script real: raíz nueva → ciclo 2026-II → 7 vistas sin errores → añadir columna en Config → Guardar y aplicar → aparece en R- y DB-. Después, fase 3 (`docs/plan-entrega-final.md`).

# Estado vigente — fase 1 de calidad (2026-12-06)

- Fase 1 cerrada en `feat/calidad`: ESLint 10 + clasp 3.4 + `src/appsscript.json`; sin login ni demo (fixtures en `tests/fixtures/`); multipágina por URL (instancia/vista/ciclo; `src/comun`, `vistas/partes`, scripts por vista).
- Desviaciones aceptadas por Piero: Inicio/Ciclo/Clases sin script propio; lógica de FlujosTareas en `scripts/Tareas.html`; selector de ciclo local en Reportes. Piero omitió las revisiones censor/minos.
- Verificado: `npm test` 91/91 con lint; navegador local 31/31 con Chromium (`EMPIRIA_CHROMIUM_PATH=~/.cache/ms-playwright/chromium_headless_shell-1243/*/chrome-headless-shell`; el de la versión instalada de Playwright no está descargado). Apps Script real: `npm run subir` (clasp push --force, proyecto GCC_SI_Maquetado, API de Apps Script activada); las 7 vistas cargan en /dev con instancia de prueba «Empiria prueba 2026-12-06» sin errores propios de consola.
- El editor remoto ya no tiene `EmpiriaRegistro.js`; su configuración privada queda en `~/Respaldos/empiria-apps-script-20261206`.
- Menores visuales pendientes: h1 pegado arriba en Reportes/Configuración a 1280 px; en Reportes a 390 px, aviso «No hay investigadores…» cortado y pestaña «Por carrera y línea…» partida.
- Siguiente: fase 2 (instancia por ciclo y esquema JSON; ver `docs/plan-entrega-final.md`).

# Estado vigente — instancias Drive (2026-12-03)

Rama `feat/instancias`, sin fusionar ni push. Spec completa en `docs/spec.md`, ejecutada con `/minerva`. Cortes 1, 2, 3, 4, 4b y 5 aprobados, una iteración cada uno.

- Minos 1/2: sin bloqueantes. Cerbero: sin críticos ni altos; el medio (inyección de fórmulas en `Consolidados.gs`) corregido. Corregido también el borrado de la hoja inicial con datos al reparar.
- Verificaciones: `npm test` 61/61; `npm run test:browser` 20/20 con `EMPIRIA_CHROMIUM_PATH`.
- Menores pendientes: con caché caducada, una pestaña ausente da `INSTANCIA: incompleta` en lugar de `ESTRUCTURA:`; `publicar/cancelarActividadDemo` no exigen `PERMISO`; la caché de editable dura 5 min; `Scripts.html:304-327` usa `innerHTML` con datos de plantillas hoy estáticos; una siembra parcial no se reintenta; `Consolidados` no usa LockService.
- Pendiente de Piero: añadir `idInstancia` en `datos/registro-prueba.local.json`; hacer el recorrido real en Apps Script (lista en el README); comprobar que el despliegue use executeAs USER_ACCESSING (`appsscript.json` no está versionado).
- Decisiones: registro de la instancia sin protecciones (se aplican por tarea); encabezados validados por prefijo de columnas.
- `docs/CODIGO_INTEGRACION_SPRING.*` son del usuario y sin seguimiento: no tocar.
- Siguiente paso: recorrido real en Apps Script y, después, decidir la fusión.
- 2026-12-04: recorrido en curso. `RegistroEsquema.gs` es obligatorio en el editor (InstanciaEstructura usa `ESQUEMA_REGISTRO`); los demás Registro*.gs, opcionales. Corregido sin commit: caché de `Instancia.gs` tolerante a fallos de CacheService (DEADLINE_EXCEEDED al leer catálogos); verificado en Apps Script y 61/61 tests. Además (sin commit): `RegistroEsquema.gs` → `Esquema.gs` (obligatorio; Registro*.gs ya no son dependencia de la app); ciclo publicable y su fecha de fin leídos de CICLO_VIGENTE + catálogo `ciclosAcademicos` (servidor) e insignias ACTIVO/CERRADO derivadas de `$store.sistema.cicloActivo` (cliente); Tailwind 3.4.17 precompilado en `src/estilos/Tailwind.html` (`npm run build:css`, test de vigencia), incluido al final de Estilos para conservar la cascada. Verificado: 64/64 tests, 20/20 navegador, estilos calculados idénticos al CDN (1064 elementos de Index y 30 de Config). Piero lo copió al editor y lo probó en /dev sin fallos. Publicado en main (fast-forward desde feat/instancias). Siguen pendientes idInstancia en el JSON local y comprobar executeAs USER_ACCESSING.

# Estado vigente — entrega del 2026-11-06

Usuario autorizó publicar todos los cambios y la explicación en la rama principal de GitHub. Sustituye la restricción anterior de no fusionar. Preparada explicación en docs/EXPLICACION_ENTREGA_ALPINE.md y PDF de 7 páginas, centrada en arquitectura, flujo servidor/Alpine de ambos CUs y defensa individual. README enlaza guía e instalación modular. Servidor dividido en Código.gs, TareasServidor.gs, ReportesServidor.gs, Consolidados.gs y BaseDatos.gs; 20 HTML separados, nombres únicos. Generador scripts/preparar-entrega-alpine.cjs prepara paquete sin configuración privada.

Verificaciones finales: 27 pruebas servidor, 16 escenarios navegador, PDF renderizado e inspeccionado, texto completo extraíble y diff --check. Cambio local del login que quitaba x-show conservado como parche /tmp/empiria-login-cambio-local.patch; directiva restaurada para evitar que la pantalla bloquee la aplicación. Eliminados enlaces con IDs privados de hojas en dos documentos antiguos; no se reescribe historial. Correcciones de Classroom y diagnóstico incluidas. La publicación demo y datos demo siguen separados de la integración real.

Publicación completada: main y origin/main incorporan 126987a; PR #1 fusionado por GitHub al incluir su historial. Actions del código publicado: https://github.com/p-poblete/empiria/actions/runs/42289363343 (en curso al escribir este resumen). Git local en main. Siguiente paso: comprobar resultado de Actions y recorrido final en Google. Google Apps Script: usuario indicó haber copiado archivos, pero falta confirmar recorrido completo y versión /exec; no afirmar despliegue remoto verificado. Para retomar, consultar primero este estado vigente; las secciones siguientes conservan antecedentes.

# Estado de sesión — 2026-11-05

## Repositorio y alcance

Repositorio público: https://github.com/p-poblete/empiria. Rama `feat/alpine-casos-uso`; [PR #1](https://github.com/p-poblete/empiria/pull/1) abierto, sin fusionar. Cambios publicados: `3296f6c` (registro/recolección) y `2eb6f79` (separación Alpine). GitHub Actions aprobado para `2eb6f79`; Git estaba limpio y sincronizado antes de esta actualización documental. No fusionar ni desplegar la web automáticamente.

## Decisión de registro vigente

CU-002 distribuye una plantilla de Sheets como copia individual en Classroom → investigador completa copia → servidor recolector valida y vuelca a BD → CU-005 consulta BD. No hay registro web independiente ni escritura directa de la plantilla a BD. Identidad del declarante desde Classroom; no asumir autoría ni participante único. Ver `FLUJO_REGISTRO_CLASSROOM.md`.

Usuario autorizó completar Sheets y luego probar restricciones reales. Creó una clase nueva y facilitó cuenta de prueba y proyecto Apps Script GCC_SI_Maquetado. Datos de clase/cuenta/proyecto en `datos/registro-prueba.local.json`, ignorado por Git; no copiarlos a código público. El usuario gestiona invitaciones. No se enviaron invitaciones ni se creó/publicó una tarea real.

## Sheets aplicados

Referirse por nombre: **Empiria_Registro** y **Empiria_Base_de_Datos**. Registro tiene 16 pestañas; formularios antiguos retirados, encabezados fila 1/datos fila 2, IDs A:C ocultos y 16 protecciones de hoja reales con excepciones en captura. Ficha solo fila 2; contexto y catálogos ocultos. Propietario puede cambiar las protecciones; falta comprobarlo con copia real de Classroom.

BD tiene 27 pestañas: tablas originales preservadas, SYS para identidad, asignaciones, entregas, orígenes, contribuciones, participantes, recolecciones, errores, esquema, secciones asignadas y bajas. Se añadió ID actividad en M de ACT - Proyectos internos y O de ACT - Semilleros/Grupo Investigación, sin cambiar registros históricos. Estructuras operativas nuevas vacías. Readbacks de encabezados/validaciones aprobados. Hay indicios de desalineación histórica, sin corregir ni atribuir. Detalle en `SHEETS_V2_APLICADO.md`, mapeo en `MAPEO_SHEETS_CU005.md`, contrato vigente revisión 3 en `esquema-sheets.json`.

## Implementación de registro

Siete módulos privados en src/servidor/Registro*.gs: contrato, validación, Google, referencias, recolección, bajas y preparación de prueba. Configuración administrativa explícita y funciones terminadas en _; no expuestas por google.script.run. Preparan libro por tarea, protecciones, borrador individual, identidad, IDs persistentes, referencias asistidas, importación repetible y bajas lógicas. Rechazan alteraciones de estructura/IDs/fórmulas, cambios de archivo y referencias inválidas. Solo se recolectan entregas TURNED_IN. Contribuciones canónicas se crean Pendientes; no acreditan deduplicación ni autoría.

La interfaz Alpine y endpoints públicos siguen en modo demo: CU-002 simula Classroom, CU-005 lee BaseDatos.gs. No se conectaron estos botones al backend real; el código nuevo se invoca explícitamente desde el editor. Recolección masiva/programada y lector real CU-005 siguen pendientes.

## Prueba real y bloqueo actual

El conector Drive devuelve 403 al leer el código del proyecto Apps Script. No hay herramientas de edición Apps Script/Classroom ni sesión CLI local autenticada. No se sincronizó ni ejecutó código remoto. No pedir que publique el proyecto ni que comparta credenciales.

`npm run preparar:registro` genera en /tmp un EmpiriaRegistro.gs único y manifest-requerido.json. Contiene la configuración privada de prueba; no versionar el artefacto. Añadir un archivo nuevo al editor existente, activar servicio avanzado Classroom y combinar permisos del manifiesto conservando los actuales. No requiere despliegue web. Procedimiento completo en `PRUEBA_REGISTRO_CLASSROOM.md`: configurar, preparar DRAFT, revisar/publicar explícitamente, abrir copia con investigador, diagnosticar/aplicar protecciones, preparar IDs/referencias, entregar y recolectar dos veces. El usuario debe ejecutar esos pasos donde falta acceso de herramientas.

## Verificaciones y pendientes

- npm test: 27 pruebas aprobadas (incluye repetición sin duplicados, fallos antes/después de guardar, identidad, bajas y borrador dirigido a una sola cuenta).
- Navegador: 16 escenarios demo aprobados con EMPIRIA_CHROMIUM_PATH=/home/scoria/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome. Chromium esperado por la versión actual de Playwright no está instalado; usar ese existente.
- Contrato sincronizado con RegistroEsquema.gs; sintaxis del artefacto compuesto y git diff --check verificados.
- Siguiente paso: cargar artefacto en Apps Script y ejecutar recorrido con docente/investigador; registrar resultados reales. No dar integración por validada con las pruebas locales.
- Separación Alpine completada: AlpineTareas.html y AlpineReportes.html registran sus stores; Reactivos.html conserva llamarServidor. Las directivas siguen en las vistas y los puentes previos en Scripts/FlujosTareas se mantienen. Index incluye ambos módulos antes de alpine:init. Plan/guía actualizados. El grafo es anterior a la migración: verificar en fuente, no reconstruir automáticamente.
- Consolidado antiguo no actualiza libro existente ni resuelve duplicados/permisos de consulta. Autenticación pública sigue simulada; no usar como autorización del backend nuevo.
- Vista local disponible con npm run preview en http://127.0.0.1:4173 si se requiere; verificar proceso antes de afirmar que está activo.

## Entrega de los puntos 7 y 8

Completados: stores separados y cambios locales revisados/subidos al PR #1, con título y descripción actualizados al alcance completo. Verificados 27 tests de servidor, 16 escenarios de navegador y GitHub Actions. Configuración de clase/cuenta/proyecto solo en JSON local ignorado; escaneo de candidatos públicos sin esos valores. El PR distingue backend preparado de integración Google pendiente. No fusionado ni desplegado.

## Pendientes para la siguiente sesión, en orden

1. **Cargar y configurar Apps Script.** No consta todavía que el usuario haya pegado/ejecutado el código en GCC_SI_Maquetado. Regenerar el archivo con `npm run preparar:registro` si el artefacto temporal ya no existe. Usar siete módulos Registro*.gs o el archivo único, sin duplicarlos. Activar Classroom avanzado y combinar permisos/propiedades conservando configuración existente. Si se copia también la app web, añadir los nuevos HTML AlpineTareas y AlpineReportes y el Index actualizado. La alternativa de automatización es configurar clasp con autorización de Google; no existe un conector de edición confirmado y no se debe afirmar lo contrario.
2. **Ejecutar la prueba real individual.** Seguir PRUEBA_REGISTRO_CLASSROOM.md con clase y cuenta guardadas en la configuración local. Verificar pertenencia a la clase (invitaciones a cargo del usuario), preparar borrador, revisar/publicar esa tarea, abrir copia, comprobar propiedad y edición/borrado con ambas cuentas, preparar referencias, entregar y recolectar dos veces. Comprobar recuperación ante errores y bajas sin duplicados. Registrar evidencia real; las pruebas locales no sustituyen permisos de Google.
3. **Conectar CU-002 al servidor real.** La UI sigue llamando a publicarActividadDemo. Añadir endpoints con autorización real, selección de secciones, preparación de plantilla, asignación, estados de operación y manejo de cancelaciones/fallos. No exponer directamente funciones privadas ni utilizar el login demo como autorización.
4. **Operar la recolección desde la interfaz.** Controles para el Director: preparar referencias, diagnosticar, recolectar y tramitar bajas. Definir después recolección por varias entregas y ejecución programada; actualmente solo hay operaciones privadas por entrega individual enviada.
5. **Conectar CU-005 a Empiria_Base_de_Datos.** Sustituir BaseDatos.gs por lector autorizado, adaptar contrato y consulta Alpine para que tablas, indicadores y exportaciones compartan el resultado. Excluir bajas aprobadas; mostrar datos incompletos como tales, sin rellenar con demo o ceros inventados.
6. **Resolver calidad y relaciones.** Revisar correspondencia Classroom/persona, participantes y contribuciones canónicas compartidas; confirmar periodos y monedas. Auditar desalineaciones históricas antes de calcular indicadores. Completar actualización, duplicados y permisos de lectura del consolidado.
7. **Revisión con compañeros y cierre de entrega.** Revisar PR #1 junto con evidencia real y pendientes; fusionar o desplegar solo por nueva instrucción. La separación por archivos ya está hecha; quedan renderizadores y funciones imperativas en Scripts/FlujosTareas para migración gradual cuando corresponda.

Para retomar: leer este archivo, comprobar `git status` y PR/Actions. Evitar reconstruir el grafo o repetir suites aprobadas salvo cambios o fallos nuevos. La vista local es opcional para revisar comportamiento demo; no confundirla con la integración real.

## Prueba real — 2026-11-06

Usuario pegó EmpiriaRegistro.gs y combinó manifiesto; configurar terminó sin errores. Para el selector añadió wrappers iniciarConfiguracionEmpiria y prepararPruebaEmpiria. Preparar falló en Classroom create por campo individualStudentOptions inválido. Corregido a individualStudentsOptions en fuente, prueba y artefacto /tmp/empiria-registro-CW4HvO/EmpiriaRegistro.gs. Falta aplicar reemplazo en editor Google y reintentar prepararPruebaEmpiria; operación conserva plantilla para reintento. No se publicó tarea.

Preparar reintentado por usuario: DRAFT creado correctamente (sin copiar IDs al resumen). Diagnóstico real llega a leer estructura y protecciones pero falla en canDomainEdit por autorización. Corregido diagnóstico local para informar null y aviso si Google deniega esa consulta; pendiente aplicar en editor y reintentar. No asumir permisos de investigador ni publicación sin confirmación.

## Cierre de entrega Alpine — 2026-11-06

Prioridad explícita: requisitos Alpine de CU-002 y CU-005 para entrega de hoy; posponer integración real Classroom. Auditoría fuente confirma navegación store/x-show, carga/restauración y datos servidor con x-for en ambos CUs. Añadidos docs/ENTREGA_ALPINE.md y scripts/preparar-entrega-alpine.cjs: genera tres archivos Código.gs, BaseDatos.gs e Index.html compuesto, sin configuración privada. Fuentes originales siguen modulares. Artefacto actual /tmp/empiria-entrega-alpine-66MvYX abierto en VS Code. Verificado composición sin includes pendientes, sintaxis servidor, 27 pruebas servidor y 16 escenarios navegador; diff --check limpio. No hay sesión Document Control conectada ni escritura Apps Script disponible: falta que usuario copie tres archivos conservando manifiesto/Registro y cambios remotos, pruebe /dev y actualice versión de implementación si presenta /exec. No afirmar actualización remota ni integración real. Diagnóstico previo reportó estructura/protecciones/rangos válidos, cero registros, permiso dominio desconocido; prueba cuenta investigadora pendiente.

## Servidor modular para entrega — 2026-11-06

Usuario autorizó separación por responsabilidad. Código.gs contiene solo doGet/include; funciones movidas sin cambios a Tareas.gs, Reportes.gs y Consolidados.gs; BaseDatos.gs conserva datos demo. Comparación de concatenación contra HEAD confirmó código idéntico. Actualizados AGENTS.md y GUIA_ALPINE. Paquete anterior de tres archivos queda sustituido: preparar-entrega-alpine.cjs ahora genera 5 GS y 20 HTML modulares más LEEME, sin registro privado. Carpeta actual /tmp/empiria-entrega-alpine-KVeEVI abierta en VS Code. Verificaciones posteriores: 27 tests servidor, 16 escenarios navegador y diff --check aprobados. Falta copiar al editor Google todos los archivos necesarios, reemplazando también Código.gs para evitar funciones duplicadas; conservar manifiesto/EmpiriaRegistro.gs. Pendiente validación /dev y versión /exec si se usa en entrega. No actualizado remoto, no commit/push ni despliegue.

Corrección de nombres del paquete: usuario señala colisión de nombres base en Apps Script. Renombrados Tareas.gs → TareasServidor.gs y Reportes.gs → ReportesServidor.gs; actualizadas guías/generador. Generador rechaza colisiones de nombre base entre GS/HTML. Paquete vigente /tmp/empiria-entrega-alpine-XxPARp (sustituye anteriores), abierto en VS Code. 27 tests aprobados y diff --check limpio; sin cambios de lógica desde los 16 escenarios aprobados.

## Guía visual de presentación — 2026-11-06

Actualizado docs/FLUJO_PRESENTACION_EMPIRIA.pdf a 7 páginas con colores por responsabilidad, diagramas, pasos por archivo/método y tabla de directivas. Fuente editable en docs/FLUJO_PRESENTACION_EMPIRIA.tex. Verificado compilación LaTeX sin desbordamientos, texto extraíble e inspección visual de páginas 1, 4 y 7. Sin cambios funcionales ni despliegue. Siguiente paso: usar el PDF para preparar el recorrido de CU-002/CU-005 en Apps Script.

## Integración Apps Script ↔ Spring Boot — 2026-11-19

Nueva actividad: 3 invocaciones REST desde Apps Script a Spring Boot (objetos predeterminados, sin BD). Rama `feat/integracion-spring` publicada en origin (sin PR ni fusión). Decisiones del usuario: Spring en Codespaces con puerto 8080 público; invocaciones integradas en la app y vista nueva Configuración. `servicios-rest/` (Spring Boot 4.1.2, Java 21, mvnw): GET/PUT /api/parametros (solo 3 de Empiria: CICLO_VIGENTE solo lectura, ID_CARPETA_PLANTILLAS e ID_HOJA_BASE_DATOS; carga docente retirada por ser del sistema de otro grupo; versión, en memoria, token opcional EMPIRIA_TOKEN) y GET /api/catalogos (9 catálogos; carreras/líneas coinciden con BaseDatos.gs). Apps Script: IntegracionSpring.gs (execGet/execPost/execPut basados en el ejemplo del curso; URL en propiedad SPRING_BASE_URL vía configurarServiciosSpring), doGet inyecta EMPIRIA_CONFIG_INICIAL (invocación 1), Configuracion.html + AlpineSistema.html (PUT, invocación 2), catálogos en Reportes/Configuración (invocación 3; filtros carrera/línea, con respaldo a los datos). Preview usa UrlFetchApp con curl contra Spring local. Instalado openjdk-21-jdk-headless. Guía: docs/INTEGRACION_SPRING.md.

Verificado: 6 pruebas MockMvc, 31 pruebas Node (4 nuevas), 16 escenarios de navegador, recorrido real preview+Spring local (ciclo inicial, PUT válido/400, 21 líneas, líneas filtradas por Derecho, sin errores JS) y diff --check. Probado en Apps Script: configurarServiciosSpring y probarServiciosSpring OK contra Codespace (200). Siguiente paso: hacer git pull en el Codespace, reiniciar Spring, recopiar Configuracion.html al editor y probar /dev. Antes: levantar Codespace con puerto público, copiar archivos al editor GAS (paquete `node scripts/preparar-entrega-alpine.cjs`), añadir scope script.external_request, ejecutar configurarServiciosSpring y probar /dev. No hay verificación en Google todavía.
