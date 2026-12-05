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
  // Con `sembrar` la BD lleva los datos de ejemplo (filas DEMO-), como al crearla con la casilla marcada.
  if (opciones.sembrar) s.sembrarEjemploInstancia_({ getId: () => drive.libroPorNombre(ID_INSTANCIA_PRUEBA, 'Empiria_Base_de_Datos').api.getId() });
  return { s, drive, id: ID_INSTANCIA_PRUEBA };
}

// Añade filas (objetos { encabezado: valor }) a una pestaña de la BD de la instancia de prueba.
function agregarFilas(drive, nombrePestana, filas, idCarpeta = ID_INSTANCIA_PRUEBA) {
  const hoja = drive.libroPorNombre(idCarpeta, 'Empiria_Base_de_Datos').api.getSheetByName(nombrePestana);
  const n = hoja.getLastColumn();
  const encabezados = hoja.getRange(1, 1, 1, n).getValues()[0];
  const inicio = hoja.getLastRow() + 1;
  hoja.getRange(inicio, 1, filas.length, n).setValues(filas.map(f => encabezados.map(h => (h in f ? f[h] : ''))));
}

// Lo que doGet inyecta en Index para la instancia de prueba.
function instanciaInyectada(s, id = ID_INSTANCIA_PRUEBA) {
  const v = s.validarInstancia_(id);
  return { id, nombre: v.nombre, editable: v.editable, urlPlantillas: 'https://drive.google.com/drive/folders/' + v.ids.plantillas, urlConfiguracion: URL_APP_PRUEBA };
}

function paginaCompuesta(opciones = {}) {
  const archivos = {};
  ['vistas', 'scripts', 'estilos'].forEach(carpeta => {
    fs.readdirSync(path.join(raiz, 'src', carpeta)).filter(nombre => nombre.endsWith('.html')).forEach(nombre => {
      archivos[nombre.slice(0, -5)] = fs.readFileSync(path.join(raiz, 'src', carpeta, nombre), 'utf8');
    });
  });
  function incluir(nombre) {
    if (!archivos[nombre]) throw new Error('Inclusión inexistente: ' + nombre);
    return archivos[nombre].replace(/<\?!= include\('([^']+)'\); \?>/g, (_, hijo) => incluir(hijo));
  }
  // Config, como la sirve doGet sin instancia o con una no válida.
  if (opciones.motivo) return incluir('Config').replace('<?!= motivo ?>', () => JSON.stringify(opciones.motivo).replace(/</g, '\\u003c'));
  // doGet inyecta los parámetros de la instancia; sin instancia se indica su ausencia.
  const inicial = opciones.configuracionInicial || { disponible: false, origen: 'doGet', error: 'Vista local sin instancia.' };
  const instancia = opciones.instancia || null;
  return incluir('Index').replace('<?!= configuracionInicial ?>', () => JSON.stringify(inicial).replace(/</g, '\\u003c')).replace('<?!= instancia ?>', () => JSON.stringify(instancia).replace(/</g, '\\u003c'));
}

module.exports = { agregarFilas, servidorDemo, servidorConInstancia, instanciaInyectada, paginaCompuesta, AHORA, raiz, ID_INSTANCIA_PRUEBA, URL_APP_PRUEBA };
