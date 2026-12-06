const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { randomUUID } = require('node:crypto');
const { crearDrive } = require('./dobles-drive.cjs');
const raiz = path.resolve(__dirname, '..');
const AHORA = '2026-11-05T15:00:00-05:00';

function servidorDemo(opciones = {}) {
  const almacen = new Map();
  let bloqueado = false;
  const contexto = {
    Date: opciones.relojReal ? Date : class extends Date {
      constructor(...args) { super(...(args.length ? args : [AHORA])); }
      static now() { return new Date(AHORA).getTime(); }
    },
    Utilities: { getUuid: randomUUID },
    CacheService: { getUserCache: () => ({ get: clave => almacen.get(clave) || null, put: (clave, valor) => almacen.set(clave, valor), remove: clave => almacen.delete(clave) }) },
    LockService: { getScriptLock: () => ({
      waitLock() { if (bloqueado) throw new Error('Acceso concurrente sin liberar bloqueo.'); bloqueado = true; },
      releaseLock() { bloqueado = false; }
    }), getUserLock: () => ({
      waitLock() { if (bloqueado) throw new Error('Acceso concurrente sin liberar bloqueo.'); bloqueado = true; },
      releaseLock() { bloqueado = false; }
    }) }
  };
  Object.assign(contexto, opciones.servicios || {});
  vm.createContext(contexto);
  fs.readdirSync(path.join(raiz, 'src/servidor')).filter(nombre => nombre.endsWith('.gs')).sort().forEach(nombre => vm.runInContext(fs.readFileSync(path.join(raiz, 'src/servidor', nombre), 'utf8'), contexto));
  return contexto;
}

// Servidor con Drive y Sheets en memoria y una instancia completa con ID fijo.
const ID_INSTANCIA_PRUEBA = 'InstanciaDePrueba_0000000001';
const URL_APP_PRUEBA = 'https://script.google.com/macros/s/PRUEBA/exec';
function servidorConInstancia(opciones = {}) {
  const drive = crearDrive(opciones.drive);
  drive.carpetaNueva('Empiria · Prueba', ID_INSTANCIA_PRUEBA);
  const s = servidorDemo({ ...opciones, servicios: {
    DriveApp: drive.DriveApp, SpreadsheetApp: drive.SpreadsheetApp, MimeType: drive.MimeType, Session: drive.Session,
    ScriptApp: { getService: () => ({ getUrl: () => URL_APP_PRUEBA }) },
    ...(opciones.servicios || {})
  } });
  s.repararInstancia(ID_INSTANCIA_PRUEBA);
  // Plantillas heredadas de las pruebas (§7 de la spec): IDs y nombres fijos en Plantillas/.
  if (!opciones.sinPlantillas) {
    const carpeta = [...drive.carpetas.values()].find(c => c.padre === ID_INSTANCIA_PRUEBA && c.nombre === 'Plantillas').id;
    drive.agregarPlantilla(carpeta, { id: 'P1', nombre: 'Plantilla_Base_Proyectos_v1', hojas: ['Hoja1', 'Hoja2', 'Hoja3', 'Hoja4', 'Hoja5'], creado: '2026-03-15T12:00:00-05:00' });
    drive.agregarPlantilla(carpeta, { id: 'P2', nombre: 'Plantilla_Informe_Financiero_v2', hojas: ['Hoja1', 'Hoja2', 'Hoja3'], creado: '2026-03-10T12:00:00-05:00' });
  }
  // P2 figura en uso desde Ciclo 2026-I (§7 de la spec).
  if (!opciones.sinPlantillas) agregarFilas(drive, 'SYS - Tareas', [{ 'ID operación': 'semilla-p2-0001', 'ID tarea': 'DEMO-semilla-p2', 'Ciclo': 'Ciclo 2026-I', 'Título': 'Informe financiero', 'ID plantilla': 'P2', 'Hoja inicial': 'Hoja1', 'Hoja final': 'Hoja3', 'Estado': 'Completado', 'Fecha registro': '2026-03-12T12:00:00.000Z', 'Simulación': 'Sí' }]);
  // Con `sembrar` la BD lleva los investigadores de tests/fixtures/base-datos.json (filas DEMO-).
  if (opciones.sembrar) sembrarFixtures(s, drive);
  return { s, drive, id: ID_INSTANCIA_PRUEBA };
}

// Convierte los investigadores del fixture en filas DB - … / SYS - … con IDs DEMO-,
// invirtiendo TABLAS_REPORTE_ para que el lector real los devuelva.
const BASE_DATOS = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'base-datos.json'), 'utf8'));
function filasFixtures(s) {
  const filas = {};
  const agregar = (tabla, fila) => { (filas[tabla] = filas[tabla] || []).push(fila); };
  let origenes = 0;
  const origen = (persona, tabla, idDestino, ciclo, fecha) => agregar('SYS - Orígenes', { 'ID origen': 'DEMO-O' + (++origenes), 'Tabla destino': tabla, 'ID registro destino': idDestino,
    'ID investigador Empiria': persona, 'Ciclo de contribución': String(ciclo || '').replace(/^Ciclo /, ''), 'Fecha académica': fecha || '' });
  BASE_DATOS.investigadores.forEach(inv => {
    const persona = 'DEMO-P' + inv.id, ficha = 'DEMO-F' + inv.id;
    agregar('SYS - Personas', { 'ID investigador Empiria': persona, 'Nombre de presentación': inv.nombre, 'Correo institucional': inv.correo, 'Estado identidad': 'Verificada' });
    const fila = { ID: ficha, Fuente: 'Ejemplo', Nombres: inv.nombre, Correo: inv.correo, 'Tipo de dedicación': inv.dedicacion, 'Categoría': inv.categoria,
      'Carrera profesional': inv.carrera, 'Código RENACYT': inv.renacytCodigo, 'Grupo y nivel RENACYT': inv.renacytGrupo, 'Nivel clasificación RENACYT': inv.renacytNivel,
      CTIVITAE: inv.ctivitaeUrl, 'Línea de investigación 1': inv.linea1, 'Línea de investigación 2': inv.linea2, 'Línea de investigación 3': inv.linea3 };
    s.DIAS_REPORTE_.forEach(d => { fila[d[0]] = (inv.dias || []).indexOf(d[1]) >= 0 ? 'Sí' : 'No'; });
    agregar('DB - Reg. Investigador', fila);
    origen(persona, 'DB - Reg. Investigador', ficha, '', '');
    ['publicaciones', 'proyectos', 'eventos'].forEach(coleccion => {
      (inv[coleccion] || []).forEach(item => {
        const nombre = Object.keys(s.TABLAS_REPORTE_).filter(n => {
          const d = s.TABLAS_REPORTE_[n];
          return d.coleccion === coleccion && (!d.fijos.tipo || d.fijos.tipo === item.tipo || (d.fijos.tipo === 'Otro' && ['Journal', 'Conferencia', 'Editor'].indexOf(item.tipo) < 0));
        })[0];
        if (!nombre) return;
        const def = s.TABLAS_REPORTE_[nombre], id = 'DEMO-' + item.id;
        const f = { ID: id, Fuente: 'Ejemplo' };
        if (item.pais === undefined && item.lugar) { const p = String(item.lugar).split(', '); item = Object.assign({}, item, { ciudad: p[0], pais: p[1] || '' }); }
        Object.keys(def.campos).forEach(k => { f[[].concat(def.campos[k])[0]] = item[k]; });
        Object.keys(def.numeros).forEach(k => { f[def.numeros[k]] = item[k]; });
        Object.keys(def.fechas).forEach(k => { f[def.fechas[k]] = item[k] || (k === (def.fechaPrincipal || 'fecha') ? item.fecha : ''); });
        agregar(nombre, f);
        origen(persona, nombre, id, item.ciclo, item.fecha);
      });
    });
  });
  return filas;
}

function sembrarFixtures(s, drive) {
  const libro = drive.libroPorNombre(ID_INSTANCIA_PRUEBA, 'Empiria_Base_de_Datos').api;
  const filas = filasFixtures(s);
  s.pestanasRequeridasInstancia_().bd.forEach(def => {
    const datos = filas[def.nombre];
    if (!datos) return;
    const hoja = libro.getSheetByName(def.nombre);
    const matriz = datos.map(f => def.columnas.map(c => (f[c] == null ? '' : f[c])));
    hoja.getRange(hoja.getLastRow() + 1, 1, matriz.length, def.columnas.length).setValues(matriz);
  });
}

// Añade filas (objetos { encabezado: valor }) a una pestaña de la BD de la instancia de prueba.
function agregarFilas(drive, nombrePestana, filas, idCarpeta = ID_INSTANCIA_PRUEBA) {
  const hoja = drive.libroPorNombre(idCarpeta, 'Empiria_Base_de_Datos').api.getSheetByName(nombrePestana);
  const n = hoja.getLastColumn();
  const encabezados = hoja.getRange(1, 1, 1, n).getValues()[0];
  const inicio = hoja.getLastRow() + 1;
  hoja.getRange(inicio, 1, filas.length, n).setValues(filas.map(f => encabezados.map(h => (h in f ? f[h] : ''))));
}

// Lee una plantilla HTML por su ruta de Apps Script (relativa a src/, sin extensión).
function leerPlantilla(ruta) {
  const archivo = path.join(raiz, 'src', ruta + '.html');
  if (!fs.existsSync(archivo)) throw new Error('Inclusión inexistente: ' + ruta);
  return fs.readFileSync(archivo, 'utf8');
}

// Evaluador mínimo de plantillas: resuelve include('ruta') de forma recursiva.
function incluir(ruta) {
  return leerPlantilla(ruta).replace(/<\?!= include\('([^']+)'\); \?>/g, (_, hijo) => incluir(hijo));
}

// Página compuesta como la sirve doGet (CA12). Con `motivo`, Config; si no, la vista pedida
// con los datos que construye datosPagina_ (la misma función que usa doGet).
function paginaCompuesta(opciones = {}) {
  const s = opciones.servidor || servidorConInstancia().s;
  if (opciones.motivo) return incluir('vistas/Config').replace('<?!= datos ?>', () => s.jsonParaHtml_({ motivo: opciones.motivo }));
  const datos = datosPagina(s, opciones);
  return incluir('vistas/' + s.VISTAS_[datos.vista].archivo).replace('<?!= datos ?>', () => s.jsonParaHtml_(datos));
}

// Datos de doGet para la instancia de prueba; `urlApp` es el origen local en navegador y vista local.
function datosPagina(s, opciones = {}) {
  const id = opciones.id || ID_INSTANCIA_PRUEBA;
  return JSON.parse(JSON.stringify(s.datosPagina_(id, s.validarInstancia_(id), opciones.vista, opciones.ciclo, opciones.urlApp || URL_APP_PRUEBA)));
}

module.exports = { BASE_DATOS, agregarFilas, servidorDemo, servidorConInstancia, datosPagina, paginaCompuesta, incluir, AHORA, raiz, ID_INSTANCIA_PRUEBA, URL_APP_PRUEBA };
