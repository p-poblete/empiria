const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { randomUUID } = require('node:crypto');
const { crearDrive } = require('./dobles-drive.cjs');
const { crearClassroom, curso, estudiante } = require('./dobles-classroom.cjs');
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
  // Classroom doblado: una clase vinculada en el ciclo activo (DEMO-CLS-2026-II) y otros cursos de la cuenta.
  const classroom = crearClassroom({
    cursos: [curso('DEMO-CLS-2026-II', 'Investigadores 2026-II', 'Sección A'), curso('CLS-B', 'Seminario B'), curso('CLS-C', 'Taller C', 'Noche'), curso('CLS-AJENA', 'Curso ajeno')],
    profesores: { 'DEMO-CLS-2026-II': true, 'CLS-B': true, 'CLS-C': true },
    estudiantes: { 'DEMO-CLS-2026-II': [estudiante('u1', 'Mariana Quispe', 'mariana@example.com'), estudiante('u2', 'Jorge Ríos', 'jorge@example.com'), estudiante('u3', 'Valeria Soto', 'valeria@example.com')] },
    ...(opciones.classroom || {})
  });
  const s = servidorDemo({ ...opciones, servicios: {
    Classroom: classroom.Classroom,
    DriveApp: drive.DriveApp, SpreadsheetApp: drive.SpreadsheetApp, MimeType: drive.MimeType, Session: drive.Session,
    ScriptApp: { getService: () => ({ getUrl: () => URL_APP_PRUEBA }) },
    ...(opciones.servicios || {})
  } });
  s.repararInstancia(ID_INSTANCIA_PRUEBA);
  // Fixtures de la raíz: un parámetro editable y dos ciclos
  // CERRADO anteriores (con carpeta propia). Después, el ciclo activo 2026-II.
  agregarFilasRaiz(drive, 'CFG - Parámetros', [{ 'Código': 'NOMBRE_INSTITUCION', Valor: 'Universidad de prueba', Tipo: 'TEXTO', Grupo: 'Institución', 'Caso de uso': 'CU-005', 'Descripción': 'Nombre de la institución en los reportes.', Editable: 'Sí' }]);
  // Los ciclos anteriores se abren con sus carpetas y se cierran a mano (cerrar ciclos es de la fase 4).
  [['2025-II', '2025-08-18', '2025-12-31'], ['2026-I', '2026-03-16', '2026-06-30']].forEach(([id, inicio, fin]) => {
    s.abrirCiclo(ID_INSTANCIA_PRUEBA, { id, fechaInicio: inicio, fechaFin: fin });
    const hoja = libroRaiz(drive).api.getSheetByName('SYS - Ciclos');
    const columnas = hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0];
    const fila = hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues().findIndex(f => f[0] === id) + 2;
    hoja.getRange(fila, columnas.indexOf('Estado') + 1).setValue('CERRADO');
    s.olvidarInstancia_(ID_INSTANCIA_PRUEBA);
  });
  s.abrirCiclo(ID_INSTANCIA_PRUEBA, { id: '2026-II', fechaInicio: '2026-08-17', fechaFin: '2026-12-31' });
  agregarFilas(drive, 'SYS - Clases', [{ 'ID clase Classroom': 'DEMO-CLS-2026-II', Nombre: 'Investigadores 2026-II', 'Sección': 'Sección A', Enlace: 'https://classroom.google.com/c/DEMO-CLS-2026-II', Estado: 'Vinculada', 'Fecha vínculo': '2026-08-17T12:00:00.000Z' }]);
  // Plantillas heredadas de las pruebas (§7 de la spec): IDs y nombres fijos en Plantillas/ del ciclo.
  if (!opciones.sinPlantillas) {
    const carpeta = carpetaCiclo(drive).id;
    const plantillasCiclo = drive.hija(carpeta, 'Plantillas').id;
    drive.agregarPlantilla(plantillasCiclo, { id: 'P1', nombre: 'Plantilla_Base_Proyectos_v1', hojas: ['LEER PRIMERO', 'R - Reg. Investigador', 'R - Proyectos internos', 'R - Semilleros', 'R - Grupo Investigación'], creado: '2026-03-15T12:00:00-05:00' });
    drive.agregarPlantilla(plantillasCiclo, { id: 'P2', nombre: 'Plantilla_Informe_Financiero_v2', hojas: ['LEER PRIMERO', 'R - Journal', 'R - Conferencia'], creado: '2026-03-10T12:00:00-05:00' });
  }
  // P2 figura en uso desde Ciclo 2026-I (§7 de la spec).
  if (!opciones.sinPlantillas) agregarFilas(drive, 'SYS - Tareas', [{ 'ID operación': 'semilla-p2-0001', 'ID tarea': 'TAREA-semilla-p2', 'Ciclo': 'Ciclo 2026-I', 'Título': 'Informe financiero', 'ID plantilla': 'P2', 'Hoja inicial': 'R - Journal', 'Hoja final': 'R - Conferencia', 'Estado': 'Completado', 'Fecha registro': '2026-03-12T12:00:00.000Z' }]);
  // Con `sembrar` la BD lleva los investigadores de tests/fixtures/base-datos.json (filas DEMO-).
  if (opciones.sembrar) sembrarFixtures(s, drive);
  return { s, drive, id: ID_INSTANCIA_PRUEBA, classroom: classroom.estado };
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
  const libro = libroCiclo(drive).api;
  const filas = filasFixtures(s);
  s.pestanasCicloInstancia_().bd.forEach(def => {
    const datos = filas[def.nombre];
    if (!datos) return;
    const hoja = libro.getSheetByName(def.nombre);
    const matriz = datos.map(f => def.columnas.map(c => (f[c] == null ? '' : f[c])));
    hoja.getRange(hoja.getLastRow() + 1, 1, matriz.length, def.columnas.length).setValues(matriz);
  });
}

// Carpeta Ciclos/<ciclo> y libros del ciclo y de la raíz de una instancia en el doble de Drive.
function carpetaCiclo(drive, idRaiz = ID_INSTANCIA_PRUEBA, ciclo = '2026-II') {
  return drive.hija(drive.hija(idRaiz, 'Ciclos').id, ciclo);
}
function libroCiclo(drive, idRaiz = ID_INSTANCIA_PRUEBA, nombre = 'Empiria_Base_de_Datos', ciclo = '2026-II') {
  return drive.libroPorNombre(carpetaCiclo(drive, idRaiz, ciclo).id, nombre);
}
function libroRaiz(drive, idRaiz = ID_INSTANCIA_PRUEBA) {
  return drive.libroPorNombre(idRaiz, 'Empiria_Instancia');
}

function escribirFilas(libro, nombrePestana, filas) {
  const hoja = libro.api.getSheetByName(nombrePestana);
  const n = hoja.getLastColumn();
  const encabezados = hoja.getRange(1, 1, 1, n).getValues()[0];
  const inicio = hoja.getLastRow() + 1;
  hoja.getRange(inicio, 1, filas.length, n).setValues(filas.map(f => encabezados.map(h => (h in f ? f[h] : ''))));
}

// Añade filas (objetos { encabezado: valor }) a una pestaña de la BD del ciclo activo de prueba.
function agregarFilas(drive, nombrePestana, filas, idCarpeta = ID_INSTANCIA_PRUEBA) {
  escribirFilas(libroCiclo(drive, idCarpeta), nombrePestana, filas);
}

// Igual, en el libro Empiria_Instancia de la raíz.
function agregarFilasRaiz(drive, nombrePestana, filas, idCarpeta = ID_INSTANCIA_PRUEBA) {
  escribirFilas(libroRaiz(drive, idCarpeta), nombrePestana, filas);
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

module.exports = { BASE_DATOS, agregarFilas, agregarFilasRaiz, carpetaCiclo, libroCiclo, libroRaiz, servidorDemo, servidorConInstancia, datosPagina, paginaCompuesta, incluir, AHORA, raiz, ID_INSTANCIA_PRUEBA, URL_APP_PRUEBA };
