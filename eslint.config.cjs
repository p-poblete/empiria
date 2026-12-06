const js = require('@eslint/js');
const globals = require('globals');
const html = require('eslint-plugin-html');

const apps = ['HtmlService', 'SpreadsheetApp', 'DriveApp', 'Session', 'LockService', 'CacheService', 'ScriptApp', 'Utilities', 'PropertiesService', 'Classroom', 'Logger'];
const comoGlobales = (lista, modo = 'readonly') => Object.fromEntries(lista.map((n) => [n, modo]));

// Definidas por comun/Base e incluidas en todas las páginas (CA1).
const base = ['llamarServidor', 'llamarServidorCiclo', 'escaparHtml', 'avisar', 'datosServidor', 'sesionExpirada', 'urlVista'];
// Definidas por vistas/partes/CondicionesPrueba, que solo incluyen Tareas y Reportes (fase 3 las retira).
const condiciones = ['CONDICIONES_PRUEBA', 'estaConPrueba', 'consumirPrueba', 'condicionComportamientoClassroom', 'condicionRepositorioReportes', 'condicionConsolidadoError', 'probarOperacionProtegida'];
// Funciones de página que tests/navegador.cjs invoca dentro de page.evaluate.
const funcionesPagina = [
  'ESPERAS_REINTENTO_CLASSROOM', 'abrirColeccionInv', 'abrirFiltrosCarrera', 'abrirModalCrearPlantilla', 'crearPlantilla', 'crearTarea',
  'csvDescargaInvestigador', 'datosDescargaCarrera', 'existeTareaMismoNombre', 'fechaFinCicloSimulada', 'htmlDescargaInvestigador',
  'iniciarTransaccion', 'investigadoresCarreraReporte', 'limpiarFiltroCabeceraInv', 'rescatarTransaccionesColgadas', 'toggleFormTarea',
  'transaccionesEmpiria', 'validarPrecondicionesTarea', 'valorReporte'
];

module.exports = [
  { ignores: ['node_modules/**', 'graphify-out/**', 'src/comun/Tailwind.html'] },
  js.configs.recommended,
  {
    files: ['src/**/*.gs'],
    languageOptions: { sourceType: 'script', globals: { ...comoGlobales(apps) } },
    rules: { 'no-undef': 'off', 'no-unused-vars': ['error', { vars: 'local', args: 'after-used', caughtErrors: 'none' }] }
  },
  {
    files: ['src/**/*.html'],
    plugins: { html },
    languageOptions: {
      sourceType: 'script',
      globals: { ...globals.browser, ...comoGlobales(['Alpine', 'google']), ...comoGlobales(base) }
    },
    rules: {
      'no-redeclare': ['error', { builtinGlobals: false }],
      'no-unused-vars': ['error', { vars: 'local', args: 'after-used', caughtErrors: 'none' }]
    }
  },
  {
    files: ['src/scripts/Tareas.html', 'src/scripts/Reportes.html'],
    languageOptions: { globals: comoGlobales(condiciones) }
  },
  {
    files: ['tests/navegador.cjs'],
    languageOptions: { globals: { ...globals.browser, ...comoGlobales(['Alpine']), ...comoGlobales([...base, ...condiciones, ...funcionesPagina], 'writable') } }
  },
  {
    files: ['tests/**/*.cjs', 'scripts/**/*.cjs', 'eslint.config.cjs', 'tailwind.config.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } }
  }
];
