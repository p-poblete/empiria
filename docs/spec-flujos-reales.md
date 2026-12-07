# Especificación — Flujos reales (fase 3)

Versión: 0.2 · Fecha: 2026-12-06 · Estado: aprobada tras revisión

Contexto: `docs/plan-entrega-final.md` (fase 3) y `docs/spec-instancia-ciclo.md` (estructura v2, ya implementada en `feat/instancia-ciclo`). Rama `feat/flujos-reales`, creada desde `feat/instancia-ciclo`. Convenciones en `AGENTS.md` y `CONTRIBUTING.md`.

## 1. Encuadre

- **Objetivo:** Empiria deja de tener partes simuladas. El acceso pasa por `SYS - Usuarios`; el director gestiona ciclos y vincula sus cursos reales de Classroom. CU-002 crea tareas reales de Classroom con una copia de la plantilla para cada estudiante. Un botón recolecta las entregas en la BD del ciclo, y CU-005 informa por ciclo y entre ciclos.
- **Usuarios:** el director o la directora de investigación, que hace todo y es profesor de los cursos de Classroom; el lector, que solo consulta; el profesor del curso, que evalúa el punto 4 del feedback: «flujos completamente funcionales, nada en modo demo».
- **Métrica de éxito:** el recorrido real del jueves en Apps Script con la cuenta de prueba: raíz → ciclo → clase vinculada → tarea publicada → un estudiante entrega → «Recolectar» → el registro aparece en CU-005 del ciclo y en el comparativo.
- **Fecha límite:** miércoles 2026-12-09. El jueves 10 por la mañana se hace el recorrido y se documenta.

## 2. Problema

Hoy cualquier cuenta con acceso a la carpeta usa la app. Las vistas Ciclo y Clases son borradores. Las clases y sus estudiantes se escriben a mano en el catálogo `clasesClassroom`. CU-002 solo simula la publicación (`publicarActividadDemo`, `CondicionesPrueba`, `Simulación = Sí`). La recolección solo se puede ejecutar desde el editor (`Registro*_`, con `EMPIRIA_ADMINISTRADORES` y `EMPIRIA_INSTANCIA_EDITOR`) y depende de identidades y asignaciones que nadie crea. CU-005 no compara ciclos.

## 3. Alcance

Incluye:

- Acceso con dos roles, `director` y `lector`, a partir de `SYS - Usuarios`. Sin alta, la app deniega el acceso.
- Vista Ciclo: listar ciclos, cerrar el activo y abrir el siguiente.
- Vista Clases: vincular cursos de Classroom del director al ciclo activo (`SYS - Clases`, una o varias) y ver sus estudiantes en vivo.
- CU-002 real: crear y cancelar `courseWork` en Classroom con la copia por estudiante; alta automática de identidades y asignaciones.
- Recolección por botón, desde Tareas, de las entregas `TURNED_IN` de una tarea, con un informe en la interfaz.
- CU-005: un comparativo simple entre los ciclos de `SYS - Ciclos`.
- Se retiran la simulación, `CondicionesPrueba`, `clasesClassroom`, `EMPIRIA_ADMINISTRADORES` y los puntos de entrada `Registro*_` del editor que la app ya cubre.

### Fuera de alcance

- Rol docente y permisos por clase. Editar `SYS - Usuarios` desde la app: el director edita la hoja.
- Disparador programado de recolección y recolección de borradores (`RECLAIMED`, `CREATED`…).
- Calificaciones, devoluciones (`return`) y comentarios en Classroom.
- Gestión de bajas (`RegistroBajas.gs`) desde la interfaz; se conserva tal como está.
- Reabrir un ciclo cerrado o aplicar el esquema a ciclos cerrados.
- Cursos de Classroom de los que el director no es profesor.

## 4. Criterios de aceptación

### Corte 1 — Acceso y roles

- [ ] CA1. `rolUsuario_(abierta, correo)` devuelve `'director'`, `'lector'` o `null`. Es director si el correo es el del propietario de la carpeta raíz, aunque no figure en la hoja (para el arranque). Si no, toma el rol de la fila de `SYS - Usuarios` cuyo `Correo` coincide (sin distinguir mayúsculas ni espacios), con `Activo` = `Sí` y `Rol` ∈ {`director`, `lector`}. Una fila con otro rol o con el correo repetido no da acceso, y se avisa en Config (`avisos`).
- [ ] CA2. `crearInstancia` siembra `SYS - Usuarios` con el creador como `director`, `Activo = Sí`.
- [ ] CA3. `doGet` con instancia `ok` y usuario sin rol sirve `vistas/AccesoDenegado` (código 200, sin datos de la instancia salvo su nombre), con el correo de la sesión y el texto «Pide al director que te añada en SYS - Usuarios». Un correo vacío (`getActiveUser()` sin valor) también se deniega.
- [ ] CA4. `datosPagina_` incluye `usuario: { correo, rol }`. Un lector que pide `ciclo`, `clases`, `plantillas`, `tareas` o `configuracion` recibe `inicio`. La barra (`comun/Barra`) solo muestra al lector Inicio y Reportes, y la cabecera muestra el rol.
- [ ] CA5. Autorización en el servidor: `abrirInstancia_(id, escritura)` calcula el rol de la sesión (caché de 5 min por instancia y correo). Sin rol lanza `PERMISO: sin acceso`; con `escritura` y rol distinto de `director` lanza `PERMISO: solo el director`. Los endpoints de lectura de Ciclo, Clases, Plantillas y Tareas exigen director (`PERMISO: solo el director`); los de Reportes e Inicio admiten ambos roles, incluidas las lecturas de parámetros y catálogos (`obtenerParametrosSistema`, `obtenerCatalogosSistema`) que usa Reportes; abrir un consolidado existente también, pero crearlo exige director. Config (`repararInstancia`, esquema, `abrirCiclo`) exige director; `consultarInstancia` y `crearInstancia` no cambian.
- [ ] CA6. La comprobación de `editable` de Drive se mantiene: un director sin permiso de edición en Drive sigue recibiendo `PERMISO: solo lectura`.

### Corte 2 — Ciclo

- [ ] CA7. La vista Ciclo lista `SYS - Ciclos` (ID, estado, fechas, enlace a la carpeta) con el activo destacado. Sustituye el borrador actual.
- [ ] CA8. `cerrarCiclo(instancia, idCiclo)`: solo para el ciclo `ACTIVO` y con confirmación en la interfaz. Pone `Estado = CERRADO` y `Fecha cierre` (nueva columna al final de `COLUMNAS_SYS_CICLOS_`; reparar la añade). Cancela en `SYS - Tareas` las operaciones sin publicar. No toca Classroom ni los archivos. La confirmación avisa de que **el cierre corta la recolección**: lista las tareas publicadas con entregas `TURNED_IN` sin recolectar (consulta a Classroom) y recomienda recolectarlas antes. Después, la instancia queda en `sin_ciclo` y `doGet` lleva a Config, que ofrece abrir el siguiente ciclo (flujo existente).
- [ ] CA9. `abrirCiclo` acepta una instancia con ciclos cerrados y ninguno activo (hoy exige `sin_ciclo` sin ciclos previos). El ID sigue el formato vigente `ID_CICLO_REGEX_` (`AAAA-I` o `AAAA-II`) y se ordena por año y después por semestre (I < II). El nuevo ID debe ser posterior a todos los existentes, y su `Fecha inicio` no puede ser anterior a la `Fecha fin` (columna existente de `SYS - Ciclos`) del ciclo más reciente; si esa fecha está vacía, solo se aplica la regla del ID. La vista Ciclo ofrece «Cerrar y abrir el siguiente» con un único formulario (ID y fechas del ciclo nuevo) que llama a `cerrarYAbrirCiclo(instancia, idActual, datosNuevo)`. Este endpoint valida **primero** los datos del nuevo ciclo (formato, orden y fechas) y solo después cierra y abre dentro del mismo bloqueo. Si la creación de archivos falla después del cierre, devuelve el error y la instancia queda en `sin_ciclo`, desde donde Config permite reintentar la apertura.
- [ ] CA10. Un ciclo `CERRADO` se sigue consultando en Reportes con `?ciclo=` (lectura). Las escrituras fallan con `PERMISO: ciclo cerrado` (comportamiento actual).

### Corte 3 — Clases

- [ ] CA11. Nueva tabla `SYS - Clases` en la BD del ciclo: `ID clase Classroom`, `Nombre`, `Sección`, `Enlace`, `Estado` (`Vinculada`/`Desvinculada`), `Fecha vínculo`. Se crea con el ciclo y al reparar el ciclo activo.
- [ ] CA11b. Varios directores: toda operación sobre una clase (CA13, CA14, CA19, CA20, CA23) comprueba antes `Classroom.Courses.Teachers.get(idClase, 'me')`; si falla con 403 o 404, devuelve `PERMISO: no eres profesor de esta clase en Classroom`.
- [ ] CA12. `obtenerCursosClassroom(instancia, ciclo)` devuelve los cursos `ACTIVE` donde el director es profesor (`Classroom.Courses.list({ teacherId: 'me', courseStates: ['ACTIVE'] })`, paginado), marcando los ya vinculados. Si falla, devuelve un error legible con prefijo `CLASSROOM:` (permiso, cuota o servicio).
- [ ] CA13. `vincularClase(instancia, ciclo, idClase)` comprueba con `Classroom.Courses.Teachers.get(idClase, 'me')` que el director es profesor y escribe o reactiva la fila. `desvincularClase` la marca `Desvinculada`, salvo que tenga tareas publicadas no canceladas (`VALIDACION:`). Ambos exigen ciclo activo.
- [ ] CA14. `obtenerEstudiantesClase(instancia, ciclo, idClase)` lista los estudiantes en vivo (`Courses.Students.list`, paginado): nombre, correo y `userId`. La vista Clases muestra las clases vinculadas y, al desplegar una, sus estudiantes.
- [ ] CA15. Se retira el catálogo `clasesClassroom` (siembra, lectura en `cicloActivoInstancia_` y `obtenerContextoTareas`, y fixtures). Tareas obtiene sus clases de `SYS - Clases` (solo las `Vinculada`).

### Corte 4 — CU-002 real

- [ ] CA16. Plantillas: `crearPlantillaInstancia` crea la plantilla como **copia de `Empiria_Registro` del ciclo** dentro de `Plantillas/`, no como un libro en blanco. Las plantillas que no contienen ninguna pestaña `R - …` del esquema salen marcadas como `no_publicable`.
- [ ] CA17. `publicarTarea(instancia, ciclo, datos)` sustituye a `publicarActividadDemo`. `datos` = `{ idOperacion, idClase, plantillaId, hojaInicial, hojaFinal, titulo, descripcion, fecha, hora }`. Conserva todas las validaciones actuales: idempotencia por `idOperacion`, ciclo activo, textos, fecha en hora de Lima dentro del ciclo, rango de hojas y título repetido, ahora **por clase**. Además, la clase debe estar `Vinculada` en el ciclo.
- [ ] CA18. `hojaInicial` y `hojaFinal` son **nombres** de pestaña (como hoy); el rango se toma en el orden actual de pestañas de la plantilla al publicar. Secciones: las principales son las pestañas `R - …` del esquema dentro del rango `[hojaInicial, hojaFinal]` de la plantilla elegida. Si no hay ninguna, `VALIDACION: el rango no contiene secciones de captura`. La copia de la tarea se genera con `prepararPlantillaRegistro_` (principales + auxiliares, protegida) en la subcarpeta `Plantillas/Tareas/` del ciclo.
- [ ] CA19. Publicación en Classroom, en este orden:
  1. copia de la tarea (CA18);
  2. `Courses.CourseWork.create` con `workType: 'ASSIGNMENT'`, `state: 'PUBLISHED'`, título, descripción, `dueDate`/`dueTime` en **UTC** convertidos desde la hora de Lima y `materials: [{ driveFile: { driveFile: { id }, shareMode: 'STUDENT_COPY' } }]`;
  3. lista de estudiantes;
  4. escrituras en la BD del ciclo: alta o actualización de `SYS - Personas` por estudiante (`Estado identidad = Verificada`, `ID usuario Classroom`, correo y nombre de Classroom; se reutiliza el `ID investigador Empiria` de la fila con el mismo `ID usuario Classroom` y, si no existe, se crea `INV-` + UUID), una fila de `SYS - Asignaciones` por estudiante (`Asignada`), las filas de `SYS - Secciones asignadas` (principales y auxiliares, con la versión del esquema) y la fila de `SYS - Tareas` (`ID tarea` = ID de Classroom, `ID clase Classroom`). La columna `Simulación` se retira de `COLUMNAS_SYS_TAREAS_` (las hojas existentes la conservan como huérfana, según la política de reparar).

  Los estudiantes se listan **antes** del paso 2: si la clase no tiene ninguno, `VALIDACION: la clase no tiene estudiantes` y no se crea nada.

  Las escrituras del paso 4 se preparan en memoria y se escriben al final, una vez por hoja; la fila de `SYS - Tareas` va la última. Si falla el paso 2, se envía la copia a la papelera y se devuelve `CLASSROOM: …`. Si falla el paso 4, se intenta `CourseWork.remove`, se envía la copia a la papelera, las filas ya escritas de `SYS - Asignaciones` con ese `ID tarea` se marcan `Cancelada` (las de `SYS - Personas` se conservan: son identidades válidas), se registra la operación como `Error` en `SYS - Tareas` y se devuelve `ADJUNTO: se revirtió la tarea parcial` o, si la reversión también falla, `CLASSROOM: tarea creada sin registrar; bórrala en Classroom (ID …)`.
- [ ] CA20. `cancelarTarea(instancia, ciclo, idOperacion)` sustituye a `cancelarActividadDemo`. Si la tarea está publicada, primero consulta `StudentSubmissions.list`: si hay entregas `TURNED_IN` sin recolectar (sin fila en `SYS - Entregas` con ese `ID entrega Classroom` y `Última recolección`), exige `confirmar: true` (la interfaz muestra «Hay N entregas sin recolectar que se perderán en Classroom») y sin él devuelve `VALIDACION: hay entregas sin recolectar`. Después llama a `Courses.CourseWork.remove` (si Classroom responde 404, la da por borrada), y pone `Cancelado` en `SYS - Tareas` y `Cancelada` en sus `SYS - Asignaciones`. Si la cancelación llega antes que la publicación, se conserva el registro preventivo actual.
- [ ] CA21. Se eliminan `CondicionesPrueba.html`, el parámetro `opciones.comportamiento`, la respuesta `simulacion` y todo texto «simulado» o «demo» de Tareas. La tabla de publicaciones muestra la clase y un enlace a la tarea en Classroom (`alternateLink`).

### Corte 5 — Recolección

- [ ] CA22. `configuracionRegistro_` deja de usar `EMPIRIA_ADMINISTRADORES` y `EMPIRIA_INSTANCIA_EDITOR`: recibe la instancia y el ciclo abiertos con rol director. Se eliminan `RegistroPrueba.gs` y las funciones `*EditorRegistro_`. Las pruebas existentes de `Registro*` se adaptan sin perder casos.
- [ ] CA23. `recolectarTarea(instancia, ciclo, idOperacion)` lista las entregas de la tarea (`StudentSubmissions.list`, paginado) y llama a `recolectarEntregaRegistro_` para cada una en `TURNED_IN`. Si el estudiante no tiene identidad o asignación (se unió al curso después de publicar), se le da de alta con las mismas reglas de CA19 antes de recolectar. Devuelve `{ recolectadas, sinCambios, omitidas, errores: [{ estudiante, codigo, mensaje }], pendientes }`, donde `omitidas` son las entregas no enviadas. El error de una entrega no detiene las demás.
- [ ] CA24. Límite de tiempo: si pasan 4 min 30 s, se detiene y devuelve en `pendientes` las entregas que faltan. La interfaz ofrece «Continuar» y repite la llamada pasando `pendientes` (lista de IDs de entrega) como cuarto argumento, que se procesa en lugar de volver a listar. La interfaz acumula los recuentos de todas las llamadas en un solo informe. Si una entrega se procesa dos veces, sale como `sinCambios` gracias a las huellas actuales.
- [ ] CA25. En Tareas, cada tarea publicada del ciclo activo tiene el botón «Recolectar entregas», con su estado de carga y un informe: recuentos y una lista de errores con los mensajes legibles de los códigos de `errorRegistro_` (p. ej. `COPIA_NO_IDENTIFICADA` → «La entrega no tiene una única hoja adjunta»). Cada ejecución queda en `SYS - Recolecciones`, como ahora.

### Corte 6 — CU-005 multiciclo

- [ ] CA26. `obtenerComparativoCiclos(instancia)` recorre `SYS - Ciclos` y devuelve, por ciclo: ID, estado, número de filas con datos de cada tabla `DB - …` del esquema y número de valores distintos de `ID investigador Empiria` en `SYS - Personas` con `Estado identidad = Verificada` del ciclo. Un ciclo cuya BD no se puede abrir sale con `error` y no rompe el resto.
- [ ] CA27. Reportes añade la pestaña «Comparativo entre ciclos»: una tabla de ciclos × tablas con totales por fila y columna. Una celda sin dato (ciclo con error o tabla inexistente) muestra «—», nunca un 0. Ambos roles la ven.

### Transversales

- [ ] CA28. `npm test` (con lint) y `npm run test:browser` pasan. Los dobles de `tests/` incluyen `Classroom` (Courses, Teachers, Students, CourseWork, StudentSubmissions) y `Session` con un correo configurable. Hay pruebas de: denegado, lector y director; CA9 (orden de ciclos); publicación correcta y cada reversión de CA19; cancelación con 404; recolección con error parcial y con `pendientes`.
- [ ] CA29. `src/appsscript.json` declara `oauthScopes` explícitos: `classroom.courses.readonly`, `classroom.rosters.readonly`, `classroom.profile.emails`, `classroom.coursework.students`, `drive`, `spreadsheets`, `script.scriptapp` (si la usa `ScriptApp`) y `userinfo.email`. Se documentan en el README.
- [ ] CA30. No queda ninguna referencia a `Demo`, `simulación`/`Simulación` ni `CondicionesPrueba` en `src/` (lo comprueba un test que recorre los archivos).

## 5. Cortes verticales

| Corte | CA | Depende de |
|---|---|---|
| 1 Acceso y roles | 1–6 | — |
| 2 Ciclo | 7–10 | 1 |
| 3 Clases | 11–15 | 1 |
| 4 CU-002 real | 16–21 | 3 |
| 5 Recolección | 22–25 | 4 |
| 6 Multiciclo | 26–27 | 1 |

CA28–30 se comprueban en cada corte según lo que toque. Cada corte termina con `npm test` y `npm run test:browser` en verde.

## 6. Decisiones técnicas

- Solo dos roles (decisión de Piero, 2026-12-06): el director hace todo; el lector ve Inicio y Reportes.
- Identidad automática desde Classroom (decisión de Piero): al publicar, cada estudiante del curso queda `Verificada`. La lista de Classroom es la fuente de verdad de quién investiga.
- Varias clases por ciclo (decisión de Piero), en `SYS - Clases` de la BD del ciclo; los estudiantes no se copian, se leen en vivo.
- La plantilla del CU-002 elige secciones mediante su rango de hojas; la copia que reciben los estudiantes siempre sale de `Empiria_Registro` vía `prepararPlantillaRegistro_`, para que la recolección conozca su contrato.
- `STUDENT_COPY`: Classroom crea la copia de cada estudiante. La recolección la localiza como el único adjunto de Drive de la entrega (`contextoEntregaRegistro_`, sin cambios).
- Fechas a Classroom en UTC (`dueDate`/`dueTime` son UTC según la referencia de `CourseWork`). Lima es UTC−5 sin horario de verano.
- Solo el proyecto de Google Cloud que creó una tarea puede modificarla o borrarla. Las tareas se crean y cancelan desde el mismo proyecto de Apps Script.

## 7. Datos, privacidad y seguridad

- Se guardan el correo, el nombre y el `userId` de Classroom de cada estudiante en `SYS - Personas`, dentro de la instancia. No se añade ningún dato fuera de Drive.
- La autorización se decide en el servidor; la barra oculta enlaces, pero no es un control. `cerbero` revisa los cortes 1, 4 y 5.
- Con `USER_ACCESSING`, el lector necesita acceso de lectura a la carpeta raíz y a las carpetas de los ciclos: lo comparte el director en Drive. Se documenta en el README.
- La caché de rol (5 min) se invalida al cambiar `SYS - Usuarios` solo cuando caduca; se acepta y se documenta.

## 8. Riesgos y supuestos

- **Scopes de Classroom con la cuenta institucional** (verificación de la app no hecha): Piero los prueba al subir el corte 3. Si fallan, se decide ese día con datos.
- `classroom.profile.emails` puede no devolver el correo de estudiantes de otro dominio: entonces `Correo institucional` se deja vacío y se usa el `userId`.
- Cuotas y el límite de 6 min: hay un tope de 4 min 30 s por llamada a la recolección (CA24).
- `Courses.CourseWork.remove` es el nombre del método `delete` en el servicio avanzado de Apps Script: se verifica al implementar el corte 4.
- Supuesto: el director es profesor (no solo propietario) de los cursos que vincula.

## 9. Preguntas abiertas

- Ninguna bloqueante. Ventana del recorrido real: martes 8 (cortes 1–3) y miércoles 9 (4–6).

## 10. Revisiones (pez dorado)

- 2026-12-06 · funcionalidad · LISTO CON CAMBIOS. Aplicados los 12 hallazgos: la columna `Simulación` se retira (CA19/CA30); los estudiantes tardíos se dan de alta al recolectar (CA23); reversión completa del paso 4 y escrituras al final (CA19); la cancelación exige confirmar si hay entregas sin recolectar (CA20); con varios directores se comprueba el profesor (CA11b); `cerrarYAbrirCiclo` valida antes de cerrar (CA9); orden de IDs y `Fecha fin` (CA9); aviso de corte de la recolección al cerrar (CA8); «Continuar» con `pendientes` y recuentos acumulados (CA24); fuente de los investigadores (CA26); curso sin estudiantes (CA19); hojas por nombre (CA18). Ninguno descartado; sin bloqueantes, no se repite la ronda.
