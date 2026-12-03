# Especificación — Instancias de Empiria sobre carpetas de Drive

Versión: 0.2 · Fecha: 2026-12-03 · Estado: aprobada

## 1. Encuadre

- **Objetivo:** toda ejecución de la aplicación web opera sobre una **instancia**: una carpeta de Drive cuyo ID llega como parámetro `?instancia=ID`. Una vista de configuración permite crear una instancia nueva (carpeta con toda su estructura), abrir una existente o reparar una incompleta. Spring Boot deja de usarse: parámetros y catálogos viven en la instancia, y CU-005 lee los datos reales de la BD de la instancia.
- **Usuario:** el Director/administrador que instala el sistema para un periodo o una unidad; después, los usuarios que abren la URL de la aplicación con su instancia.
- **Métrica de éxito:** en Apps Script, con el despliegue «ejecutar como usuario que accede», (1) abrir la URL sin parámetro lleva a Configuración, (2) crear una instancia produce la carpeta completa, (3) la URL con esa instancia abre la aplicación y Reportes muestra datos leídos de su BD.
- **Fecha límite y horas disponibles:** por definir (entrega del curso GCC).

## 2. Problema

`doGet()` ignora sus parámetros y los IDs de datos son globales del script (`EMPIRIA_BD_ID`, `EMPIRIA_PLANTILLA_ID`, `CONSOLIDADO_<ciclo>` en Script Properties), así que solo puede existir un sistema por despliegue. Los parámetros dependen de un servicio Spring en Codespaces que no siempre está activo, y CU-005 lee datos de ejemplo de `BaseDatos.gs`.

## 3. Alcance

- Incluye:
  - `doGet(e)` con resolución de instancia y la nueva vista `Config.html`, separada de `Index`.
  - Crear, validar y reparar la estructura de una instancia de forma idempotente.
  - El ID de instancia en todo endpoint público, revalidado en el servidor.
  - Parámetros y catálogos en pestañas de la BD de la instancia, editables desde la pestaña Configuración existente.
  - Registro*, Consolidados y Plantillas resueltos por instancia.
  - Lector real de CU-005 sobre la BD de la instancia.
  - Retirar el uso de Spring.

### Fuera de alcance

- Borrar `servicios-rest/`: queda en el repositorio **sin uso** (sin llamadas, ni tests en `npm test`, ni documentación vigente que lo presente como activo).
- Autenticación real del login demo; conectar los botones de CU-002 al backend Classroom real (pendiente 3 del session-context).
- Migrar datos reales de la instancia histórica (los Sheets actuales) a una instancia nueva.
- Listar o buscar las instancias del usuario en Drive.
- Despliegue a Apps Script: lo hace el usuario cuando lo pida.

## 4. Criterios de aceptación

Entrada y configuración

- [ ] CA1. Dado `doGet` sin `instancia`, entonces se sirve `Config` con el título «Configuración de Empiria» y ningún dato de la app.
- [ ] CA2. Dado un `instancia` con formato inválido (no cumple `^[A-Za-z0-9_-]{20,100}$`), inexistente o sin acceso, entonces se sirve `Config` con un motivo distinguible: «formato», «no encontrada o sin acceso».
- [ ] CA3. Dada una carpeta accesible pero incompleta, entonces se sirve `Config` con la lista de elementos faltantes o inválidos y la acción «Generar lo que falta».
- [ ] CA4. Dada una instancia válida, entonces se sirve `Index` con la instancia inyectada (`window.EMPIRIA_INSTANCIA`, mediante `jsonParaHtml_`) y su nombre visible en la cabecera.
- [ ] CA5. En `Config`, al pegar una URL de carpeta (`…/folders/ID`, `…?id=ID`) o un ID suelto, se extrae el ID, se valida en el servidor y, si es válido, se ofrece un enlace `target="_top"` a `ScriptApp.getService().getUrl() + '?instancia=ID'`.
- [ ] CA6. «Crear instancia» con un nombre (1–80 caracteres) crea en la raíz del Drive del usuario la carpeta `Empiria · <nombre>` con la estructura completa de la §6, y muestra el enlace de CA5. Un nombre vacío o demasiado largo se rechaza sin crear nada.
- [ ] CA7. «Generar lo que falta» crea solo lo ausente (pestañas, encabezados, subcarpetas, archivos) y no modifica filas existentes. Ejecutarlo dos veces seguidas no produce cambios en la segunda ejecución. Crear y reparar se serializan con `LockService.getUserLock()` (espera máxima 30 s; si no obtiene el bloqueo, falla con `INSTANCIA: operación en curso`), y el botón queda desactivado mientras hay una petición en curso.
- [ ] CA7b. Con estado `ambigua` (dos o más `Empiria_Base_de_Datos`) o `ajena` (`SYS - Instancia.ID_CARPETA` distinto de la carpeta), «Generar lo que falta» no se ofrece y `repararInstancia` lo rechaza sin crear ni tocar nada. Config explica qué corregir a mano.
- [ ] CA8. Si una pestaña existe pero sus encabezados no coinciden con el esquema, la validación la marca como **inválida** y la reparación **no** la sobrescribe: se informa para corrección manual.

Operación con la instancia

- [ ] CA9. Todo endpoint público de la app (invocado con `google.script.run` desde Index) recibe la instancia como primer argumento y falla con `INSTANCIA: …` si es ausente o inválida. `llamarServidor` antepone `window.EMPIRIA_INSTANCIA` cuando está definida. **Excepción:** los tres endpoints de Config (`consultarInstancia(texto)`, `crearInstancia(nombre, sembrar)`, `repararInstancia(id)`) reciben sus propios argumentos. Config no define `EMPIRIA_INSTANCIA`, así que `llamarServidor` no antepone nada.
- [ ] CA10. Si un endpoint responde `INSTANCIA:`, el cliente muestra un aviso con enlace a Configuración (la URL sin parámetro). Si responde `PERMISO:`, muestra «Tu acceso a esta instancia es de solo lectura», sin enlace a Configuración.
- [ ] CA10b. Con acceso de lector a la carpeta (ni propietario ni editor), Index y Reportes funcionan, guardar un parámetro o crear un consolidado falla con `PERMISO: solo lectura` y, si la instancia está incompleta, Config muestra los faltantes pero no «Generar lo que falta». El acceso de edición se comprueba con `carpeta.getAccess(Session.getEffectiveUser())` o, como alternativa, comprobando que el usuario está en la lista de editores o es el propietario.
- [ ] CA11. La pestaña Configuración lee y guarda los parámetros en `CFG - Parámetros` de la instancia y los catálogos en `CFG - Catálogos`. Se mantienen las validaciones actuales: código `^[A-Z][A-Z0-9_]{1,59}$`, valor de texto de hasta 200 caracteres y parámetros no editables rechazados en el servidor. Se siembra un único parámetro: `CICLO_VIGENTE=2026-II`, **editable**, cuyo valor debe coincidir con un ID del catálogo `ciclosAcademicos`. Los valores de parámetros y catálogos se guardan como texto (formato de celda `@`); los que empiecen por `= + - @` se prefijan con `'` y se leen sin ese prefijo.
- [ ] CA12. Plantillas enlaza la subcarpeta `Plantillas` de la instancia (desaparece `ID_CARPETA_PLANTILLAS` como valor de ejemplo).
- [ ] CA13. El consolidado de un ciclo se crea en la subcarpeta `Consolidados` de la instancia y se reutiliza si ya existe uno con el nombre `Empiria · Consolidado <ciclo>`. No se usa Script Properties.
- [ ] CA14. `configuracionRegistro_(instancia)` obtiene los IDs de BD y plantilla de la instancia, y toda función Registro* que hoy la usa recibe `instancia` como primer parámetro. Siguen siendo privadas (`_`) y se ejecutan desde el editor, como hoy. Para ese uso, las funciones de entrada del editor (`prepararPruebaRegistro_`, `prepararPruebaSinBloqueoRegistro_` y las de recolección y bajas que se lancen desde el editor) leen el ID de la Script Property `EMPIRIA_INSTANCIA_EDITOR` y fallan con `INSTANCIA: falta EMPIRIA_INSTANCIA_EDITOR` si no existe. `PRUEBA_REGISTRO_CLASSROOM.md` documenta cómo fijarla.

CU-005 real

- [ ] CA15. `obtenerDatosReportes(instancia, opciones)` construye `{ investigadores: [...] }` con el contrato actual a partir de las tablas `DB - …` y `SYS - …` de la instancia, según `docs/MAPEO_SHEETS_CU005.md`. Ya no lee `BASE_DATOS_EMPIRIA`.
- [ ] CA16. Se excluyen los registros cuya fila de `SYS - Bajas` tiene `Estado = Aprobada`. La unión es `SYS - Bajas.ID origen` → `SYS - Orígenes.ID origen` → `ID registro destino`. Los campos faltantes quedan vacíos o `null`, nunca como demo o como cero inventado.
- [ ] CA17. Con una BD recién creada (sin filas), Reportes muestra el estado vacío existente, sin errores de consola.
- [ ] CA18. Una pestaña requerida ausente o con encabezados alterados produce `ESTRUCTURA: …` (FA-012), y un fallo de acceso al libro produce `REPOSITORIO: …` (FA-013). La UI ya distingue ambos prefijos.

Spring y verificación

- [ ] CA19. Nada en `src/` llama a Spring: se elimina `IntegracionSpring.gs`. Hoy es el único usuario de `UrlFetchApp` en `src/` (comprobado el 2026-12-03), así que no queda ninguno. `npm test` no ejecuta `integracion-spring.test.cjs` (se elimina). El README y el AGENTS describen la instancia en lugar de Spring.
- [ ] CA20. Config ofrece la casilla «Incluir datos de ejemplo» al crear. Marcada, los investigadores de `BaseDatos.gs` se escriben como filas en `DB - …`, `SYS - Personas` y `SYS - Orígenes`, de modo que el lector de CA15 los devuelva. Cada fila sembrada lleva un marcador de ejemplo identificable (p. ej., IDs con prefijo `DEMO-`). Reportes de una instancia sembrada muestra esos investigadores. La siembra es por instancia: no queda ninguna lectura directa de `BASE_DATOS_EMPIRIA` desde los endpoints.
- [ ] CA21. `npm test` y `npm run test:browser` pasan con los dobles nuevos de `DriveApp`. Los escenarios de navegador cubren CA1, CA3, CA4, CA10 y CA17.

## 5. Cortes verticales

| Corte | Qué se puede usar o enseñar al terminarlo | Criterios |
|---|---|---|
| 1 | Entrada: sin instancia o con una inválida aparece Config con su motivo; pegar una URL extrae y consulta el ID. La validación completa de estructura llega en el corte 2 (en el corte 1 toda carpeta accesible da «incompleta»). | CA1, CA2, CA5 |
| 2 | Crear y reparar la estructura desde Config; la validación completa queda operativa y una instancia válida abre Index. | CA3, CA4, CA6, CA7, CA7b, CA8, CA10b (parte de Config) |
| 3 | La app opera con la instancia: endpoints, Configuración (parámetros y catálogos en la instancia), Plantillas, Consolidados y Registro. Retirar Spring. | CA9–CA14, CA10b, CA19 |
| 4 | Reportes lee la BD real de la instancia. | CA15–CA18 |
| 4b | Crear una instancia con datos de ejemplo y verlos en Reportes. | CA20 |
| 5 | Pruebas de navegador, documentación, session-context y recorrido real en Apps Script, a cargo del usuario. | CA21 |

Rama: `feat/instancias` desde `main`.

## 6. Decisiones técnicas

- **Stack:** el existente (Apps Script, Alpine, HTML por plantillas). Estilo: `var`, punto y coma, dos espacios, nombres en español en camelCase.
- **Despliegue:** *Ejecutar como: usuario que accede*. `DriveApp` y `SpreadsheetApp` actúan con los permisos del usuario: crea instancias en su Drive y solo abre las carpetas a las que tiene acceso. Ámbitos en `appsscript.json`: `drive` y `spreadsheets` (más los que ya existan). No hay `script.external_request` tras retirar Spring.
- **Estructura de una instancia** (versión de estructura 1):
  - Carpeta `Empiria · <nombre>` que contiene:
    - `Empiria_Base_de_Datos` (Spreadsheet), con:
      - tablas `DB - …` y `ACT - …`: encabezados derivados de `ESQUEMA_REGISTRO`. Cada tabla de destino lleva la clave (`ID`, o `ID actividad` en ACT) más las columnas de negocio (`columnas.slice(3, -3)`) y las columnas de metadatos que `RegistroRecoleccion.gs` lee o escribe. Hay que verificarlas en el código antes de fijar la lista: la generación debe superar el *preflight* `DESTINO_INCOMPATIBLE`/`DESTINO_SIN_ID_ESTABLE`;
      - tablas `SYS - …` de `tablasSistema`, con su validación de enumeraciones;
      - `CFG - Parámetros`, con las columnas `Código | Valor | Tipo | Grupo | Caso de uso | Descripción | Editable`. Se siembra solo `CICLO_VIGENTE` (ver CA11). `ID_CARPETA_PLANTILLAS` e `ID_HOJA_BASE_DATOS` dejan de ser parámetros porque los resuelve la instancia;
      - `CFG - Catálogos`, con las columnas `Catálogo | ID | Descripción | Extra (JSON)`, sembrada con los valores de `ServicioCatalogos.java` (facultades, carreras, planes de estudio, líneas y ciclos);
      - `SYS - Instancia` (oculta), con las columnas `Clave | Valor`: `VERSION_ESTRUCTURA`, `ID_CARPETA`, `ID_REGISTRO`, `ID_CARPETA_PLANTILLAS`, `ID_CARPETA_CONSOLIDADOS` y `FECHA_CREACION`;
    - `Empiria_Registro` (Spreadsheet), la plantilla de captura: pestañas `R - …` y auxiliares de `ESQUEMA_REGISTRO`, columnas técnicas ocultas y protecciones con las funciones existentes de `RegistroGoogle.gs`, siempre que sean reutilizables. El texto de `LEER PRIMERO` es breve y genérico;
    - subcarpetas `Plantillas/` y `Consolidados/`.
- **Localización y validación:** en la carpeta se busca **un único** Spreadsheet llamado `Empiria_Base_de_Datos`; si hay cero o más de uno, queda incompleta o ambigua. Su `SYS - Instancia.ID_CARPETA` debe coincidir con la carpeta, lo que impide que una copia apunte a otra instancia. Los demás IDs se leen de `SYS - Instancia` y se comprueba que existan, que estén dentro de la carpeta y que sean del tipo correcto. Para cada pestaña requerida se comprueba que exista y que sus encabezados de la fila 1 coincidan exactamente.
- **Nuevo módulo `src/servidor/Instancia.gs`:**
  - `extraerIdInstancia_(texto)`;
  - `validarInstancia_(id)`, que devuelve `{ estado: 'ok'|'formato'|'sin_acceso'|'incompleta'|'ambigua'|'ajena', nombre, editable, faltantes[], invalidos[], ids }` sin escribir nada. Con `ambigua`/`ajena`, Config muestra el motivo como en CA2 y CA7b;
  - `abrirInstancia_(id)`: valida, devuelve `ids` o lanza `INSTANCIA: …`, y guarda el resultado en `CacheService.getUserCache()` durante 5 minutos, con la clave del ID. **Solo se cachea `ok`**, y `repararInstancia` invalida la clave. Con caché, cada llamada sigue comprobando el formato del ID y abre los libros por ID: si la apertura falla, el error se traduce a `INSTANCIA:` y se borra la clave. Una pestaña o encabezado alterado durante esos 5 minutos lo detecta el lector o el *preflight* correspondiente (`ESTRUCTURA:`/`DESTINO_INCOMPATIBLE`);
  - `crearInstancia(nombre)`, `repararInstancia(id)` y `consultarInstancia(texto)`: estos tres son públicos porque los usa Config.
- **Cliente:** `Config.html` es una página completa que incluye `Estilos` y Alpine, con su propio store pequeño (`config`). `Reactivos.html` (`llamarServidor`) antepone la instancia. `AlpineSistema.html` pierde los textos de Spring y lee y escribe mediante los endpoints nuevos: `obtenerParametrosSistema(instancia)`, `actualizarParametroSistema(instancia, codigo, valor)` y `obtenerCatalogosSistema(instancia)`. Se conservan los nombres para tocar menos la UI. Lo que hoy inyecta `doGet` como `configuracionInicial` pasa a leerse de la instancia, con el mismo formato `{ disponible, origen, datos|error }`.
- **Lector CU-005 (`ReportesServidor.gs`):** lee las tablas en lote, con un solo `getValues` por hoja. La unión es persona ↔ contribución mediante `SYS - Orígenes` (`ID investigador Empiria`, `ID registro destino`) y la ficha sale de `DB - Reg. Investigador`. El tratamiento por columna sigue `MAPEO_SHEETS_CU005.md`. Se conservan las condiciones de prueba `estructura`/`repositorio`. `BaseDatos.gs` se conserva solo como fuente de la siembra de ejemplo (CA21) y como fixture de tests; ningún endpoint lo lee directamente.
- **Objetivo Baseline:** Widely available.
- **Datos y dónde viven:** todo en el Drive del usuario, dentro de la carpeta de la instancia. Script Properties solo conserva `EMPIRIA_ADMINISTRADORES` para las funciones privadas de Registro.
- **Dependencias externas:** ninguna nueva. Se retira Spring.

## 7. Datos, privacidad y seguridad

- La instancia contiene datos personales de investigadores (DNI, correo, celular). El lector de CU-005 no devuelve DNI ni celular. Devuelve el correo solo si la vista actual ya lo muestra.
- El ID de instancia no es un secreto. El control de acceso lo hace Drive (el usuario debe tener acceso a la carpeta). El servidor comprueba la instancia en cada llamada (con la caché de `ok` descrita en §6) y nunca confía en IDs de archivos enviados por el cliente: solo recibe el ID de la carpeta, y los demás IDs se derivan de `SYS - Instancia` validado.
- Las entradas de texto (nombre de la instancia, parámetros) se validan en el servidor. En las celdas de texto que vienen del usuario, los valores que empiezan por `= + - @` se prefijan con `'` para evitar la inyección de fórmulas (CA11). Los datos sembrados se escriben con su tipo (fecha, número), sin prefijo.
- No se versionan IDs reales de carpetas ni de libros; los tests usan IDs ficticios.
- La revisión de seguridad (`cerbero`) se hace al cerrar los cortes 2 y 3.

## 8. Riesgos y supuestos

| Riesgo o supuesto | Probabilidad | Plan si ocurre |
|---|---|---|
| Crear la estructura completa supera el tiempo de ejecución (6 min) o es lenta | Media | Escrituras en lote (`setValues` por pestaña), sin formatos innecesarios. Si aun así es lenta, se separa en «crear BD» y «crear Registro» con reparación reanudable (CA7). |
| Las protecciones del Registro necesitan funciones pensadas para copias por tarea | Media | Se reutilizan si encajan; si no, la protección se aplica al preparar cada tarea (flujo actual), y la plantilla de la instancia queda sin protección, documentado. |
| Las columnas de metadatos de las tablas de destino no se deducen del esquema | Media | Se extraen de `RegistroRecoleccion.gs` y se añade una prueba de que la BD generada pasa el *preflight* de recolección. |
| `MAPEO_SHEETS_CU005.md` deja decisiones abiertas (identidad canónica, días, monedas) | Alta | Se aplica la regla conservadora del propio mapeo: un dato dudoso queda vacío y se marca como incompleto. Se anota cada decisión en el mapeo. |
| El despliegue «usuario que accede» obliga a cada usuario a autorizar permisos de Drive | Segura | Es aceptado; se documenta en el README. |
| Un usuario sin permiso de edición abre la instancia | Media | CA10b. |

## 9. Preguntas abiertas

- [x] Sembrar datos de ejemplo: sí, corte 4b (CA20). · Piero · 2026-12-03.
- [x] Nombre de carpeta `Empiria · <nombre>`: aprobado. · Piero · 2026-12-03.

## 10. Revisiones (pez dorado)

| Fecha | Enfoque | Veredicto | Aplicados | Descartados (motivo) |
|---|---|---|---|---|
| 2026-12-03 | funcionalidad | LISTO CON CAMBIOS | CA4 movido al corte 2; caché solo de `ok` con invalidación; estados `ambigua`/`ajena` y CA7b; excepción de Config en CA9; instancia en Registro* mediante `EMPIRIA_INSTANCIA_EDITOR` (CA14); prefijo `PERMISO:` y CA10b; `LockService` en CA7; escape solo en texto de usuario; baja aprobada y único parámetro sembrado precisados; CA19 verificado; numeración CA20/CA21 ordenada | — |
