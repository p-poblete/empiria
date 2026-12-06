# Especificación — Instancia por ciclo y esquema JSON (fase 2)

Versión: 0.2 · Fecha: 2026-12-06 · Estado: aprobada tras revisión

Contexto: `docs/plan-entrega-final.md` (fase 2). Rama `feat/calidad` (o una rama `feat/instancia-ciclo` desde ella). Convenciones del repositorio en `AGENTS.md` y `CONTRIBUTING.md`.

## 1. Encuadre

- **Objetivo:** una instancia de Empiria es una carpeta raíz con la configuración compartida y un `esquema.json` editable, más una subcarpeta por ciclo académico con su propia base de datos. Las columnas de las tablas de captura y destino salen de `esquema.json`. Cambiarlo y reparar el ciclo activo cambia las columnas sin volver a desplegar.
- **Usuario:** el director o la directora de investigación, que crea la instancia, abre el primer ciclo y ajusta columnas desde Config. También el profesor del curso, que evalúa los puntos 1 y 2 de su feedback: «columnas modificables desde un JSON» y «una instancia por ciclo».
- **Métrica de éxito:** en Apps Script real, se crea una raíz nueva, se abre el ciclo 2026-II y se añade una columna en `esquema.json` desde Config. Tras «Guardar y aplicar», la columna aparece en la pestaña `R - …` de `Empiria_Registro` y en la `DB - …` del ciclo, sin perder filas.
- **Fecha límite:** lunes 2026-12-07 (una jornada). La fase 3 empieza el martes 8.

## 2. Problema

Hoy una instancia es una única carpeta con una sola BD para todos los ciclos. Los ciclos salen del catálogo `ciclosAcademicos` y del parámetro `CICLO_VIGENTE`. Las columnas están copiadas a mano en `Esquema.gs` y en `docs/esquema-sheets.json`, con claves distintas. Además, la validación exige el orden exacto de los encabezados. El profesor pidió columnas editables desde un JSON y una instancia por ciclo, y nada de eso existe.

## 3. Alcance

Incluye:

- `esquema.json` (formato v4) como fuente única de las columnas de negocio de captura (`R - …`) y destino (`DB - …`). El repositorio trae el predeterminado y el código no conserva ninguna copia hecha a mano.
- Validador del esquema con errores legibles y avisos.
- Nueva estructura: raíz (`esquema.json`, libro `Empiria_Instancia`, carpeta `Ciclos/`) y una subcarpeta por ciclo (`Empiria_Base_de_Datos`, `Empiria_Registro`, `Plantillas/`, `Consolidados/`).
- `SYS - Ciclos` sustituye al catálogo `ciclosAcademicos` y al parámetro `CICLO_VIGENTE`.
- Crear la raíz, abrir el **primer** ciclo, validar y reparar (raíz + ciclo activo) con una política no destructiva.
- Lectura por nombre de columna, sin depender del orden, en reportes, tareas, consolidados y el backend `Registro*`. Todo lee del ciclo indicado en la URL.
- Editor del esquema en Config: ver, validar, guardar, restaurar el predeterminado y aplicarlo al ciclo activo.

### Fuera de alcance

- Cerrar ciclos y abrir un segundo ciclo mientras otro está activo (fase 3, vista Ciclo).
- Login y roles: `SYS - Usuarios` se crea, pero nadie la lee todavía (fase 3).
- Classroom real, recolección desde la app y reportes multiciclo (fase 3).
- Migrar instancias de la versión 1: se crea una raíz nueva.
- Editar desde el JSON las tablas `SYS - …`, `CFG - …` o las columnas técnicas, que siguen fijas en el código.
- Aplicar cambios del esquema a ciclos cerrados.

## 4. Criterios de aceptación

### Esquema

- [ ] CA1. Fuente única: el esquema predeterminado vive en `esquema/predeterminado.json`. `npm run build:esquema` genera `src/servidor/EsquemaPredeterminado.gs` (`var ESQUEMA_PREDETERMINADO_ = …;`, con una cabecera «generado, no editar»). Un test falla si el `.gs` no coincide con el JSON. Desaparecen `captura` de `Esquema.gs` y `docs/esquema-sheets.json`. `README.md` y `AGENTS.md` apuntan al nuevo archivo.
- [ ] CA2. El formato v4 es:
  ```json
  { "version": 4,
    "tablas": [
      { "captura": "R - Journal", "destino": "DB - Journal",
        "columnas": [ { "nombre": "TÍTULO DEL ARTÍCULO", "tipo": "texto", "obligatoria": true },
                      { "nombre": "CUARTIL", "tipo": "texto", "catalogo": "carreras", "oculta": false } ] } ] }
  ```
  Solo `nombre` es obligatorio. `tipo` ∈ {`texto`, `numero`, `fecha`, `url`, `correo`} y vale `texto` si falta. `obligatoria` y `oculta` son booleanos que valen `false` si faltan. `catalogo` es un ID de catálogo de `CFG - Catálogos`. `columnas` lista **solo** columnas de negocio.
- [ ] CA3. Columnas técnicas fijas en el código: `R - …` = `ID registro origen`, `ID contribución canónica`, `ID registro padre origen` + negocio + `Fecha académica adicional`, `Ciclo de contribución`, `Moneda`. `DB - …` = `ID` + negocio + `COLUMNAS_META_DESTINO_`. La expansión del esquema predeterminado produce **exactamente** las columnas actuales de las 12 secciones (test de equivalencia contra un *snapshot* de `ESQUEMA_REGISTRO.captura` sacado antes del cambio y guardado en `tests/fixtures/`).
- [ ] CA4. `validarEsquema_(objeto, idsCatalogos, esquemaAnterior)` es pura (`esquemaAnterior` puede ser `null`; un catálogo «existe» si `CFG - Catálogos` tiene al menos una fila con ese ID) y devuelve `{ errores: [], avisos: [] }`. Cada mensaje indica dónde está el fallo, por ejemplo `Tabla 4 (R - Journal), columna 7 (CUARTIL): el catálogo «cuartiles» no existe en CFG - Catálogos`. Es un error:
  - JSON ilegible (con la posición, si el motor la da);
  - un texto de más de 200 000 caracteres;
  - `version` que no es un entero ≥ 4;
  - `tablas` vacía o que no es una lista;
  - `captura` sin el prefijo `R - ` o `destino` sin el prefijo `DB - `;
  - nombres de pestaña de más de 90 caracteres o repetidos;
  - faltar `R - Reg. Investigador` o `R - Base`, o que su `destino` no sea `DB - Reg. Investigador` y `DB - Base` respectivamente;
  - columna sin nombre, de más de 100 caracteres, repetida en la tabla o igual a una columna técnica;
  - `tipo` desconocido;
  - `catalogo` inexistente;
  - claves desconocidas en la tabla o en la columna;
  - una tabla sin columnas.
  - usar como `captura` los nombres reservados `R - Participantes` o `R - Actividades`;
  - `obligatoria` u `oculta` que no sean booleanos.

  Es un aviso (no bloquea) quitar o renombrar una columna respecto de `esquemaAnterior`. Renombrar equivale a quitar y añadir: los datos del ciclo quedan bajo el nombre viejo (huérfana) y no se trasladan, y Reportes mostrará vacío ese campo. El aviso lo dice así.
- [ ] CA5. El esquema predeterminado asigna:
  - `tipo`: `fecha` si el nombre empieza por «Fecha»/«FECHA»; `numero` a `Presupuesto …`, `H-INDEX`, `JIF …` y `JCI …`; `url` a `LINK …`/`link …`/`Link …` y `CTIVITAE`; `correo` a `Correo`;
  - `catalogo`: `carreras` a «Carrera profesional», `lineasInvestigacion` a «Línea de investigación 1/2/3», `categoriasDocente` a «Categoría», `dedicaciones` a «Tipo de dedicación» y `nivelesRenacyt` a «Nivel clasificación RENACYT»;
  - `obligatoria: true` a la primera columna de negocio de cada tabla y a `DNI`, `Apellidos`, `Nombres` y `Correo`.
- [ ] CA6. Una pestaña `R - …` se crea con: columnas `oculta` escondidas; validación en lista (`requireValueInList` con las descripciones del catálogo, `setAllowInvalid(false)`) para `catalogo`; `requireDate` para `fecha`; `requireNumber` para `numero`; formato de texto plano (`@`) para `texto`, `url` y `correo`. `obligatoria` solo se guarda: la aplicará la recolección en la fase 3.

### Estructura raíz + ciclo

- [ ] CA7. `crearInstancia(nombre)` crea la carpeta `Empiria · <nombre>` con:
  - `esquema.json` (`application/json`, copia del predeterminado);
  - `Empiria_Instancia`: `CFG - Parámetros` (sin `CICLO_VIGENTE`), `CFG - Catálogos` sembrado con los catálogos reales actuales (`facultades`, `carreras`, `planesEstudio`, `lineasInvestigacion`, `categoriasDocente`, `dedicaciones`, `nivelesRenacyt`, `tiposActividad`), sin `ciclosAcademicos` y sin las filas `DEMO-CLS-…` de `clasesClassroom`, `SYS - Instancia`, `SYS - Usuarios` y `SYS - Ciclos`;
  - la carpeta vacía `Ciclos/`.

  `SYS - Instancia` guarda `VERSION_ESTRUCTURA=2`, `ID_CARPETA`, `ID_ESQUEMA`, `ID_CARPETA_CICLOS` y `FECHA_CREACION`. `SYS - Usuarios` (`Correo`, `Rol`, `Nombre`, `Activo`) lleva una fila con el correo de quien crea la instancia, rol `director`, si `Session.getActiveUser()` lo devuelve. `SYS - Ciclos` tiene las columnas `ID ciclo`, `Nombre`, `Estado`, `Fecha inicio`, `Fecha fin`, `ID carpeta`, `ID base de datos`, `ID registro`, `ID carpeta plantillas`, `ID carpeta consolidados`, `Versión esquema` y `Fecha apertura`. No crea ningún ciclo. Ya no existe la opción «Incluir datos de ejemplo» (se retiró en la fase 1) ni se siembra ningún dato de prueba. Test: en una raíz recién creada, el esquema predeterminado valida sin errores.
- [ ] CA8. `abrirCiclo(instancia, { id, fechaInicio, fechaFin })` (público, exige edición):
  - rechaza con `INSTANCIA: el esquema no es válido; corrígelo en Config` si `esquema.json` tiene errores;
  - valida `id` contra `^20\d{2}-(I|II)$`, las fechas `AAAA-MM-DD` y que `fechaFin > fechaInicio`;
  - rechaza un `id` repetido con `INSTANCIA: el ciclo <id> ya existe`, y un ciclo nuevo cuando ya hay uno `ACTIVO` con `INSTANCIA: ya hay un ciclo activo; ciérralo en la fase de ciclos`;
  - crea `Ciclos/<id>/` con `Empiria_Base_de_Datos`, `Empiria_Registro` (R- según el esquema), `Plantillas/` y `Consolidados/`;
  - la BD lleva `DB - …`, `ACT - …`, las tablas `SYS - …` operativas de hoy salvo `SYS - Esquema`, que se elimina, más `SYS - Tareas` y `SYS - Ciclo` (Clave/Valor: `ID_CARPETA_INSTANCIA`, `ID_CICLO`, `VERSION_ESQUEMA`);
  - **primero** crea (o reutiliza, si ya existe una única) la carpeta `Ciclos/<id>/` y escribe la fila `ACTIVO` en `SYS - Ciclos` con `ID carpeta`; después crea el resto y rellena los IDs de la fila.

  Todo ocurre bajo `bloquearInstancia_()`. Si se interrumpe, el ciclo ya figura como activo (estado `incompleta`) y «Reparar» completa lo que falte; reintentar `abrirCiclo` con el mismo `id` da «ya existe». Test: `abrirCiclo` interrumpido tras escribir la fila → `repararInstancia` → `ok`, sin carpetas duplicadas.
- [ ] CA9. `validarInstancia_(id)` devuelve uno de estos estados: `ok`, `formato`, `sin_acceso`, `antigua` (carpeta con `Empiria_Base_de_Datos` en la raíz o `VERSION_ESTRUCTURA` ≠ 2: «crea una raíz nueva»), `incompleta`, `ambigua`, `ajena`, `esquema_invalido` (con la lista de errores) o `sin_ciclo` (raíz válida sin ciclo `ACTIVO`). Valida la raíz y **solo** el ciclo activo; los ciclos cerrados no se validan al abrir. Si `SYS - Ciclo.ID_CARPETA_INSTANCIA` apunta a otra raíz, el estado es `ajena`. Devuelve también `avisos` (columnas huérfanas). La carpeta del ciclo activo borrada o inaccesible da `incompleta` (la raíz sí es accesible). Precedencia (gana el primero que se cumpla): `formato` > `sin_acceso` > `antigua` > `ajena`/`ambigua` > `incompleta` (raíz) > `esquema_invalido` > `sin_ciclo` > `incompleta` (ciclo activo) > `ok`.
- [ ] CA10. Encabezados por nombre: una pestaña es válida si contiene todas sus columnas requeridas, en cualquier orden y sin nombres repetidos entre ellas. Las columnas que sobran son huérfanas: aparecen en `avisos` y no la invalidan. Esto vale para todas las pestañas de la raíz y de la BD del ciclo (`encabezadosCoinciden_` pasa a comprobar que estén contenidas). Excepción: las `R - …` de `Empiria_Registro` exigen coincidencia exacta y en orden, porque se copian como plantilla y la captura se lee por posición.
- [ ] CA11. `repararInstancia(id)` actúa sobre la raíz y el ciclo activo; es idempotente y no destruye nada:
  - crea los archivos, carpetas y pestañas que falten, y `esquema.json` desde el predeterminado si no existe;
  - en `DB - …`/`ACT - …`/`SYS - …`/`CFG - …` añade al final las columnas requeridas que falten, sin borrar, renombrar ni reordenar nada;
  - en `Empiria_Registro` (plantilla sin datos de estudiantes) vuelve a crear **siempre** todas las `R - …` desde el esquema, para que también se apliquen los cambios de `tipo`, `catalogo` y `oculta`, y borra las `R - …` que ya no están en el esquema;
  - las `DB - …`/`ACT - …` de tablas quitadas del esquema no se borran: quedan huérfanas y van a `avisos`. Las `ACT - …` se derivan de las capturas con actividades (`R - Proyectos internos`, `R - Semilleros`, `R - Grupo Investigación`) que estén en el esquema;
  - sin ciclo activo (`sin_ciclo`), repara solo la raíz y devuelve `ciclo: null`;
  - rechaza `ambigua`, `ajena`, `antigua` y `esquema_invalido` con su motivo, y a los usuarios sin edición con `PERMISO: solo lectura`;
  - devuelve `{ estado, creadas, columnasAnadidas, avisos }`.
- [ ] CA12. `doGet`:
  - sirve `Config.html` cuando falta `?instancia=`, cuando el estado no es `ok` o cuando `vista=config`; `config` entra en la lista blanca de vistas;
  - con `sin_ciclo`, Config muestra el formulario «Abrir el primer ciclo»;
  - el selector de ciclos y el ciclo vigente salen de `SYS - Ciclos`, con nombre visible `Ciclo <id>` como hoy;
  - un `?ciclo=` desconocido cae en el ciclo activo.

### Lectura por ciclo

- [ ] CA13. `abrirCicloInstancia_(abierta, ciclo, escritura)` resuelve el ciclo (`Ciclo 2026-II` o `2026-II`) en `SYS - Ciclos` y devuelve `{ id, nombre, estado, ids: { carpeta, bd, registro, plantillas, consolidados } }`. Si no existe, lanza `INSTANCIA: ciclo desconocido`. Con `escritura` y el ciclo `CERRADO`, lanza `PERMISO: ciclo cerrado`. Los fallos al abrir sus archivos invalidan la caché como hoy.
- [ ] CA14. Los endpoints con datos de ciclo reciben `(instancia, ciclo, …)`: `obtenerDatosReportes`, `obtenerConsolidadoCiclo`, `obtenerContextoTareas`, `obtenerPlantillasTarea`, `crearPlantillaInstancia`, `publicarActividadDemo` y `cancelarActividadDemo`. En el cliente, `llamarServidorCiclo(endpoint, …)` (en `comun/Base`) antepone la instancia y el ciclo **ya resuelto por `doGet`** (el campo `ciclo` de los datos de la página: el de la URL si existe en `SYS - Ciclos`, si no el activo), nunca el texto crudo de la URL. Los de configuración (`obtenerParametrosSistema`, `actualizarParametroSistema`, `obtenerCatalogosSistema`) siguen con `(instancia, …)` y leen `Empiria_Instancia`.
- [ ] CA15. Reportes lee la BD del ciclo de la URL. Una tabla `DB - …` ausente del esquema se omite. Una columna que el lector espera y no está en la pestaña da un valor vacío. `ESTRUCTURA:` queda solo para las pestañas `SYS - …`, `DB - Reg. Investigador` o una columna técnica que falten. Cambiar el ciclo en Reportes navega a la URL con el nuevo `ciclo` (no filtra en local). El resto de la vista no cambia.
- [ ] CA16. Tareas y Plantillas usan las carpetas y la BD del ciclo de la URL. Publicar exige un ciclo `ACTIVO`. `clasesClassroom` sigue siendo un catálogo de `CFG - Catálogos` con `ciclo`, pero sin semillas: sin clase para el ciclo, la vista muestra el aviso ya existente de «sin clase».
- [ ] CA17. El backend `Registro*` recibe el esquema de la instancia y el ciclo activo, en lugar de `ESQUEMA_REGISTRO.captura`:
  - `configuracionRegistro_` devuelve también `esquema` y los `ids` del ciclo;
  - `seccionesRegistro_` y `contratoSeccionRegistro_` reciben el esquema expandido;
  - `SYS - Contexto.Versión de esquema` toma `esquema.version`.

  Los tests de registro y recolección pasan con el esquema predeterminado.

  Toda escritura en `DB - …`/`ACT - …`/`SYS - …` mapea por encabezado (como ya hace `guardarFilaRegistro_`), nunca por el orden del esquema. Las columnas de negocio que el código lee por nombre (Reportes, `Registro*`) se tratan como opcionales: si el usuario las quita, el valor queda vacío.

### Editor del esquema (Config)

- [ ] CA18. Endpoints públicos de Config. Exigen un ID con formato válido y acceso a la carpeta, y están exentos del estado `ok`:
  - `obtenerEsquema(instancia)` → `{ texto, version, errores, avisos, tareasPublicadas, puedeEditar }`;
  - `validarEsquema(instancia, texto)` → `{ errores, avisos }`, sin escribir nada;
  - `guardarEsquema(instancia, texto)`: exige edición y rechaza si hay errores. Si el objeto normalizado sin `version` difiere del guardado, guarda con `version` = guardada + 1 (reformatear no sube la versión). Escribe **primero** el esquema y después aplica la reparación de CA11 (raíz + ciclo activo, o solo raíz en `sin_ciclo`), por lo que sirve para salir de `esquema_invalido`: el rechazo por `esquema_invalido` solo vale para `repararInstancia` llamado solo. Invalida la caché y devuelve `{ errores, avisos, version, reparacion }`. Sin diferencias, no escribe pero sí repara (así Guardar también arregla un ciclo `incompleta`), y la UI no pide la confirmación de CA19. La app nunca queda en `incompleta` entre guardar y aplicar;
  - `restaurarEsquema(instancia)` hace lo mismo con el predeterminado.

  `tareasPublicadas` cuenta las filas de `SYS - Tareas` del ciclo activo con `Estado` = `Completado`, el valor que escribe la publicación.
- [ ] CA19. La UI de Config tiene una sección «Esquema de tablas»:
  - un área de texto con el JSON (monoespaciada, al menos 20 líneas);
  - botones Validar, Guardar y aplicar, y Restaurar predeterminado; tras guardar se muestran las columnas añadidas y las huérfanas;
  - la lista de errores con `role="alert"` y la de avisos.

  Si `tareasPublicadas > 0`, Guardar y aplicar y Restaurar piden confirmación: «Hay N tareas publicadas en este ciclo; sus entregas dejarán de recolectarse». Sin edición, el área es de solo lectura y los botones de escritura no aparecen. Con `esquema_invalido`, Config abre directamente en esta sección. La vista `Configuracion` enlaza a ella con `target="_top"` a `?instancia=…&vista=config`. Los textos van en español.
- [ ] CA20. El JS de Config usa el adaptador de promesas existente. Las listas de errores y avisos se construyen con nodos de texto, nunca con `innerHTML`, porque el JSON lo escribe el usuario.

### Calidad

- [ ] CA21. `npm test` (lint incluido) y `npm run test:browser` pasan. Hay tests nuevos para:
  - el validador (cada tipo de error y un caso válido);
  - la equivalencia del predeterminado (CA3);
  - crear raíz → abrir ciclo → validar `ok`;
  - `sin_ciclo`;
  - `antigua`;
  - reparar: añadir una columna llega a DB y R- y una quitada queda huérfana sin perder filas;
  - leer reportes del ciclo con una columna desordenada o ausente;
  - `PERMISO: ciclo cerrado`;
  - el flujo de Config en el navegador (validar con un error y guardar).

  Además: esquema guardado inválido → guardar uno válido → estado `ok`; guardar en `sin_ciclo`; tras quitar una columna del medio, una escritura en `DB - …` cae en las columnas correctas.

  El test de `PERMISO: ciclo cerrado` pone `Estado` = `CERRADO` directamente en `SYS - Ciclos` del doble, porque cerrar ciclos es de la fase 3.

  Los dobles de Drive y Sheets (`tests/dobles-drive.cjs`) se amplían para crear y leer archivos JSON.
- [ ] CA22. Verificación en Apps Script (`npm run subir`, previa confirmación de Piero): raíz nueva → primer ciclo 2026-II → las 7 vistas cargan sin errores propios en la consola → se añade una columna en Config → Guardar y aplicar → la columna aparece en `R - …` y `DB - …`.

## 5. Cortes verticales

| Corte | Qué se puede usar o enseñar al terminarlo | Criterios |
|---|---|---|
| 1 | Esquema v4 como fuente única, expansión y validador puros, con tests de equivalencia. La app funciona igual que hoy, pero genera las columnas desde el JSON. | CA1–CA6, CA17 (parte de expansión), CA21 (parte) |
| 2 | Crear la raíz, abrir el primer ciclo, validar y reparar sin destruir nada; Config guía de la raíz al primer ciclo; `SYS - Ciclos` alimenta el selector. La vista Ciclo sigue siendo el borrador estático actual. | CA7–CA13, CA21 (parte) |
| 3 | Reportes, Tareas, Plantillas, Consolidados y `Registro*` leen del ciclo de la URL y por nombre de columna. | CA14–CA17, CA21 (parte) |
| 4 | Editor del esquema en Config, de punta a punta, y verificación en Apps Script. | CA18–CA22 |

## 6. Decisiones técnicas

- **Stack:** Google Apps Script (V8) + HtmlService + Alpine, con `var` y dos espacios. Sin dependencias nuevas.
- **Fuente única del esquema:** un JSON en `esquema/` y un `.gs` generado, con el mismo patrón que `Tailwind.html`. Se descarta leerlo con `HtmlService.createHtmlOutputFromFile`: no aporta nada y es más frágil.
- **Qué es fijo y qué es editable:** el JSON solo contiene columnas de negocio. Las columnas técnicas, `R - Participantes`, `R - Actividades`, `SYS - Contexto` y las tablas `SYS - …` y `CFG - …` siguen en `Esquema.gs`, que se renombra a `ESTRUCTURA_FIJA_` con `auxiliares` y `tablasSistema`.
- **Esquema por instancia:** está en la raíz y la caché lo guarda junto a la instancia (5 min; se invalida al guardar o reparar). Cada ciclo anota en `SYS - Ciclo` y `SYS - Ciclos` la versión con la que se creó o reparó por última vez.
- **Política no destructiva:** la BD solo crece (columnas al final). La plantilla `Empiria_Registro` se regenera, porque no contiene datos. El cambio de esquema afecta solo al ciclo activo.
- **Sin migración:** las instancias v1 dan `antigua`.
- **Baseline:** Widely available (solo afecta a Config).

## 7. Datos, privacidad y seguridad

- `SYS - Usuarios` guarda el correo de quien crea la instancia, en su propio Drive. No se registra en ningún otro sitio.
- El JSON del usuario se parsea con `JSON.parse` y se valida antes de usarse. Nunca se evalúa. En la UI solo se muestra como texto.
- Los valores de celda que empiezan por `= + - @` siguen prefijándose con `'` (CA11 de la spec anterior).
- Los endpoints de escritura de Config exigen edición en la carpeta raíz. `abrirCiclo`, `guardarEsquema`, `restaurarEsquema` y `repararInstancia` usan `bloquearInstancia_()`.
- Sin secretos ni datos reales en `tests/fixtures/`.

## 8. Riesgos y supuestos

| Riesgo o supuesto | Probabilidad | Plan si ocurre |
|---|---|---|
| Crear la raíz o un ciclo supera el tiempo de ejecución (muchas pestañas y validaciones) | Media | Agrupar las escrituras por pestaña (ya se hace) y dejar que «Reparar» complete; medirlo en Apps Script en el corte 2 |
| `CacheService` no admite un valor de más de 100 KB con el esquema | Baja | Guardar el esquema en su propia clave; si no cabe, leerlo de Drive en cada petición |
| `DriveApp.createFile(nombre, texto, 'application/json')` exige un scope que no está en `appsscript.json` | Baja | `drive` ya está; comprobarlo en el corte 2 |
| Regenerar `R - …` invalida las entregas de tareas ya publicadas | Alta si se cambia el esquema a mitad de ciclo | Confirmación en Guardar y aplicar y en Restaurar (CA19). La recolección compara la versión (ya existente) |
| Una jornada no alcanza para los 4 cortes | Media | El corte 4 puede pasar al martes por la mañana; los cortes 1–3 son prioritarios |

## 9. Preguntas abiertas

Ninguna. Piero decidió el 2026-12-06: el JSON cubre captura y destino; reparar solo toca el ciclo activo; el editor va en la app; SYS - Personas queda en la BD de cada ciclo.

## 10. Revisiones (pez dorado)

| Fecha | Enfoque | Veredicto | Aplicados | Descartados (motivo) |
|---|---|---|---|---|
| 2026-12-06 | funcionalidad | NO LISTO (1 bloqueante) | Catálogos reales sembrados y regla de «catálogo existe» (CA4, CA7); ciclo resuelto por `doGet` en `llamarServidorCiclo` (CA14); `R - …` regeneradas siempre (CA11); Guardar aplica en el mismo paso (CA18); confirmación en Guardar y Restaurar (CA19); `esquemaAnterior` en el validador (CA4); precedencia de estados y `abrirCiclo` rechaza esquema inválido (CA8, CA9); sin datos de ejemplo (CA7); `R - …` exactas al validar (CA10); renombrar = quitar + añadir (CA4); fixture `CERRADO` (CA21); versión por objeto normalizado (CA18) | — |
| 2026-12-06 | funcionalidad (revisor nuevo) | LISTO CON CAMBIOS (0 bloqueantes) | Guardar escribe antes de reparar y sale de `esquema_invalido` (CA18); guardar en `sin_ciclo` (CA11, CA18); `abrirCiclo` escribe la fila primero y es recuperable (CA8); escritura por encabezado (CA17); destinos fijos de las capturas requeridas (CA4); bloqueo en reparar y restaurar (§7); mensaje de ciclo repetido (CA8); ejemplo de CA2 válido; tablas quitadas (CA11); `puedeEditar` (CA18); guardar sin cambios repara (CA18); carpeta de ciclo borrada = `incompleta` (CA9) | — |
