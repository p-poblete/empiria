# Empiria · Gestión de investigación

Una dirección de investigación universitaria reparte registros como tareas de Google Classroom, recoge las entregas en Google Sheets y consulta la producción de sus investigadores, ciclo por ciclo. Es un trabajo universitario desarrollado en equipo.

La dirección lo gestiona todo, las cuentas lectoras consultan Inicio y Reportes, y los investigadores entregan sus registros desde Classroom.

![Empiria en escritorio y en móvil, con los reportes por investigador y datos ficticios](docs/capturas/portada.png)

## Qué hace

- **Ciclos:** crea la estructura en Drive; un ciclo cerrado queda de solo consulta.
- **Plantillas y tareas:** publica registros en Classroom, con una copia por estudiante.
- **Recolección:** valida las entregas y las importa a la base del ciclo.
- **Reportes:** por investigador, carrera, línea y entre ciclos.
- **Roles:** dirección (lee y escribe) y lectura.

## Cómo está hecho

Aplicación web en Google Apps Script, en español, con HTML, Alpine.js y Tailwind CSS; se sube con `clasp` y se prueba con `node --test` y Playwright.

Permisos OAuth que pide: `classroom.courses.readonly`, `classroom.rosters.readonly`, `classroom.profile.emails`, `classroom.coursework.students`, `drive`, `spreadsheets` y `userinfo.email`.

## Pruébalo en local

Con Node.js 22 o superior, sin cuenta de Google (los servicios están simulados):

```bash
git clone https://github.com/p-poblete/empiria.git
cd empiria
npm ci
npm run preview
```

Abre http://127.0.0.1:4173.

## Estado y limitaciones

- Versión 0.1.0, de carácter académico; no hay demo pública.
- Las pruebas usan dobles de Google: no sustituyen la comprobación en Apps Script.
- No hay inicio de sesión propio: se usa la cuenta de Google que abre la aplicación.
- Una cuenta lectora con acceso a las carpetas puede abrir las hojas directamente, incluidos correos y nombres de estudiantes.

## Más detalle

[Instalación, despliegue, permisos y arquitectura](docs/ARQUITECTURA.md) · [Guía del código](docs/GUIA_ALPINE.md) · [Especificación](docs/spec.md) · [Cómo colaborar](CONTRIBUTING.md)

## Autoría y licencia

Trabajo en equipo. El repositorio no incluye licencia.
