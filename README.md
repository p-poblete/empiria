# Empiria · Gestión de investigación

Aplicación web en Google Apps Script, en español, para que la dirección de investigación de una universidad reparta registros como tareas de Google Classroom, recoja las entregas en Google Sheets y consulte reportes de la producción de sus investigadores, ciclo por ciclo.

Es un trabajo universitario desarrollado en equipo. Los usuarios previstos son el director o la directora de investigación (gestiona todo) y cuentas lectoras (consultan Inicio y Reportes); los investigadores llenan y entregan sus registros desde Classroom.

## Captura

![Reportes por investigador, con datos ficticios](docs/capturas/alpine-reportes.png)

Vista Reportes con datos ficticios. La captura es de una versión anterior: la cabecera y la barra lateral han cambiado (cuenta real y menú Configuración), y hoy hay además una pestaña de reporte comparativo. No hay demo pública; la aplicación se puede probar en local con servicios simulados (ver [Probar sin Apps Script](#probar-sin-apps-script)).

## Funciones principales

- **Instancias y ciclos:** crea en Drive la estructura de carpetas y hojas, abre y cierra ciclos académicos (un ciclo cerrado es de solo consulta) y genera lo que falte sin borrar datos.
- **Clases:** vincula cursos de Classroom en los que la cuenta es profesora y lista sus estudiantes.
- **Plantillas y tareas:** prepara plantillas de registro y las publica como tareas de Classroom, con una copia por estudiante.
- **Recolección:** valida las entregas y las importa a la base de datos del ciclo.
- **Reportes:** por investigador, por carrera y línea de investigación y comparativo entre ciclos; descargas por investigador y por carrera, y consolidados en Google Sheets.
- **Configuración:** parámetros, catálogos y columnas de las tablas, editables por instancia.
- **Roles:** `director` (lee y escribe) y `lector`; el rol limita la aplicación, no los permisos de Drive.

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

La previsualización del despliegue, las inclusiones y el recorrido de comprobación en Apps Script están en [Funcionamiento y arquitectura](docs/ARQUITECTURA.md#apps-script).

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

- [Funcionamiento y arquitectura](docs/ARQUITECTURA.md)
- [Guía del código](docs/GUIA_ALPINE.md)
- [Especificación de instancias](docs/spec.md), [instancia por ciclo](docs/spec-instancia-ciclo.md) y [flujos reales](docs/spec-flujos-reales.md)
- [Flujo de registro](docs/FLUJO_REGISTRO_CLASSROOM.md) y [guía de prueba real](docs/PRUEBA_REGISTRO_CLASSROOM.md)
- [Cómo colaborar](CONTRIBUTING.md)

## Estado y limitaciones

- Versión 0.1.0, de carácter académico; no hay demo pública.
- Las pruebas usan dobles de Google: no sustituyen la comprobación en Apps Script.
- No hay inicio de sesión propio: se usa la cuenta de Google que abre la aplicación.
- Una cuenta lectora con acceso a las carpetas puede abrir las hojas directamente, incluidos correos y nombres de estudiantes.
- El repositorio no incluye licencia.
