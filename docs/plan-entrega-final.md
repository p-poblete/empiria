# Plan — entrega final de Empiria

Fecha: 2026-12-05 · Estado: borrador para aprobar

## Feedback del profesor

1. Columnas de las tablas modificables desde un JSON.
2. Una instancia por ciclo.
3. Sin datos de prueba.
4. Flujos completamente funcionales: nada en modo demo.
5. Un HTML individual por cada vista.

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Vistas | Multipágina: `doGet(?vista=…)` sirve una página por vista (lista blanca) con layout común incluido. Cada vista carga solo su JS. El ciclo seleccionado viaja en la URL. |
| Instancia | Carpeta raíz (configuración, catálogos compartidos, usuarios, `esquema.json`) + subcarpeta por ciclo (`Ciclos/<ciclo>/` con su BD, `Plantillas/` y `Consolidados/`). |
| Columnas | `esquema.json` en la carpeta raíz de la instancia; se valida al abrir; editarlo cambia columnas sin redesplegar. El repo trae el esquema por defecto (fuente única: se elimina la copia a mano en `Esquema.gs`). |
| Alcance real | Login por cuenta Google con roles, Classroom real en CU-002, recolección desde la app, módulos Ciclo y Clases, CU-005 por ciclo y multiciclo. |

## Calendario (entrega: jueves 2026-12-10)

| Día | Trabajo |
|---|---|
| Sáb 5 | Fase 0 + spec de calidad + pez dorado |
| Dom 6 | Fase 1 |
| Lun 7 | Fase 2 |
| Mar 8 | Fase 3: login, Ciclo, Clases. Piero prueba los scopes de Classroom en Apps Script |
| Mié 9 | Fase 3: CU-002 real, recolección, CU-005 |
| Jue 10 (mañana) | Recorrido real, documentación de entrega |

Recortes por plazo:

- Fase 1: capas del servidor solo en los módulos que se tocan; no hay refactor global.
- Fase 3: la recolección es solo por botón (sin disparador programado); el reporte multiciclo es una vista comparativa simple; el CRUD de usuarios se edita en la hoja `SYS - Usuarios`.
- Si el martes los scopes de Classroom fallan con la cuenta institucional, se decide ese día con datos y no al final.

## Fase 0 — Cerrar lo pendiente

- `spec-plantillas-tareas.md`: obtener el veredicto de `minos` (revisión final 1/2), corregir bloqueantes, commit y fusión en `main`.
- No se empieza la fase 1 con cambios en *staged*.

## Fase 1 — Base de calidad (sin funcionalidad nueva)

Objetivo: dejar el código ordenado y con controles automáticos antes de construir. Una spec propia (`docs/spec-calidad.md`) revisada con pez dorado.

1. **Auditoría** (solo lectura): inventario de código demo, duplicación, funciones largas, globales, `innerHTML`, acoplamiento cliente/servidor. Sale una lista priorizada que alimenta los cortes.
2. **Herramientas**
   - ESLint (configuración plana, globales de Apps Script, `eslint-plugin-html` para las vistas) en `npm test` y CI.
   - `clasp` + `appsscript.json` versionado (`executeAs: USER_ACCESSING`, scopes explícitos, servicio avanzado Classroom). Se acaba la copia manual al editor. `clasp login` lo ejecuta Piero.
   - Convenciones escritas en `CONTRIBUTING.md`: estructura, nombres, capa de cada responsabilidad.
3. **Arquitectura cliente**: multipágina
   - `Layout` común (cabecera, navegación, estilos, utilidades: `llamarServidor`, avisos, formato).
   - Por vista: `vistas/<Vista>.html` (página) + `scripts/<Vista>.js.html` (su Alpine). Se trocean `Scripts.html` (2218 líneas) y `Estilos.html`.
   - Navegación con enlaces `target="_top"` a la URL del despliegue con `instancia`, `ciclo` y `vista`.
4. **Arquitectura servidor** en capas: endpoints públicos delgados (validan instancia y permiso) → servicios (reglas del CU) → repositorio de hojas (lee y escribe **por nombre de columna** según el esquema). Errores `INSTANCIA:`/`PERMISO:`/`ESTRUCTURA:` centralizados.
5. **Retirar demo y datos de prueba**: `BaseDatos.gs`, `Demostracion.html`, semillas `DEMO-`, opción «Incluir datos de ejemplo», `ESCENARIOS_DEMOSTRACION.md`; `servicios-rest/` se mueve fuera del repo o se archiva. Los datos de prueba solo existen como fixtures en `tests/`. (`CondicionesPrueba` y la simulación de Classroom se retiran en la fase 3, cuando exista el flujo real.)

Criterio de salida: mismas funciones visibles, tests verdes, lint sin errores, `clasp push` funcionando, cada vista en su página.

## Fase 2 — Instancia por ciclo y esquema JSON

Spec `docs/spec-instancia-ciclo.md`.

- Estructura de la raíz: `esquema.json`, `CFG - Parámetros`, `CFG - Catálogos`, `SYS - Usuarios`, `SYS - Ciclos` (índice de subcarpetas). Por ciclo: BD, `Plantillas/`, `Consolidados/`.
- `esquema.json`: versión, tablas de captura y destino, columnas (`nombre`, `tipo`, `obligatoria`, `catalogo`, `oculta`). Validación con errores legibles en Config.
- Crear y reparar construyen las hojas desde el JSON. Política no destructiva: añadir una columna la añade al reparar; quitarla o renombrarla no borra datos (queda marcada como huérfana y se avisa).
- Lectores de reportes y recolección por nombre de columna.
- Config: crear la raíz, abrir el primer ciclo y editar o validar el esquema.

## Fase 3 — Flujos reales (cortes verticales)

Spec `docs/spec-flujos-reales.md`, ejecutada con `/minerva`.

1. **Login real**: `Session.getActiveUser()` + `SYS - Usuarios` (director, docente, lector). Sin alta da «acceso denegado». Se retira el login demo.
2. **Ciclo**: abrir ciclo (crea subcarpeta y BD desde el esquema), cerrar ciclo (solo lectura), ciclo vigente.
3. **Clases**: vincular cursos de Classroom del docente al ciclo; estudiantes leídos de Classroom.
4. **CU-002 real**: crear `courseWork` con la plantilla como copia por estudiante; cancelar en Classroom; registrar en `SYS - Tareas`. Se retiran la simulación y `CondicionesPrueba`; los flujos alternativos salen de errores reales.
5. **Recolección**: botón en la app (y disparador opcional) que valida entregas `TURNED_IN` y vuelca a la BD, con informe de errores en la UI.
6. **CU-005**: reportes del ciclo y comparativos entre ciclos recorriendo `SYS - Ciclos`.

## Fase 4 — Cierre

- Revisión EG final (`minos`) + `cerbero` (auth, scopes, permisos de Drive).
- Revisión visual con `impeccable` (crítica y pulido) de las 7 vistas y Config, a 1280 y 390 px; incluir los menores pendientes de la fase 1 (h1 pegado arriba en Reportes/Configuración, aviso cortado y pestaña partida en Reportes a 390 px).
- Recorrido real en Apps Script con la cuenta de prueba: raíz nueva → ciclo → clase → tarea → entrega → recolección → reporte.
- README, guía de instalación con `clasp`, documento de entrega.

## Riesgos a verificar al especificar

- Scopes de Classroom con `USER_ACCESSING`: pantalla de app no verificada y si la cuenta institucional lo permite.
- `getActiveUser()` devuelve vacío fuera del dominio: definir qué ven las cuentas externas.
- Cuotas de Classroom y Drive en la recolección masiva; tiempo máximo de 6 min por ejecución.
- Migración: las instancias actuales (carpeta única) no se migran; se crea una raíz nueva.
