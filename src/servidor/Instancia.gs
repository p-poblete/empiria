// INICIO: Instancias de Empiria (carpeta de Drive del usuario)
var ID_INSTANCIA_REGEX_ = /^[A-Za-z0-9_-]{20,100}$/;

// Extrae el ID de una URL de carpeta (…/folders/ID, …?id=ID) o de un ID suelto.
// Devuelve '' si el texto no contiene un candidato.
function extraerIdInstancia_(texto) {
  var t = String(texto == null ? '' : texto).trim();
  if (!t) return '';
  var coincidencia = t.match(/\/folders\/([^/?#\s]+)/) || t.match(/[?&]id=([^&#\s]+)/);
  return coincidencia ? coincidencia[1] : t;
}

var NOMBRE_BD_INSTANCIA_ = 'Empiria_Base_de_Datos';
var NOMBRE_REGISTRO_INSTANCIA_ = 'Empiria_Registro';
var NOMBRE_PLANTILLAS_INSTANCIA_ = 'Plantillas';
var NOMBRE_CONSOLIDADOS_INSTANCIA_ = 'Consolidados';
var VERSION_ESTRUCTURA_INSTANCIA_ = '1';

function listaIterador_(iterador) {
  var lista = [];
  while (iterador.hasNext()) lista.push(iterador.next());
  return lista;
}

function archivosHojaPorNombre_(carpeta, nombre) {
  return listaIterador_(carpeta.getFilesByName(nombre)).filter(function(a) { return a.getMimeType() === MimeType.GOOGLE_SHEETS; });
}

function estaEnCarpeta_(elemento, idCarpeta) {
  return listaIterador_(elemento.getParents()).some(function(p) { return p.getId() === idCarpeta; });
}

function archivoHojaEnCarpeta_(id, idCarpeta) {
  try {
    var archivo = DriveApp.getFileById(id);
    return !archivo.isTrashed() && archivo.getMimeType() === MimeType.GOOGLE_SHEETS && estaEnCarpeta_(archivo, idCarpeta) ? archivo : null;
  } catch (e) { return null; }
}

function subcarpetaEnCarpeta_(id, idCarpeta) {
  try {
    var sub = DriveApp.getFolderById(id);
    return !sub.isTrashed() && estaEnCarpeta_(sub, idCarpeta) ? sub : null;
  } catch (e) { return null; }
}

// Edita quien es propietario, editor u organizador de la carpeta.
function esEditableInstancia_(carpeta) {
  try {
    var acceso = carpeta.getAccess(Session.getEffectiveUser());
    return [DriveApp.Permission.OWNER, DriveApp.Permission.EDIT, DriveApp.Permission.ORGANIZER, DriveApp.Permission.FILE_ORGANIZER].indexOf(acceso) !== -1;
  } catch (e) { return false; }
}

// Resuelve un componente: primero el ID de SYS - Instancia (si es válido) y, si no, un
// único elemento con ese nombre dentro de la carpeta. n > 1 indica ambigüedad.
function resolverComponenteInstancia_(valorSys, validar, buscar) {
  var elemento = valorSys ? validar(String(valorSys)) : null;
  if (elemento) return { obj: elemento, enSys: true, n: 1 };
  var lista = buscar();
  return { obj: lista.length === 1 ? lista[0] : null, enSys: false, n: lista.length };
}

function resolverComponentesInstancia_(carpeta, sys) {
  var id = carpeta.getId();
  function carpetaPorNombre(nombre) { return function() { return listaIterador_(carpeta.getFoldersByName(nombre)); }; }
  function subcarpeta(valor) { return subcarpetaEnCarpeta_(valor, id); }
  return {
    registro: resolverComponenteInstancia_(sys.ID_REGISTRO, function(v) { return archivoHojaEnCarpeta_(v, id); }, function() { return archivosHojaPorNombre_(carpeta, NOMBRE_REGISTRO_INSTANCIA_); }),
    plantillas: resolverComponenteInstancia_(sys.ID_CARPETA_PLANTILLAS, subcarpeta, carpetaPorNombre(NOMBRE_PLANTILLAS_INSTANCIA_)),
    consolidados: resolverComponenteInstancia_(sys.ID_CARPETA_CONSOLIDADOS, subcarpeta, carpetaPorNombre(NOMBRE_CONSOLIDADOS_INSTANCIA_))
  };
}

var ETIQUETAS_COMPONENTE_INSTANCIA_ = { registro: NOMBRE_REGISTRO_INSTANCIA_, plantillas: NOMBRE_PLANTILLAS_INSTANCIA_, consolidados: NOMBRE_CONSOLIDADOS_INSTANCIA_ };
var CLAVES_COMPONENTE_INSTANCIA_ = { registro: 'ID_REGISTRO', plantillas: 'ID_CARPETA_PLANTILLAS', consolidados: 'ID_CARPETA_CONSOLIDADOS' };

// Lee los pares Clave/Valor de SYS - Instancia (hoja con encabezados correctos).
function leerSysInstancia_(hoja) {
  var sys = {};
  var n = hoja.getLastRow();
  if (n < 2) return sys;
  hoja.getRange(2, 1, n - 1, 2).getValues().forEach(function(f) { if (f[0] !== '') sys[String(f[0])] = String(f[1]); });
  return sys;
}

// Valida una instancia sin escribir nada. Estados: ok | formato | sin_acceso |
// incompleta | ambigua | ajena (ver §6 «Localización y validación»).
function validarInstancia_(id) {
  var resultado = { estado: 'formato', nombre: '', editable: false, faltantes: [], invalidos: [], ids: null };
  if (!ID_INSTANCIA_REGEX_.test(String(id || ''))) return resultado;
  var carpeta;
  try {
    carpeta = DriveApp.getFolderById(id);
    resultado.nombre = carpeta.getName();
  } catch (e) {
    resultado.estado = 'sin_acceso';
    return resultado;
  }
  resultado.editable = esEditableInstancia_(carpeta);
  var libros = archivosHojaPorNombre_(carpeta, NOMBRE_BD_INSTANCIA_);
  if (libros.length > 1) {
    resultado.estado = 'ambigua';
    resultado.invalidos.push('Hay ' + libros.length + ' archivos llamados ' + NOMBRE_BD_INSTANCIA_ + ' en la carpeta; deja solo uno');
    return resultado;
  }
  var faltantes = resultado.faltantes, invalidos = resultado.invalidos;
  var definiciones = pestanasRequeridasInstancia_();
  var sys = {}, bd = null, sysLegible = false;
  if (!libros.length) faltantes.push('Archivo ' + NOMBRE_BD_INSTANCIA_);
  else {
    try { bd = SpreadsheetApp.openById(libros[0].getId()); } catch (e) { invalidos.push('No se pudo abrir ' + NOMBRE_BD_INSTANCIA_); }
  }
  if (bd) {
    var hojas = revisarPestanasInstancia_(bd, definiciones.bd, NOMBRE_BD_INSTANCIA_, faltantes, invalidos);
    if (hojas['SYS - Instancia'] && encabezadosCoinciden_(hojas['SYS - Instancia'], COLUMNAS_SYS_INSTANCIA_)) {
      sys = leerSysInstancia_(hojas['SYS - Instancia']);
      sysLegible = true;
      if (sys.ID_CARPETA && sys.ID_CARPETA !== id) {
        resultado.estado = 'ajena';
        resultado.faltantes = [];
        resultado.invalidos = ['SYS - Instancia.ID_CARPETA apunta a otra carpeta; esta base de datos pertenece a otra instancia'];
        return resultado;
      }
      if (!sys.ID_CARPETA) faltantes.push('SYS - Instancia: ID_CARPETA');
    }
  }
  var componentes = resolverComponentesInstancia_(carpeta, sys);
  var ambiguos = Object.keys(componentes).filter(function(k) { return componentes[k].n > 1; });
  if (ambiguos.length) {
    resultado.estado = 'ambigua';
    resultado.faltantes = [];
    resultado.invalidos = ambiguos.map(function(k) { return 'Hay ' + componentes[k].n + ' elementos llamados ' + ETIQUETAS_COMPONENTE_INSTANCIA_[k] + ' en la carpeta; deja solo uno'; });
    return resultado;
  }
  Object.keys(componentes).forEach(function(k) {
    var c = componentes[k];
    if (!c.obj) faltantes.push((k === 'registro' ? 'Archivo ' : 'Carpeta ') + ETIQUETAS_COMPONENTE_INSTANCIA_[k]);
    else if (!c.enSys && sysLegible) faltantes.push('SYS - Instancia: ' + CLAVES_COMPONENTE_INSTANCIA_[k]);
  });
  if (componentes.registro.obj) {
    try { revisarPestanasInstancia_(SpreadsheetApp.openById(componentes.registro.obj.getId()), definiciones.registro, NOMBRE_REGISTRO_INSTANCIA_, faltantes, invalidos); }
    catch (e) { invalidos.push('No se pudo abrir ' + NOMBRE_REGISTRO_INSTANCIA_); }
  }
  resultado.ids = { carpeta: id, bd: libros.length ? libros[0].getId() : '', registro: componentes.registro.obj ? componentes.registro.obj.getId() : '',
    plantillas: componentes.plantillas.obj ? componentes.plantillas.obj.getId() : '', consolidados: componentes.consolidados.obj ? componentes.consolidados.obj.getId() : '' };
  resultado.estado = faltantes.length || invalidos.length ? 'incompleta' : 'ok';
  return resultado;
}

function crearLibroEnCarpeta_(nombre, carpeta) {
  var libro = SpreadsheetApp.create(nombre);
  DriveApp.getFileById(libro.getId()).moveTo(carpeta);
  return libro;
}

// Escribe en SYS - Instancia las claves ausentes y rellena los IDs vacíos o inválidos.
// Nunca cambia ID_CARPETA, VERSION_ESTRUCTURA ni FECHA_CREACION ya presentes.
function sincronizarSysInstancia_(libro, deseados) {
  var hoja = libro.getSheetByName('SYS - Instancia');
  if (!hoja || !encabezadosCoinciden_(hoja, COLUMNAS_SYS_INSTANCIA_)) return;
  var actuales = leerSysInstancia_(hoja);
  var filas = hoja.getLastRow() < 2 ? [] : hoja.getRange(2, 1, hoja.getLastRow() - 1, 2).getValues();
  var nuevas = [];
  CLAVES_SYS_INSTANCIA_.forEach(function(clave) {
    var deseado = String(deseados[clave] || '');
    if (!(clave in actuales)) { nuevas.push([clave, deseado]); return; }
    var esId = clave.indexOf('ID_') === 0 && clave !== 'ID_CARPETA';
    if (deseado && actuales[clave] !== deseado && (esId || !actuales[clave])) {
      var indice = filas.findIndex(function(f) { return String(f[0]) === clave; });
      hoja.getRange(indice + 2, 2).setValue(deseado);
    }
  });
  if (nuevas.length) hoja.getRange(Math.max(hoja.getLastRow(), 1) + 1, 1, nuevas.length, 2).setValues(nuevas);
}

// Crea lo que falte dentro de la carpeta. No toca filas ni pestañas existentes.
function completarEstructuraInstancia_(carpeta) {
  var id = carpeta.getId();
  var definiciones = pestanasRequeridasInstancia_();
  var existentes = archivosHojaPorNombre_(carpeta, NOMBRE_BD_INSTANCIA_);
  var bd = existentes.length ? SpreadsheetApp.openById(existentes[0].getId()) : crearLibroEnCarpeta_(NOMBRE_BD_INSTANCIA_, carpeta);
  var sys = {};
  var hojaSys = bd.getSheetByName('SYS - Instancia');
  if (hojaSys && encabezadosCoinciden_(hojaSys, COLUMNAS_SYS_INSTANCIA_)) sys = leerSysInstancia_(hojaSys);
  var componentes = resolverComponentesInstancia_(carpeta, sys);
  var ids = {};
  ['plantillas', 'consolidados'].forEach(function(k) {
    ids[k] = (componentes[k].obj || carpeta.createFolder(k === 'plantillas' ? NOMBRE_PLANTILLAS_INSTANCIA_ : NOMBRE_CONSOLIDADOS_INSTANCIA_)).getId();
  });
  var registro = componentes.registro.obj ? SpreadsheetApp.openById(componentes.registro.obj.getId()) : crearLibroEnCarpeta_(NOMBRE_REGISTRO_INSTANCIA_, carpeta);
  var creadas = sincronizarPestanasInstancia_(registro, definiciones.registro);
  creadas = creadas.concat(sincronizarPestanasInstancia_(bd, definiciones.bd));
  sincronizarSysInstancia_(bd, { VERSION_ESTRUCTURA: VERSION_ESTRUCTURA_INSTANCIA_, ID_CARPETA: id, ID_REGISTRO: registro.getId(),
    ID_CARPETA_PLANTILLAS: ids.plantillas, ID_CARPETA_CONSOLIDADOS: ids.consolidados, FECHA_CREACION: new Date().toISOString() });
  return creadas;
}

function bloquearInstancia_() {
  var bloqueo = LockService.getUserLock();
  try { bloqueo.waitLock(30000); } catch (e) { throw new Error('INSTANCIA: operación en curso'); }
  return bloqueo;
}

function respuestaInstancia_(id) {
  var r = validarInstancia_(id);
  r.id = id;
  if (r.estado === 'ok') r.url = ScriptApp.getService().getUrl() + '?instancia=' + id;
  return r;
}

// Público (Config). Con `sembrar === true` escribe los datos de ejemplo (IDs DEMO-) en la BD de la instancia.
function crearInstancia(nombre, sembrar) {
  var limpio = String(nombre == null ? '' : nombre).trim();
  if (limpio.length < 1 || limpio.length > 80) throw new Error('INSTANCIA: el nombre debe tener entre 1 y 80 caracteres');
  var bloqueo = bloquearInstancia_();
  try {
    var carpeta = DriveApp.getRootFolder().createFolder('Empiria · ' + limpio);
    try { completarEstructuraInstancia_(carpeta); }
    catch (e) { throw new Error('INSTANCIA: la creación se interrumpió (' + (e && e.message ? e.message : e) + '). Abre Config con la carpeta ' + carpeta.getId() + ' y usa «Generar lo que falta»'); }
    if (sembrar === true) {
      try { sembrarEjemploInstancia_(archivosHojaPorNombre_(carpeta, NOMBRE_BD_INSTANCIA_)[0]); }
      catch (e) { throw new Error('INSTANCIA: la instancia se creó pero no se pudieron sembrar los datos de ejemplo (' + (e && e.message ? e.message : e) + '). Abre Config con la carpeta ' + carpeta.getId()); }
    }
    return respuestaInstancia_(carpeta.getId());
  } finally {
    bloqueo.releaseLock();
  }
}

// Público (Config). Idempotente; rechaza ambigua, ajena y usuarios sin edición.
function repararInstancia(id) {
  id = String(id || '');
  if (!ID_INSTANCIA_REGEX_.test(id)) throw new Error('INSTANCIA: identificador no válido');
  olvidarInstancia_(id);
  var bloqueo = bloquearInstancia_();
  try {
    var v = validarInstancia_(id);
    if (v.estado === 'sin_acceso') throw new Error('INSTANCIA: no encontrada o sin acceso');
    if (v.estado === 'ambigua' || v.estado === 'ajena') throw new Error('INSTANCIA: la instancia está ' + v.estado + '; corrígela a mano en Drive');
    if (!v.editable) throw new Error('PERMISO: solo lectura');
    if (v.estado === 'incompleta' && v.faltantes.length) completarEstructuraInstancia_(DriveApp.getFolderById(id));
    return respuestaInstancia_(id);
  } finally {
    bloqueo.releaseLock();
  }
}

// Público: lo usa Config al pegar una URL o un ID.
function consultarInstancia(texto) {
  return respuestaInstancia_(extraerIdInstancia_(texto));
}

// INICIO: Apertura de la instancia en cada endpoint (§6)
var SEGUNDOS_CACHE_INSTANCIA_ = 300;
var MOTIVOS_INSTANCIA_ = {
  formato: 'identificador ausente o con formato inválido', sin_acceso: 'no encontrada o sin acceso',
  incompleta: 'la estructura está incompleta; ábrela en Configuración', ambigua: 'la instancia está ambigua; corrígela en Drive',
  ajena: 'la base de datos pertenece a otra instancia'
};

function claveCacheInstancia_(id) {
  return 'EMPIRIA_INSTANCIA_' + id;
}

// La caché es solo una optimización: si CacheService falla (p. ej. DEADLINE_EXCEEDED),
// se ignora y se valida contra Drive.
function cacheInstancia_(accion) {
  try { return accion(CacheService.getUserCache()); } catch (e) { return null; }
}

function olvidarInstancia_(id) {
  cacheInstancia_(function(c) { c.remove(claveCacheInstancia_(id)); });
}

// Solo se cachea una validación 'ok'. La usan doGet y abrirInstancia_.
function recordarInstancia_(id, validacion) {
  var datos = { id: id, nombre: validacion.nombre, editable: !!validacion.editable, ids: validacion.ids };
  if (validacion.estado === 'ok') cacheInstancia_(function(c) { c.put(claveCacheInstancia_(id), JSON.stringify(datos), SEGUNDOS_CACHE_INSTANCIA_); });
  return datos;
}

// Valida la instancia (o la toma de la caché de 5 minutos) y devuelve
// { id, nombre, editable, ids }. Con `escritura`, exige acceso de edición.
function abrirInstancia_(id, escritura) {
  id = String(id == null ? '' : id);
  if (!ID_INSTANCIA_REGEX_.test(id)) throw new Error('INSTANCIA: ' + MOTIVOS_INSTANCIA_.formato);
  var guardada = cacheInstancia_(function(c) { return c.get(claveCacheInstancia_(id)); });
  var datos = guardada ? JSON.parse(guardada) : null;
  if (!datos) {
    var validacion = validarInstancia_(id);
    if (validacion.estado !== 'ok') throw new Error('INSTANCIA: ' + (MOTIVOS_INSTANCIA_[validacion.estado] || validacion.estado));
    datos = recordarInstancia_(id, validacion);
  }
  if (escritura && !datos.editable) throw new Error('PERMISO: solo lectura');
  return datos;
}

// Abre un libro o carpeta de la instancia por ID; si falla, la caché deja de valer.
function abrirElementoInstancia_(instancia, abrir, idElemento) {
  try { return abrir(idElemento); }
  catch (e) {
    olvidarInstancia_(instancia.id);
    throw new Error('INSTANCIA: no se pudo abrir un archivo de la instancia; vuelve a cargar la página');
  }
}

function libroInstancia_(instancia, clave) {
  return abrirElementoInstancia_(instancia, function(id) { return SpreadsheetApp.openById(id); }, instancia.ids[clave]);
}

function carpetaInstancia_(instancia, clave) {
  return abrirElementoInstancia_(instancia, function(id) { return DriveApp.getFolderById(id); }, instancia.ids[clave]);
}
// FIN: Apertura de la instancia
// FIN: Instancias de Empiria

// INICIO: Datos de ejemplo por instancia (CA20)
// Convierte los investigadores de BaseDatos.gs en filas DB - … / SYS - … con IDs DEMO-,
// invirtiendo TABLAS_REPORTE_ para que leerInvestigadoresInstancia_ los devuelva.
// BASE_DATOS_EMPIRIA solo se usa aquí, al crear la instancia; ningún endpoint lo lee.
var FUENTE_EJEMPLO_ = 'Ejemplo';
function filasEjemploInstancia_() {
  var filas = {};
  function agregar(tabla, fila) { (filas[tabla] = filas[tabla] || []).push(fila); }
  var origenes = 0;
  function origen(persona, tabla, idDestino, ciclo, fecha) {
    agregar('SYS - Orígenes', { 'ID origen': 'DEMO-O' + (++origenes), 'Tabla destino': tabla, 'ID registro destino': idDestino, 'ID investigador Empiria': persona,
      'Ciclo de contribución': String(ciclo || '').replace(/^Ciclo /, ''), 'Fecha académica': fecha || '' });
  }
  BASE_DATOS_EMPIRIA.investigadores.forEach(function(inv) {
    var persona = 'DEMO-P' + inv.id, ficha = 'DEMO-F' + inv.id;
    agregar('SYS - Personas', { 'ID investigador Empiria': persona, 'Nombre de presentación': inv.nombre, 'Correo institucional': inv.correo, 'Estado identidad': 'Verificada' });
    var fila = { ID: ficha, Fuente: FUENTE_EJEMPLO_, Nombres: inv.nombre, Correo: inv.correo, 'Tipo de dedicación': inv.dedicacion, 'Categoría': inv.categoria,
      'Carrera profesional': inv.carrera, 'Código RENACYT': inv.renacytCodigo, 'Grupo y nivel RENACYT': inv.renacytGrupo, 'Nivel clasificación RENACYT': inv.renacytNivel,
      CTIVITAE: inv.ctivitaeUrl, 'Línea de investigación 1': inv.linea1, 'Línea de investigación 2': inv.linea2, 'Línea de investigación 3': inv.linea3 };
    DIAS_REPORTE_.forEach(function(d) { fila[d[0]] = (inv.dias || []).indexOf(d[1]) >= 0 ? 'Sí' : 'No'; });
    agregar('DB - Reg. Investigador', fila);
    origen(persona, 'DB - Reg. Investigador', ficha, '', '');
    ['publicaciones', 'proyectos', 'eventos'].forEach(function(coleccion) {
      (inv[coleccion] || []).forEach(function(item) {
        var nombre = Object.keys(TABLAS_REPORTE_).filter(function(n) {
          var d = TABLAS_REPORTE_[n];
          return d.coleccion === coleccion && (!d.fijos.tipo || d.fijos.tipo === item.tipo || (d.fijos.tipo === 'Otro' && ['Journal', 'Conferencia', 'Editor'].indexOf(item.tipo) < 0));
        })[0];
        if (!nombre) return;
        var def = TABLAS_REPORTE_[nombre], id = 'DEMO-' + item.id;
        var f = { ID: id, Fuente: FUENTE_EJEMPLO_ };
        if (item.pais === undefined && item.lugar) { var p = String(item.lugar).split(', '); item = Object.assign({}, item, { ciudad: p[0], pais: p[1] || '' }); }
        Object.keys(def.campos).forEach(function(k) { f[[].concat(def.campos[k])[0]] = item[k]; });
        Object.keys(def.numeros).forEach(function(k) { f[def.numeros[k]] = item[k]; });
        Object.keys(def.fechas).forEach(function(k) { f[def.fechas[k]] = item[k] || (k === (def.fechaPrincipal || 'fecha') ? item.fecha : ''); });
        agregar(nombre, f);
        origen(persona, nombre, id, item.ciclo, item.fecha);
      });
    });
  });
  return filas;
}

// Una sola escritura por pestaña (setValues).
function sembrarEjemploInstancia_(archivoBd) {
  var libro = SpreadsheetApp.openById(archivoBd.getId());
  var filas = filasEjemploInstancia_();
  pestanasRequeridasInstancia_().bd.forEach(function(def) {
    var datos = filas[def.nombre];
    if (!datos) return;
    var hoja = libro.getSheetByName(def.nombre);
    var matriz = datos.map(function(f) { return def.columnas.map(function(c) { return f[c] == null ? '' : f[c]; }); });
    hoja.getRange(hoja.getLastRow() + 1, 1, matriz.length, def.columnas.length).setValues(matriz);
  });
}
// FIN: Datos de ejemplo por instancia
