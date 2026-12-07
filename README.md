# Empiria · Gestión de investigación

Aplicación web de demostración en Google Apps Script, con interfaz en español.

## Organización

| Carpeta | Contenido |
| --- | --- |
| `src/servidor/` | Código del servidor (`.gs`). |
| `src/comun/` | Partes compartidas por todas las páginas: `Cabeza`, `Barra`, `Cabecera`, `Marca`, `Base` (JS común: avisos, tema, navegación) y `Estilos` con `Tailwind.html`, el CSS de Tailwind precompilado con `npm run build:css`. |
| `src/vistas/` | Una página por vista (`Inicio`, `Ciclo`, `Clases`, `Plantillas`, `Tareas`, `Reportes`, `Configuracion`, más `Config`); `partes/` contiene sus componentes. |
| `src/scripts/` | JavaScript del navegador, un script por vista; `partes/` contiene los módulos compartidos (p. ej. `Sistema`). |
| `docs/` | Instrucciones y auditoría visual. |
| `recursos/imagenes/` | Imágenes y referencias SVG. |
| `recursos/diseno/` | Guía visual y diagrama Excalidraw. |
| `datos/` | Hoja de cálculo de referencia. |
| `archivos/` | Archivo ZIP existente. |

`AGENTS.md` y `skills-lock.json` permanecen en la raíz como configuración del repositorio y de las herramientas.

## Uso en Google Apps Script

Crea en el editor de Apps Script los archivos de `src/`, conservando sus nombres originales y acentos, sin añadir las carpetas al nombre. La app es multipágina: `doGet` sirve una vista por petición según los parámetros de URL `instancia`, `vista` y `ciclo`.

Las llamadas `include('…')` usan la ruta de carpeta del archivo (`include('comun/Base')`, `include('vistas/partes/TablaPublicaciones')`), tal como `clasp` las conserva en el proyecto.

Previsualiza mediante **Deploy → Test deployments** con un despliegue de aplicación web. Abrir una vista directamente no evalúa las inclusiones del servidor. No hay compilación de la aplicación; las pruebas locales se describen abajo.

### Permisos (scopes de OAuth)

`src/appsscript.json` declara los `oauthScopes` de forma explícita, así que Apps Script no los infiere del código y la pantalla de autorización muestra solo estos:

| Scope | Para qué |
|---|---|
| `classroom.courses.readonly` | Listar y leer los cursos donde la cuenta es profesora (vista Clases). |
| `classroom.rosters.readonly` | Comprobar que la cuenta es profesora de la clase y listar sus estudiantes. |
| `classroom.profile.emails` | Leer el correo de cada estudiante al darlo de alta en `SYS - Personas`. |
| `classroom.coursework.students` | Crear y borrar tareas y leer sus entregas (CU-002 y recolección). |
| `drive` | Crear la instancia, copiar `Empiria_Registro` y mover o proteger las copias de cada tarea. |
| `spreadsheets` | Leer y escribir las bases de datos, el registro y las plantillas. |
| `userinfo.email` | Identificar la cuenta que abre la aplicación (`Session.getActiveUser`). |

`ScriptApp.getService().getUrl()` no necesita permiso propio, por eso no se declara `script.scriptapp` (solo haría falta para crear disparadores). Si se añade una API nueva, hay que sumar su scope aquí; tras cambiarlos, cada persona debe volver a autorizar la aplicación.

### Subir con clasp

`clasp` sube `src/` al proyecto de Apps Script (incluye `src/appsscript.json`). Cada persona hace una vez:

```bash
npm ci
npx clasp login          # inicia sesión con tu cuenta de Google
cp .clasp.example.json .clasp.json   # y reemplaza PEGAR_ID por el ID del script
npm run subir            # clasp push
```

`.clasp.json` está ignorado por Git. `clasp` conserva las carpetas en el nombre del archivo (`src/vistas/Tareas.html` pasa a ser `vistas/Tareas`) y los `include()` ya usan esa forma.

## Instancias

Cada ejecución opera sobre una **instancia**: una carpeta de Drive cuyo ID llega como `?instancia=ID` en la URL de la aplicación. Sin ese parámetro, o con una carpeta inválida o incompleta, `doGet` sirve la vista `Config` («Configuración de Empiria»), que permite crear una instancia nueva, abrir una existente pegando su URL o ID, y generar lo que falte. Una instancia (estructura v2) es una **raíz** con `esquema.json` (columnas de negocio editables de las tablas `R - …` y `DB - …`), el libro `Empiria_Instancia` (`CFG - Parámetros`, `CFG - Catálogos`, `SYS - Instancia`, `SYS - Usuarios`, `SYS - Ciclos`) y la carpeta `Ciclos/`, con una subcarpeta por ciclo (`Empiria_Base_de_Datos`, `Empiria_Registro`, `Plantillas/`, `Consolidados/`). Config crea la raíz, abre el primer ciclo y edita el esquema (`?instancia=ID&vista=config`): «Guardar y aplicar» repara el ciclo activo sin borrar datos. Las instancias v1 se marcan como antiguas: se crea una raíz nueva.

Todos los endpoints de la app reciben el ID de la instancia como primer argumento (`llamarServidor` lo antepone) y la revalidan en el servidor; los de datos de ciclo reciben además el ciclo (`llamarServidorCiclo`). Parámetros y catálogos se leen y guardan en la instancia; Plantillas enlaza su subcarpeta y los consolidados se crean en `Consolidados`. El despliegue previsto es *Ejecutar como: usuario que accede*, con los ámbitos de [Permisos](#permisos-scopes-de-oauth): cada usuario autoriza el acceso a su Drive y Classroom y solo abre las carpetas a las que tiene acceso. **Roles.** El rol sale de `SYS - Usuarios` (`director` o `lector`; se cachea 5 minutos) y una cuenta sin alta ve «acceso denegado». Todas las escrituras exigen director y responden `PERMISO: solo el director`. El lector necesita acceso de lectura en Drive a la raíz y a las carpetas de los ciclos. Con ese acceso también puede abrir directamente las hojas, incluida `SYS - Personas` con correos y nombres de estudiantes: el rol limita la app, no Drive. Comparte solo con quien deba ver esos datos. Diseño en la [especificación de instancias](docs/spec.md) y la de [instancia por ciclo](docs/spec-instancia-ciclo.md).

**Datos.** Las instancias nuevas se crean sin filas de ejemplo; los datos de prueba viven en `tests/fixtures/` y solo los usan los tests y la vista local. **Reportes** usa el lector real (`obtenerDatosReportes(instancia, …)`, ver [mapeo CU-005](docs/MAPEO_SHEETS_CU005.md)): lee las tablas de la instancia, excluye las bajas aprobadas y, con una BD sin filas, muestra el estado vacío. Ya no se lee `BASE_DATOS_EMPIRIA`.

**Recolección.** El director recolecta las entregas `TURNED_IN` de una tarea con «Recolectar entregas» en Tareas (`recolectarTarea`, 4 min 30 s por llamada; «Continuar» procesa los pendientes). Las funciones `Registro*_` reciben la instancia y el ciclo ya abiertos con rol director; ya no hay puntos de entrada del editor ni `EMPIRIA_ADMINISTRADORES`/`EMPIRIA_INSTANCIA_EDITOR`.

**Recorrido real en Apps Script (a cargo del usuario):**

1. Copiar `src/` y desplegar como aplicación web, *Ejecutar como: usuario que accede*; autorizar los ámbitos de Classroom, Drive y Sheets.
2. Abrir la URL sin parámetros: debe verse Config.
3. Crear una instancia, abrir el primer ciclo y abrir el enlace `?instancia=ID`.
4. Comprobar Reportes (vacío hasta registrar investigadores), Configuración, Plantillas y un consolidado; añadir una columna en el esquema y «Guardar y aplicar».
5. Borrar una pestaña de la BD, recargar y usar «Generar lo que falta».
6. Con otra cuenta con acceso de lector, comprobar `PERMISO: solo el director` al guardar.
7. Publicar una tarea de prueba, enviarla desde una cuenta de estudiante y usar «Recolectar entregas».

## Actualización con Alpine.js

El [plan de migración](docs/PLAN_MIGRACION_ALPINE.md) recoge las etapas, criterios de evaluación y estado de avance para CU-002 y CU-005. Ambos CUs incorporan navegación, estados de carga y poblamiento reactivo con Alpine 3.17.5. La [guía del código](docs/GUIA_ALPINE.md) explica el recorrido de cada petición y las directivas utilizadas.

Al copiar esta versión al editor de Apps Script, incluye los HTML `Navegacion`, `Reactivos`, `AlpineTareas`, `AlpineReportes` y `TablaPublicaciones`, además de los archivos existentes. `Reactivos` contiene el adaptador compartido de Apps Script; cada módulo registra su estado reactivo en su propio archivo. Las directivas permanecen en las vistas. Alpine se carga desde CDN y requiere conexión a Internet.

## Guía para la entrega

La explicación del funcionamiento está disponible en [Markdown](docs/EXPLICACION_ENTREGA_ALPINE.md) y [PDF](docs/EXPLICACION_ENTREGA_ALPINE.pdf): arquitectura, navegación, puente con Apps Script, carga, recorrido de ambos CUs y preguntas individuales.

El servidor está separado en `Código.gs`, `Instancia.gs`, `InstanciaEstructura.gs`, `SistemaServidor.gs`, `TareasServidor.gs`, `ReportesServidor.gs`, `Consolidados.gs`, `Esquema.gs` (contrato de tablas, obligatorio) y los módulos `Registro*.gs` (solo desde el editor). Para preparar todos los GS y HTML con nombres únicos, ejecuta `node scripts/preparar-entrega-alpine.cjs` y sigue la [lista de instalación](docs/ENTREGA_ALPINE.md). Reemplaza también Código.gs para evitar funciones duplicadas.

Parámetros y catálogos viven en la instancia.

## Pruebas locales

Con Node.js 22 o superior:

```bash
npm ci
npm test
npx playwright install chromium
npm run test:browser
```

Las pruebas componen los HTML, ejecutan Alpine real y prueban los endpoints bajo dobles de los servicios de Google. No despliegan ni necesitan una cuenta de Google. GitHub Actions ejecuta estas comprobaciones al subir cambios y en los pull requests.

La publicación de tareas usa Google Classroom (CU-002); no hay inicio de sesión propio: la cuenta es la de Google que abre la aplicación. El despliegue en Apps Script queda pospuesto. La configuración y los límites de esta demo están en la guía.

## Registro y recolección con Sheets

El [flujo de registro](docs/FLUJO_REGISTRO_CLASSROOM.md) define la distribución de copias individuales, captura, recolección y consulta. Los módulos privados `src/servidor/Registro*.gs` preparan una prueba individual de Classroom y validan/importan datos a Sheets con IDs persistentes y bajas lógicas. Todavía no están conectados a los botones de la demo. La prueba manual en Google confirmó configuración, creación de borrador y diagnóstico de estructura/protecciones; siguen pendientes la edición con cuenta investigadora y la recolección real.

El [esquema predeterminado](esquema/predeterminado.json) (formato v4, solo columnas de negocio) es la fuente única de las tablas de captura y destino; `npm run build:esquema` genera `src/servidor/EsquemaPredeterminado.gs` y un test falla si está desactualizado; la [guía de prueba real](docs/PRUEBA_REGISTRO_CLASSROOM.md) explica configuración, permisos y límites. `npm run preparar:registro` genera las funciones de arranque para el editor a partir de `datos/registro-prueba.local.json`, ignorado por Git; para otra instalación usa `datos/registro-prueba.example.json`. Los módulos `Registro*.gs` ya forman parte del proyecto; la instancia de trabajo se fija con la Script Property `EMPIRIA_INSTANCIA_EDITOR`.

## Probar sin Apps Script

```bash
npm ci
npm run preview
```

Abre **http://127.0.0.1:4173**. La vista local compone los HTML del proyecto y ejecuta sus endpoints en Node con servicios de Google simulados, incluidos los consolidados de solo consulta. No usa cuentas de Google ni crea archivos en Sheets o tareas en Classroom. Los datos se mantienen en memoria y se pierden al detener el proceso; recargar la página inicia otra sesión de demostración.

Se usa el reloj real: para publicar, elige una fecha futura dentro del ciclo 2026-II. Alpine se sirve localmente; estilos e iconos externos requieren Internet. Puedes cambiar el puerto con `EMPIRIA_PUERTO` y la espera simulada con `EMPIRIA_LATENCIA_MS` (500 ms por defecto). Detén el servidor con Ctrl+C.
