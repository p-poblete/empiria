# Especificación — Plantillas, Tareas y Reportes desde la instancia

Versión: 0.3 · Fecha: 2026-12-04 · Estado: aprobada

## 1. Encuadre

- **Objetivo:** los módulos Plantillas, Tareas (CU-002) y Reportes (CU-005) operan solo con datos de la instancia de Drive: plantillas reales de la subcarpeta `Plantillas/`, ciclos y clases de `CFG - Catálogos`, tareas registradas en la BD de la instancia, y en Reportes todas las tablas que el reporte muestra. Lo único que sigue simulado es la llamada a Google Classroom.
- **Usuario:** el docente o director que publica actividades de seguimiento.
- **Métrica de éxito:** en Apps Script, con una instancia real: (1) una hoja de cálculo copiada a mano en `Plantillas/` aparece en el módulo Plantillas con sus pestañas reales; (2) crear una plantilla desde la app genera el archivo en esa subcarpeta; (3) publicar una tarea deja una fila en `SYS - Tareas` y, al recargar, la plantilla figura «en uso» y la tarea duplicada se rechaza; (4) una fila en `DB - Semilleros` con origen de un investigador aparece en su filtro «Semillero».

## 2. Problema

`obtenerPlantillasTarea` (`TareasServidor.gs`) valida la instancia y devuelve dos plantillas fijas con URLs falsas. «Nueva plantilla» solo añade un objeto en el navegador. `publicarActividadDemo` guarda las tareas en `CacheService` durante 6 horas. En el cliente siguen escritos a mano `MAPEO_CLASES` (`Scripts.html`), `FIN_CICLO_SIMULADO` y `ESTUDIANTES_CLASE_SIMULADOS` (`FlujosTareas.html`), el registro de tareas `tareasRegistradasClassroom` y los tres ciclos del selector de `Index.html`.

En Reportes, `leerInvestigadoresInstancia_` (`ReportesServidor.gs`) deja siempre vacíos `entregas`, `grupos` y `semilleros`, y no lee `DB - Revistas (editor)`. En el cliente, `catalogosRegistrosInv` (`Scripts.html`) fija a mano las opciones de los filtros de registros; el selector de ciclo del reporte se arma con los ciclos presentes en los datos, y los filtros de categoría, dedicación y nivel RENACYT ignoran los catálogos de la instancia.

## 3. Alcance

- Incluye:
  - Catálogo de plantillas leído de `Plantillas/` y creación de plantillas en esa carpeta.
  - Pestaña nueva `SYS - Tareas` en la BD de la instancia; publicar y cancelar escriben en ella.
  - Catálogo nuevo `clasesClassroom` en `CFG - Catálogos`, con semilla.
  - Selector de ciclos, fecha de fin, clase y estudiantes leídos de la instancia.
  - Retirar los datos fijos citados en §2.
  - Reportes: grupos, semilleros, revistas como editor y entregas leídos de la BD; opciones de filtros desde catálogos o datos.

### Fuera de alcance

- Llamadas reales a Classroom (crear la tarea, leer clases o estudiantes). La publicación sigue devolviendo `simulacion: true` e ID `DEMO-…`.
- Panel de condiciones de prueba (`CondicionesPrueba.html`): sus casillas siguen forzando los flujos alternativos.
- Módulo Clases (vista vacía): no se implementa su CRUD; las clases se editan en la hoja.
- Migrar automáticamente filas de `clasesClassroom` a instancias ya creadas (ver CA9).

## 4. Criterios de aceptación

Plantillas

- [ ] CA1. `obtenerPlantillasTarea(instancia)` (sin parámetro `ciclo`; el estado no depende del ciclo consultado) devuelve las hojas de cálculo de Google no eliminadas de `Plantillas/` (sin recorrer subcarpetas), ordenadas por nombre, cada una con `{ id: ID de archivo, nombre, extension: '.gsheet', fechaSubida: dd/MM/yyyy (America/Lima, fecha de creación), hojas: nombres de pestañas en orden, numHojas, urlSheets: URL del archivo, estado, cicloAsociado }`, más `omitidas`: cuántos archivos no se pudieron abrir (se excluyen de la lista; la vista lo avisa). El cliente lo pide al entrar en Plantillas o Tareas y tras crear, publicar o cancelar; no al cambiar de ciclo.
- [ ] CA2. Una plantilla queda asociada al ciclo en que se usó por primera vez (CU-002: «el ciclo tiene una plantilla base asociada»). `estado` es `en_uso` si existe en `SYS - Tareas` alguna fila `Estado = Completado` con ese `ID plantilla`; si no, `disponible`. `cicloAsociado` es el `Ciclo` de la fila `Completado` más antigua con ese `ID plantilla` según `Fecha registro`, o `null`. Se puede publicar con una plantilla `disponible` o `en_uso` con `cicloAsociado` igual al ciclo de la tarea; el selector de Tareas ofrece esas mismas (hoy `AlpineTareas.html` filtra solo `disponible`). Para otro ciclo se crea otra plantilla.
- [ ] CA3. Con la carpeta vacía, la vista muestra el estado vacío existente; ningún ejemplo `P1`/`P2` aparece en el código del servidor ni del cliente.
- [ ] CA4. `crearPlantillaInstancia(instancia, nombre, descripcion)` exige escritura (`PERMISO: solo lectura` si no), rechaza nombre vacío, de más de 100 caracteres o repetido en la carpeta (sin distinguir mayúsculas), crea la hoja de cálculo dentro de `Plantillas/`, guarda la descripción en la del archivo y devuelve la plantilla con la forma de CA1. El cliente abre `urlSheets` en una pestaña nueva y recarga el catálogo; ya no abre `sheets.new` ni inventa URLs.

Tareas

- [ ] CA5. La BD de la instancia incluye `SYS - Tareas` (oculta) con columnas `ID operación | ID tarea | Ciclo | ID clase Classroom | Título | Descripción | ID plantilla | Hoja inicial | Hoja final | Fecha límite | Estado | Fecha registro | Simulación`. `validarInstancia_` la exige y `repararInstancia` la crea (una instancia existente queda `incompleta` hasta repararla).
- [ ] CA6. `publicarActividadDemo` exige escritura. Valida solo el archivo elegido, sin listar la carpeta: que exista, esté en `Plantillas/`, sea hoja de cálculo y que el rango de hojas pertenezca a sus pestañas. Después toma `LockService.getScriptLock()` solo para leer `SYS - Tareas`, aplicar la regla de CA2 y comprobar el duplicado (mismo ciclo y título con `Estado = Completado`) leyendo `SYS - Tareas`. Al terminar sin error escribe una fila `Completado`, `Simulación = Sí`. Reenviar el mismo `ID operación` devuelve la fila existente sin escribir otra. Ya no usa `CacheService`; `opciones.sesion` deja de usarse (se ignora) y la idempotencia depende solo de `ID operación`.
- [ ] CA7. `cancelarActividadDemo` exige escritura; si la fila existe la pasa a `Cancelado`; si no, escribe una fila `Cancelado` con ese `ID operación`, de modo que una publicación posterior con el mismo ID la devuelve sin publicar.
- [ ] CA8. Los errores simulados de Classroom (`comportamiento`) se evalúan antes de escribir: no dejan fila.

Ciclos y clases

- [ ] CA9. `CFG - Catálogos` admite el catálogo `clasesClassroom`: `ID` = ID de la clase, `Descripción` = nombre, `Extra (JSON)` = `{ "ciclo": "2026-II", "estudiantes": ["…"] }`. La semilla de una instancia nueva crea estas filas literales (los valores actuales de `MAPEO_CLASES`/`ESTUDIANTES_CLASE_SIMULADOS`):
  - `DEMO-CLS-2026-II` · `Investigadores 2026-II` · `{"ciclo":"2026-II","estudiantes":["Mariana Quispe","Jorge Ríos","Valeria Soto"]}`
  - `DEMO-CLS-2026-I` · `Investigadores 2026-I` · `{"ciclo":"2026-I","estudiantes":["Ana Torres","Renzo Paredes"]}`
  - `DEMO-CLS-2025-II` · `Investigadores 2025-II` · `{"ciclo":"2025-II","estudiantes":["Ana Torres","Renzo Paredes"]}`
  No es catálogo requerido: si falta, el ciclo no tiene clase (FA-005).
- [ ] CA10. `obtenerContextoTareas(instancia)` devuelve `{ ciclos: [{ nombre: 'Ciclo <id>', estado, fechaFin }], clases: { 'Ciclo <id>': { id, nombre, estudiantes } }, tareas: [{ ciclo, titulo, estado, idPlantilla }] }`. Una fila de `clasesClassroom` con `ciclo` inexistente `estudiantes` que no sea lista de textos, o un `ciclo` ya usado por otra fila, da `ESTRUCTURA:` con su fila. El `estado` de cada ciclo se deriva de `CICLO_VIGENTE`: `ACTIVO` el vigente, `CERRADO` los demás (igual que el servidor al publicar); el `estado` del catálogo es informativo y no se usa.
- [ ] CA11. El selector de ciclos de la cabecera se construye con `ciclos`; sin catálogo legible muestra solo el ciclo vigente. FA-005, FA-009, FA-010 y FA-011 usan `clases`, `fechaFin` y `tareas` de CA10. Desaparecen `MAPEO_CLASES`, `FIN_CICLO_SIMULADO`, `ESTUDIANTES_CLASE_SIMULADOS` y `tareasRegistradasClassroom`.
- [ ] CA12. Tras publicar o cancelar, el cliente vuelve a pedir el contexto y las plantillas, de modo que «en uso» y el duplicado reflejan la BD.

Reportes

- [ ] CA14. `leerInvestigadoresInstancia_` lee `DB - Revistas (editor)` como publicaciones `tipo: 'Editor'` (título = nombre de la revista; indexación, cuartil, H-index, JIF, JCI, país, ciudad, estado y enlaces con la misma normalización que `DB - Journal`), asignadas por `SYS - Orígenes` como el resto.
- [ ] CA15. `grupos` y `semilleros` de cada investigador son los nombres de las filas de `DB - Grupo Investigación` y `DB - Semilleros` cuyo origen (`SYS - Orígenes`, sin bajas aprobadas) pertenece a ese investigador, sin repetir.
- [ ] CA16. `entregas` de cada investigador sale de `SYS - Asignaciones` (`ID investigador Empiria`): una por asignación con `Estado asignación` distinto de `Cancelada`, `{ id, ciclo: 'Ciclo <ciclo>', fechaLimite, estado }`, con `estado = 'Completada'` si `SYS - Entregas` tiene la misma `ID tarea Classroom` + `ID usuario Classroom` con `Estado Classroom = TURNED_IN` o `RETURNED`, y `Pendiente` en otro caso. Sin asignaciones, lista vacía (nunca inventada).
- [ ] CA17. El selector «Ciclo académico» del reporte usa `ciclosAcademicos` (más ciclos presentes en los datos que no estén en el catálogo). Los filtros de categoría, dedicación y nivel RENACYT usan `categoriasDocente`, `dedicaciones` y `nivelesRenacyt` con la misma regla que carrera y línea (catálogo si existe; si no, datos).
- [ ] CA18. Se retira `catalogosRegistrosInv`: las opciones de los filtros de registros (incluido el uso de `pub-cuartil` en el filtro de calidad) son solo los valores presentes en los datos de la instancia. Sin datos, el filtro ofrece únicamente «Todos». (El contrato no tiene enums para estas columnas de captura; añadirlos queda fuera de alcance.)
- [ ] CA19. Una pestaña leída en CA14–CA16 que falte o tenga encabezados alterados da `ESTRUCTURA:` como las demás (FA-012). El código actual ya lo hace vía `leerFilasInstancia_`; basta una prueba.

Calidad

- [ ] CA13. `npm test` y `npm run test:browser` pasan. Los dobles de Drive listan archivos por tipo dentro de una carpeta y exponen fecha de creación y descripción. Hay pruebas para CA1, CA2, CA4, CA6, CA7, CA8 y CA10, un escenario de navegador que publica, recarga y ve la plantilla «en uso», y pruebas de CA14–CA16, CA18 y CA19.

## 5. Cortes verticales

| Corte | Qué se puede usar o enseñar al terminarlo | Criterios |
|---|---|---|
| 1 | Plantillas reales: listar y crear en `Plantillas/`; Tareas ofrece esas plantillas (todas `disponible`). | CA1, CA3, CA4, parte de CA13 |
| 2 | Tareas persistentes en `SYS - Tareas`; «en uso» derivado. | CA2, CA5–CA8, CA12 (plantillas), parte de CA13 |
| 3 | Ciclos y clases desde el catálogo; fuera los datos fijos del cliente. | CA9–CA11, CA12, parte de CA13 |
| 4 | Reportes completo desde la instancia: grupos, semilleros, revistas, entregas y filtros. | CA14–CA19, CA13 |

Rama: `feat/plantillas-tareas-instancia` desde `main`.

## 6. Decisiones técnicas

- **Stack y estilo:** los existentes (Apps Script, Alpine, `var`, punto y coma, dos espacios, español en camelCase).
- `SYS - Tareas` se define en `InstanciaEstructura.gs` como `SYS - Instancia`, no en `Esquema.gs`: es de la app, no del contrato del Registro. `VERSION_ESTRUCTURA_INSTANCIA_` no cambia (la reparación es aditiva).
- Listar las pestañas exige abrir cada plantilla (`SpreadsheetApp.openById`). Se limita a 50 archivos; con más, `VALIDACION:` pide ordenar la carpeta. No se cachea; solo se lista al cargar la vista (CA1), nunca al publicar (CA6).
- Textos escritos en hojas pasan por `textoCeldaInstancia_` (inyección de fórmulas); al leer, `leerTextoCeldaInstancia_`.
- El render de tarjetas de `Scripts.html` usa `innerHTML`: con nombres de archivo reales hay que escapar `nombre`, `cicloAsociado` y `urlSheets` (o pasar a `x-for`).
- `ID plantilla` es el ID del archivo de Drive; la validación de publicación lo busca en la carpeta de la instancia, así que no admite archivos ajenos.

## 7. Riesgos

| Riesgo | Prob. | Mitigación |
|---|---|---|
| Abrir muchas plantillas hace lenta la vista | Media | Límite de 50 y una sola lectura por carga de vista. |
| Instancias creadas antes quedan `incompleta` | Alta | Esperado: Config ofrece «Reparar». `clasesClassroom` se añade a mano (documentarlo en README). |
| Escenarios de navegador dependen de P1/P2 | Alta | Los dobles siembran en `Plantillas/` archivos con ID `P1` y `P2` (y sus nombres actuales) y una fila `Completado` de `P2` en `Ciclo 2026-I` en `SYS - Tareas`, de modo que las pruebas actuales conservan su sentido. |

## 8. Revisiones

- 2026-12-04 · pez dorado · enfoque funcionalidad · LISTO CON CAMBIOS. Aplicados los 10 hallazgos: plantilla asociada al primer ciclo y publicable en él (CA2); publicar valida solo el archivo elegido y bloquea después (CA6); CA18 solo datos (no hay enums en el contrato); asignaciones canceladas excluidas (CA16); estado del ciclo derivado de `CICLO_VIGENTE` (CA10); semilla literal (CA9); ciclo repetido da `ESTRUCTURA:` (CA10); `obtenerPlantillasTarea` sin `ciclo` y plantillas ilegibles omitidas (CA1); dobles con IDs `P1`/`P2` (§7); `sesion` ignorada (CA6). Ninguno descartado.
