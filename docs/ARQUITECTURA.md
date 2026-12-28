# Funcionamiento y arquitectura

Detalle técnico de Empiria. Presentación en el [README](../README.md).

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
| `esquema/` | `predeterminado.json`: columnas de negocio por defecto de las tablas. |
| `datos/` | Hoja de cálculo de referencia. |
| `archivos/` | Archivo ZIP existente. |

`AGENTS.md` y `skills-lock.json` permanecen en la raíz como configuración del repositorio y de las herramientas.

## Apps Script

Sube `src/` con `clasp` (ver [Subir con clasp](#subir-con-clasp)). La app es multipágina: `doGet` sirve una vista por petición según los parámetros de URL `instancia`, `vista` y `ciclo`.

Las llamadas `include('…')` usan la ruta de carpeta del archivo (`include('comun/Base')`, `include('vistas/partes/TablaPublicaciones')`), tal como `clasp` las conserva en el proyecto.

Previsualiza mediante **Deploy → Test deployments** con un despliegue de aplicación web. Abrir una vista directamente no evalúa las inclusiones del servidor. No hay compilación de la aplicación; las pruebas locales se describen abajo.

## Instancias

Cada ejecución opera sobre una **instancia**: una carpeta de Drive cuyo ID llega como `?instancia=ID` en la URL de la aplicación. Sin ese parámetro, o con una carpeta inválida o incompleta, `doGet` sirve la vista `Config` («Configuración de Empiria»), que permite crear una instancia nueva, abrir una existente pegando su URL o ID, y generar lo que falte. Una instancia (estructura v2) es una **raíz** con `esquema.json` (columnas de negocio editables de las tablas `R - …` y `DB - …`), el libro `Empiria_Instancia` (`CFG - Parámetros`, `CFG - Catálogos`, `SYS - Instancia`, `SYS - Usuarios`, `SYS - Ciclos`) y la carpeta `Ciclos/`, con una subcarpeta por ciclo (`Empiria_Base_de_Datos`, `Empiria_Registro`, `Plantillas/`, `Consolidados/`). Config crea la raíz, abre el primer ciclo y edita el esquema (`?instancia=ID&vista=config`): «Guardar y aplicar» repara el ciclo activo sin borrar datos. Las instancias v1 se marcan como antiguas: se crea una raíz nueva.

Todos los endpoints de la app reciben el ID de la instancia como primer argumento (`llamarServidor` lo antepone) y la revalidan en el servidor; los de datos de ciclo reciben además el ciclo (`llamarServidorCiclo`). Parámetros y catálogos se leen y guardan en la instancia; Plantillas enlaza su subcarpeta y los consolidados se crean en `Consolidados`. El despliegue previsto es *Ejecutar como: usuario que accede*, con los ámbitos de [Permisos](#permisos-scopes-de-oauth): cada usuario autoriza el acceso a su Drive y Classroom y solo abre las carpetas a las que tiene acceso. **Roles.** El rol sale de `SYS - Usuarios` (`director` o `lector`; se cachea 5 minutos) y una cuenta sin alta ve «acceso denegado». Todas las escrituras exigen director y responden `PERMISO: solo el director`. El lector necesita acceso de lectura en Drive a la raíz y a las carpetas de los ciclos. Con ese acceso también puede abrir directamente las hojas, incluida `SYS - Personas` con correos y nombres de estudiantes: el rol limita la app, no Drive. Comparte solo con quien deba ver esos datos. Diseño en la [especificación de instancias](spec.md) y la de [instancia por ciclo](spec-instancia-ciclo.md).

**Datos.** Las instancias nuevas se crean sin filas de ejemplo; los datos de prueba viven en `tests/fixtures/` y solo los usan los tests y la vista local. **Reportes** usa el lector real (`obtenerDatosReportes(instancia, …)`, ver [mapeo CU-005](MAPEO_SHEETS_CU005.md)): lee las tablas de la instancia, excluye las bajas aprobadas y, con una BD sin filas, muestra el estado vacío. Ya no se lee `BASE_DATOS_EMPIRIA`.

**Recolección.** El director recolecta las entregas enviadas de una tarea (`TURNED_IN`, o `RETURNED` si se entregaron antes; una devuelta se recolecta tal como esté) con «Recolectar entregas» en Tareas (`recolectarTarea`, 4 min 30 s por llamada; «Continuar» procesa los pendientes). Las funciones `Registro*_` reciben la instancia y el ciclo ya abiertos con rol director; ya no hay puntos de entrada del editor ni `EMPIRIA_ADMINISTRADORES`/`EMPIRIA_INSTANCIA_EDITOR`.

**Recorrido real en Apps Script:**

1. Subir con `clasp` y desplegar como aplicación web, *Ejecutar como: usuario que accede*; autorizar los ámbitos de Classroom, Drive y Sheets.
2. Abrir la URL sin parámetros: debe verse Config.
3. Crear una instancia, abrir el primer ciclo y abrir el enlace `?instancia=ID`.
4. En **Clases**, vincular una clase de Classroom donde la cuenta es profesora.
5. En **Tareas**, publicar una tarea con una plantilla; desde una cuenta de estudiante, llenar la copia y pulsar *Entregar*.
6. En **Tareas**, «Recolectar entregas» y comprobar los datos en **Reportes** y en un consolidado.
7. En **Configuración**, añadir una columna al esquema y «Guardar y aplicar»: aparece en `R - …` y `DB - …`.
8. Borrar una pestaña de la BD, recargar y usar «Generar lo que falta».
9. Con una cuenta lectora en `SYS - Usuarios`, comprobar que solo ve Inicio y Reportes.

## Arquitectura del cliente

Alpine 3.17.5 (CDN) gestiona el estado de cada vista con stores propios; `llamarServidor` y `llamarServidorCiclo` (en `comun/Base`) envuelven `google.script.run` en promesas y anteponen la instancia y el ciclo. La [guía del código](GUIA_ALPINE.md) explica el recorrido de cada petición; la [explicación de la entrega anterior](EXPLICACION_ENTREGA_ALPINE.md) conserva la defensa de CU-002 y CU-005.

El servidor está separado por responsabilidad: `Código.gs` (entrada y vistas), `Instancia.gs` e `InstanciaEstructura.gs` (instancia, ciclos y reparación), `Esquema.gs` y `EsquemaPredeterminado.gs` (contrato de tablas), `SistemaServidor.gs`, `ClasesServidor.gs`, `TareasServidor.gs`, `ReportesServidor.gs`, `Consolidados.gs` y los módulos `Registro*.gs` (copias de Classroom, validación e importación).

## Registro y recolección con Sheets

El [flujo de registro](FLUJO_REGISTRO_CLASSROOM.md) define la distribución de copias individuales, captura, recolección y consulta. Los módulos `src/servidor/Registro*.gs` crean las copias individuales, validan las entregas e importan los datos a Sheets con IDs persistentes y bajas lógicas; los usan «Publicar» y «Recolectar entregas» de Tareas.

El [esquema predeterminado](../esquema/predeterminado.json) (formato v4, solo columnas de negocio) es la fuente única de las tablas de captura y destino; `npm run build:esquema` genera `src/servidor/EsquemaPredeterminado.gs` y un test falla si está desactualizado; la [guía de prueba real](PRUEBA_REGISTRO_CLASSROOM.md) explica permisos y límites de Classroom.

## Funciones principales

- **Instancias y ciclos:** crea en Drive la estructura de carpetas y hojas, abre y cierra ciclos académicos (un ciclo cerrado es de solo consulta) y genera lo que falte sin borrar datos.
- **Clases:** vincula cursos de Classroom en los que la cuenta es profesora y lista sus estudiantes.
- **Plantillas y tareas:** prepara plantillas de registro y las publica como tareas de Classroom, con una copia por estudiante.
- **Recolección:** valida las entregas y las importa a la base de datos del ciclo.
- **Reportes:** por investigador, por carrera y línea de investigación y comparativo entre ciclos; descargas por investigador y por carrera, y consolidados en Google Sheets.
- **Configuración:** parámetros, catálogos y columnas de las tablas, editables por instancia.
- **Roles:** `director` (lee y escribe) y `lector`; el rol limita la aplicación, no los permisos de Drive.

## Captura

![Reportes por investigador, con datos ficticios](capturas/alpine-reportes.png)

Vista Reportes con datos ficticios. No hay demo pública; la aplicación se puede probar en local con servicios simulados (ver [Probar sin Apps Script](#probar-sin-apps-script)).

## Tecnologías

Google Apps Script (servicios de Drive, Sheets y Classroom), HTML, Alpine.js 3.17.5, Tailwind CSS 3 precompilado, `clasp`, Node.js (`node --test`), ESLint, Playwright y GitHub Actions.

## Requisitos e instalación

Se necesitan Node.js 22 o superior y, para el despliegue, una cuenta de Google con un proyecto de Apps Script y cursos de Classroom donde sea profesora.

```bash
git clone https://github.com/p-poblete/empiria.git
cd empiria
npm ci
```

### Subir con clasp

`clasp` sube `src/` al proyecto de Apps Script (incluye `src/appsscript.json`). Cada persona hace una vez:

```bash
npx clasp login          # inicia sesión con tu cuenta de Google
cp .clasp.example.json .clasp.json   # y reemplaza PEGAR_ID por el ID del script
npm run subir            # clasp push
```

Si cambia `appsscript.json`, `clasp push` puede saltarse la subida: usa `npx clasp push --force`. Después, en el editor: **Implementar → Nueva implementación → Aplicación web**, *Ejecutar como: usuario que accede* y acceso para el dominio. Cada cuenta autoriza los permisos la primera vez que abre la URL.

`.clasp.json` está ignorado por Git. `clasp` conserva las carpetas en el nombre del archivo (`src/vistas/Tareas.html` pasa a ser `vistas/Tareas`) y los `include()` ya usan esa forma.

La previsualización del despliegue, las inclusiones y el recorrido de comprobación en Apps Script están en [Apps Script](#apps-script).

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

### Probar sin Apps Script

```bash
npm ci
npm run preview
```

Abre **http://127.0.0.1:4173**. La vista local compone los HTML del proyecto y ejecuta sus endpoints en Node con servicios de Google simulados, incluidos los consolidados de solo consulta. No usa cuentas de Google ni crea archivos en Sheets o tareas en Classroom. Los datos se mantienen en memoria y se pierden al detener el proceso; reiniciar el proceso vuelve a los datos de `tests/fixtures/`.

Se usa el reloj real: para publicar, elige una fecha futura dentro del ciclo 2026-II. Alpine se sirve localmente; estilos e iconos externos requieren Internet. Puedes cambiar el puerto con `EMPIRIA_PUERTO` y la espera simulada con `EMPIRIA_LATENCIA_MS` (500 ms por defecto). Detén el servidor con Ctrl+C.

## Tests

```bash
npm test
npx playwright install chromium
npm run test:browser
```

Las pruebas componen los HTML, ejecutan Alpine real y prueban los endpoints bajo dobles de los servicios de Google. No despliegan ni necesitan una cuenta de Google. GitHub Actions ejecuta estas comprobaciones en los pull requests y al subir a `main`.

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `src/` | Aplicación: `servidor/`, `vistas/`, `scripts/` y `comun/`. |
| `esquema/` | Columnas de negocio predeterminadas de las tablas. |
| `tests/` y `scripts/` | Pruebas, dobles de Google, vista local y compiladores. |
| `docs/` | Especificaciones, casos de uso y guías. |
| `recursos/`, `datos/`, `archivos/` | Diseño, hoja de referencia y ZIP de una versión inicial. |

Documentación:

- [Guía del código](GUIA_ALPINE.md)
- [Especificación de instancias](spec.md), [instancia por ciclo](spec-instancia-ciclo.md) y [flujos reales](spec-flujos-reales.md)
- [Flujo de registro](FLUJO_REGISTRO_CLASSROOM.md) y [guía de prueba real](PRUEBA_REGISTRO_CLASSROOM.md)
- [Cómo colaborar](../CONTRIBUTING.md)

## Estado y limitaciones

- Versión 0.1.0, de carácter académico; no hay demo pública.
- Las pruebas usan dobles de Google: no sustituyen la comprobación en Apps Script.
- No hay inicio de sesión propio: se usa la cuenta de Google que abre la aplicación.
- Una cuenta lectora con acceso a las carpetas puede abrir las hojas directamente, incluidos correos y nombres de estudiantes.
- El repositorio no incluye licencia.
