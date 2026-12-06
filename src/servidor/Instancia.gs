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

var NOMBRE_LIBRO_INSTANCIA_ = 'Empiria_Instancia';
var NOMBRE_ESQUEMA_INSTANCIA_ = 'esquema.json';
var NOMBRE_CICLOS_INSTANCIA_ = 'Ciclos';
var NOMBRE_BD_INSTANCIA_ = 'Empiria_Base_de_Datos';
var NOMBRE_REGISTRO_INSTANCIA_ = 'Empiria_Registro';
var NOMBRE_PLANTILLAS_INSTANCIA_ = 'Plantillas';
var NOMBRE_CONSOLIDADOS_INSTANCIA_ = 'Consolidados';
var VERSION_ESTRUCTURA_INSTANCIA_ = '2';
var ID_CICLO_REGEX_ = /^20\d{2}-(I|II)$/;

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

function archivoEnCarpeta_(id, idCarpeta, mime) {
  try {
    var archivo = DriveApp.getFileById(id);
    return !archivo.isTrashed() && (!mime || archivo.getMimeType() === mime) && estaEnCarpeta_(archivo, idCarpeta) ? archivo : null;
  } catch (e) { return null; }
}

function archivoHojaEnCarpeta_(id, idCarpeta) {
  return archivoEnCarpeta_(id, idCarpeta, MimeType.GOOGLE_SHEETS);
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

// Resuelve un componente: primero el ID guardado (si es válido) y, si no, un
// único elemento con ese nombre dentro de la carpeta. n > 1 indica ambigüedad.
function resolverComponenteInstancia_(valorSys, validar, buscar) {
  var elemento = valorSys ? validar(String(valorSys)) : null;
  if (elemento) return { obj: elemento, enSys: true, n: 1 };
  var lista = buscar();
  return { obj: lista.length === 1 ? lista[0] : null, enSys: false, n: lista.length };
}

// Componentes de una carpeta. `especificacion`: { clave: [tipo ('hoja'|'archivo'|'carpeta'), nombre, idGuardado] }.
function resolverComponentesCarpeta_(carpeta, especificacion) {
  var id = carpeta.getId();
  var r = {};
  Object.keys(especificacion).forEach(function(k) {
    var tipo = especificacion[k][0], nombre = especificacion[k][1];
    var validar = tipo === 'carpeta' ? function(v) { return subcarpetaEnCarpeta_(v, id); }
      : function(v) { return archivoEnCarpeta_(v, id, tipo === 'hoja' ? MimeType.GOOGLE_SHEETS : null); };
    var buscar = tipo === 'carpeta' ? function() { return listaIterador_(carpeta.getFoldersByName(nombre)); }
      : tipo === 'hoja' ? function() { return archivosHojaPorNombre_(carpeta, nombre); }
      : function() { return listaIterador_(carpeta.getFilesByName(nombre)).filter(function(a) { return a.getMimeType() !== MimeType.GOOGLE_SHEETS; }); };
    r[k] = resolverComponenteInstancia_(especificacion[k][2], validar, buscar);
    r[k].tipo = tipo;
    r[k].nombre = nombre;
  });
  return r;
}

function componentesRaizInstancia_(carpeta, sys) {
  return resolverComponentesCarpeta_(carpeta, {
    esquema: ['archivo', NOMBRE_ESQUEMA_INSTANCIA_, sys.ID_ESQUEMA],
    ciclos: ['carpeta', NOMBRE_CICLOS_INSTANCIA_, sys.ID_CARPETA_CICLOS]
  });
}

function componentesCicloInstancia_(carpeta, ids) {
  return resolverComponentesCarpeta_(carpeta, {
    bd: ['hoja', NOMBRE_BD_INSTANCIA_, ids.bd],
    registro: ['hoja', NOMBRE_REGISTRO_INSTANCIA_, ids.registro],
    plantillas: ['carpeta', NOMBRE_PLANTILLAS_INSTANCIA_, ids.plantillas],
    consolidados: ['carpeta', NOMBRE_CONSOLIDADOS_INSTANCIA_, ids.consolidados]
  });
}

// Columna de SYS - Ciclos que guarda el ID de cada componente del ciclo.
var COLUMNAS_IDS_CICLO_ = { carpeta: 'ID carpeta', bd: 'ID base de datos', registro: 'ID registro', plantillas: 'ID carpeta plantillas', consolidados: 'ID carpeta consolidados' };

function cicloDesdeFila_(f) {
  var t = function(c) { return leerTextoCeldaInstancia_(f[c]).trim(); };
  var ids = {};
  Object.keys(COLUMNAS_IDS_CICLO_).forEach(function(k) { ids[k] = t(COLUMNAS_IDS_CICLO_[k]); });
  return { id: t('ID ciclo'), nombre: 'Ciclo ' + t('ID ciclo'), estado: t('Estado').toUpperCase(), fechaInicio: t('Fecha inicio'), fechaFin: t('Fecha fin'),
    versionEsquema: t('Versión esquema'), ids: ids, fila: f._fila };
}

// Ciclos de SYS - Ciclos, del más reciente al más antiguo.
function ciclosDeHojaInstancia_(hoja) {
  return leerTablaInstancia_(hoja, COLUMNAS_SYS_CICLOS_).filas.map(cicloDesdeFila_).filter(function(c) { return c.id; })
    .sort(function(a, b) { return a.id < b.id ? 1 : a.id > b.id ? -1 : 0; });
}

// Texto de esquema.json.
function leerTextoArchivoInstancia_(archivo) {
  return archivo.getBlob().getDataAsString();
}

// Valida una instancia sin escribir nada (CA9). Estados, por precedencia: formato > sin_acceso >
// antigua > ajena/ambigua > incompleta (raíz) > esquema_invalido > sin_ciclo > incompleta (ciclo) > ok.
// Solo se valida el ciclo ACTIVO. Devuelve además `errores` (del esquema), `avisos` (huérfanas),
// `ids` de la raíz, `ciclos` (filas de SYS - Ciclos) y `cicloActivo` ({ id, nombre, ids } o null).
function validarInstancia_(id) {
  var r = { estado: 'formato', nombre: '', editable: false, faltantes: [], invalidos: [], errores: [], avisos: [], ids: null, ciclos: [], cicloActivo: null };
  if (!ID_INSTANCIA_REGEX_.test(String(id || ''))) return r;
  var carpeta;
  try {
    carpeta = DriveApp.getFolderById(id);
    r.nombre = carpeta.getName();
  } catch (e) {
    r.estado = 'sin_acceso';
    return r;
  }
  r.editable = esEditableInstancia_(carpeta);
  function terminar(estado, invalidos) {
    r.estado = estado;
    if (invalidos) { r.faltantes = []; r.invalidos = invalidos; r.avisos = []; }
    return r;
  }
  var antigua = 'La carpeta tiene la estructura de la versión 1; crea una raíz nueva';
  if (archivosHojaPorNombre_(carpeta, NOMBRE_BD_INSTANCIA_).length) return terminar('antigua', [antigua]);
  var libros = archivosHojaPorNombre_(carpeta, NOMBRE_LIBRO_INSTANCIA_);
  if (libros.length > 1) return terminar('ambigua', ['Hay ' + libros.length + ' archivos llamados ' + NOMBRE_LIBRO_INSTANCIA_ + ' en la carpeta; deja solo uno']);
  var faltantes = r.faltantes, invalidos = r.invalidos, avisos = r.avisos;
  var sys = {}, libro = null, hojas = {};
  if (!libros.length) faltantes.push('Archivo ' + NOMBRE_LIBRO_INSTANCIA_);
  else {
    try { libro = SpreadsheetApp.openById(libros[0].getId()); } catch (e) { invalidos.push('No se pudo abrir ' + NOMBRE_LIBRO_INSTANCIA_); }
  }
  if (libro) {
    hojas = revisarPestanasInstancia_(libro, pestanasRaizInstancia_(), NOMBRE_LIBRO_INSTANCIA_, faltantes, invalidos, avisos);
    if (hojas['SYS - Instancia'] && encabezadosCoinciden_(hojas['SYS - Instancia'], COLUMNAS_SYS_INSTANCIA_)) {
      sys = leerClaveValorInstancia_(hojas['SYS - Instancia']);
      if (sys.VERSION_ESTRUCTURA && sys.VERSION_ESTRUCTURA !== VERSION_ESTRUCTURA_INSTANCIA_) return terminar('antigua', [antigua]);
      if (sys.ID_CARPETA && sys.ID_CARPETA !== id) return terminar('ajena', ['SYS - Instancia.ID_CARPETA apunta a otra carpeta; este libro pertenece a otra instancia']);
      CLAVES_SYS_INSTANCIA_.forEach(function(k) { if (!sys[k] && k !== 'ID_ESQUEMA' && k !== 'ID_CARPETA_CICLOS') faltantes.push('SYS - Instancia: ' + k); });
    }
  }
  var componentes = componentesRaizInstancia_(carpeta, sys);
  var ambiguos = Object.keys(componentes).filter(function(k) { return componentes[k].n > 1; });
  if (ambiguos.length) return terminar('ambigua', ambiguos.map(function(k) { return 'Hay ' + componentes[k].n + ' elementos llamados ' + componentes[k].nombre + ' en la carpeta; deja solo uno'; }));
  Object.keys(componentes).forEach(function(k) {
    var c = componentes[k];
    if (!c.obj) faltantes.push((c.tipo === 'carpeta' ? 'Carpeta ' : 'Archivo ') + c.nombre);
    else if (!c.enSys && hojas['SYS - Instancia']) faltantes.push('SYS - Instancia: ' + (k === 'esquema' ? 'ID_ESQUEMA' : 'ID_CARPETA_CICLOS'));
  });
  if (hojas['SYS - Ciclos'] && encabezadosCoinciden_(hojas['SYS - Ciclos'], COLUMNAS_SYS_CICLOS_)) {
    r.ciclos = ciclosDeHojaInstancia_(hojas['SYS - Ciclos']);
    var ids = r.ciclos.map(function(c) { return c.id; });
    var repetidos = ids.filter(function(x, i) { return ids.indexOf(x) !== i; });
    var activos = r.ciclos.filter(function(c) { return c.estado === 'ACTIVO'; });
    if (repetidos.length) return terminar('ambigua', ['SYS - Ciclos repite el ciclo ' + repetidos[0] + '; deja una sola fila']);
    if (activos.length > 1) return terminar('ambigua', ['SYS - Ciclos tiene ' + activos.length + ' ciclos ACTIVO; deja solo uno']);
  }
  r.ids = { carpeta: id, instancia: libro ? libro.getId() : '', esquema: componentes.esquema.obj ? componentes.esquema.obj.getId() : '', ciclos: componentes.ciclos.obj ? componentes.ciclos.obj.getId() : '' };
  var texto = null;
  if (componentes.esquema.obj) {
    try { texto = leerTextoArchivoInstancia_(componentes.esquema.obj); } catch (e) { invalidos.push('No se pudo leer ' + NOMBRE_ESQUEMA_INSTANCIA_); }
  }
  if (faltantes.length || invalidos.length) return terminar('incompleta');

  var esquema = validarTextoEsquema_(texto, catalogosHojaInstancia_(hojas['CFG - Catálogos']).ids, null);
  if (esquema.errores.length) { r.errores = esquema.errores; return terminar('esquema_invalido'); }
  var activo = r.ciclos.find(function(c) { return c.estado === 'ACTIVO'; });
  if (!activo) return terminar('sin_ciclo');

  var examen = examinarCicloInstancia_(componentes.ciclos.obj, activo, id, expandirEsquema_(esquema.objeto));
  r.cicloActivo = { id: activo.id, nombre: activo.nombre, ids: examen.ids };
  if (examen.ajena) return terminar('ajena', [examen.ajena]);
  if (examen.ambiguos.length) return terminar('ambigua', examen.ambiguos);
  examen.faltantes.forEach(function(x) { faltantes.push(x); });
  examen.invalidos.forEach(function(x) { invalidos.push(x); });
  examen.avisos.forEach(function(x) { avisos.push(x); });
  return terminar(faltantes.length || invalidos.length ? 'incompleta' : 'ok');
}

// Revisa la carpeta Ciclos/<id> del ciclo activo, sus libros y sus pestañas.
function examinarCicloInstancia_(carpetaCiclos, ciclo, idRaiz, esquema) {
  var e = { ids: { carpeta: '', bd: '', registro: '', plantillas: '', consolidados: '' }, faltantes: [], invalidos: [], avisos: [], ambiguos: [], ajena: '' };
  var etiqueta = ' (ciclo ' + ciclo.id + ')';
  var carpeta = resolverComponenteInstancia_(ciclo.ids.carpeta, function(v) { return subcarpetaEnCarpeta_(v, carpetaCiclos.getId()); },
    function() { return listaIterador_(carpetaCiclos.getFoldersByName(ciclo.id)); });
  if (carpeta.n > 1) { e.ambiguos.push('Hay ' + carpeta.n + ' carpetas llamadas ' + NOMBRE_CICLOS_INSTANCIA_ + '/' + ciclo.id + '; deja solo una'); return e; }
  if (!carpeta.obj) { e.faltantes.push('Carpeta ' + NOMBRE_CICLOS_INSTANCIA_ + '/' + ciclo.id); return e; }
  if (!carpeta.enSys) e.faltantes.push('SYS - Ciclos: ID carpeta' + etiqueta);
  e.ids.carpeta = carpeta.obj.getId();
  var componentes = componentesCicloInstancia_(carpeta.obj, ciclo.ids);
  Object.keys(componentes).forEach(function(k) {
    var c = componentes[k];
    if (c.n > 1) e.ambiguos.push('Hay ' + c.n + ' elementos llamados ' + c.nombre + ' en ' + NOMBRE_CICLOS_INSTANCIA_ + '/' + ciclo.id + '; deja solo uno');
    else if (!c.obj) e.faltantes.push((c.tipo === 'carpeta' ? 'Carpeta ' : 'Archivo ') + c.nombre + etiqueta);
    else {
      e.ids[k] = c.obj.getId();
      if (!c.enSys) e.faltantes.push('SYS - Ciclos: ' + COLUMNAS_IDS_CICLO_[k] + etiqueta);
    }
  });
  if (e.ambiguos.length) return e;
  var defs = pestanasCicloInstancia_(esquema);
  if (e.ids.bd) {
    try {
      var bd = SpreadsheetApp.openById(e.ids.bd);
      var hojas = revisarPestanasInstancia_(bd, defs.bd, NOMBRE_BD_INSTANCIA_ + etiqueta, e.faltantes, e.invalidos, e.avisos);
      var nombres = defs.bd.map(function(d) { return d.nombre; });
      bd.getSheets().forEach(function(h) {
        if (/^(DB|ACT) - /.test(h.getName()) && nombres.indexOf(h.getName()) === -1) e.avisos.push('Pestaña ' + h.getName() + etiqueta + ': ya no está en el esquema (huérfana)');
      });
      if (hojas['SYS - Ciclo'] && encabezadosCoinciden_(hojas['SYS - Ciclo'], COLUMNAS_SYS_INSTANCIA_)) {
        var sys = leerClaveValorInstancia_(hojas['SYS - Ciclo']);
        if (sys.ID_CARPETA_INSTANCIA && sys.ID_CARPETA_INSTANCIA !== idRaiz) e.ajena = 'SYS - Ciclo.ID_CARPETA_INSTANCIA' + etiqueta + ' apunta a otra raíz';
        CLAVES_SYS_CICLO_.forEach(function(k) { if (!sys[k]) e.faltantes.push('SYS - Ciclo: ' + k + etiqueta); });
      }
    } catch (err) { e.invalidos.push('No se pudo abrir ' + NOMBRE_BD_INSTANCIA_ + etiqueta); }
  }
  if (e.ids.registro) {
    try { revisarPestanasInstancia_(SpreadsheetApp.openById(e.ids.registro), defs.registro, NOMBRE_REGISTRO_INSTANCIA_ + etiqueta, e.faltantes, e.invalidos, []); }
    catch (err) { e.invalidos.push('No se pudo abrir ' + NOMBRE_REGISTRO_INSTANCIA_ + etiqueta); }
  }
  return e;
}

function crearLibroEnCarpeta_(nombre, carpeta) {
  var libro = SpreadsheetApp.create(nombre);
  DriveApp.getFileById(libro.getId()).moveTo(carpeta);
  return libro;
}

function sumarCambiosInstancia_(a, b) {
  return { creadas: a.creadas.concat(b.creadas), columnasAnadidas: a.columnasAnadidas.concat(b.columnasAnadidas) };
}

// Crea lo que falte en la raíz (CA7, CA11): Empiria_Instancia, esquema.json (desde el
// predeterminado) y Ciclos/. No toca filas existentes. Devuelve { libro, carpetaCiclos, archivoEsquema, cambios }.
function completarRaizInstancia_(carpeta) {
  var id = carpeta.getId();
  var libros = archivosHojaPorNombre_(carpeta, NOMBRE_LIBRO_INSTANCIA_);
  var cambios = { creadas: [], columnasAnadidas: [] };
  var libro = libros.length ? SpreadsheetApp.openById(libros[0].getId()) : crearLibroEnCarpeta_(NOMBRE_LIBRO_INSTANCIA_, carpeta);
  if (!libros.length) cambios.creadas.push(NOMBRE_LIBRO_INSTANCIA_);
  cambios = sumarCambiosInstancia_(cambios, sincronizarPestanasInstancia_(libro, pestanasRaizInstancia_()));
  // CA7: quien crea la raíz figura como director (solo en un libro nuevo).
  var correo;
  try { correo = String(Session.getActiveUser().getEmail() || ''); } catch (e) { correo = ''; }
  if (!libros.length && correo) escribirFilaTablaInstancia_(leerTablaInstancia_(libro.getSheetByName('SYS - Usuarios'), COLUMNAS_SYS_USUARIOS_), { Correo: correo, Rol: 'director', Nombre: '', Activo: 'Sí' });
  var hojaSys = libro.getSheetByName('SYS - Instancia');
  var sys = encabezadosCoinciden_(hojaSys, COLUMNAS_SYS_INSTANCIA_) ? leerClaveValorInstancia_(hojaSys) : {};
  var componentes = componentesRaizInstancia_(carpeta, sys);
  var archivoEsquema = componentes.esquema.obj;
  if (!archivoEsquema) {
    archivoEsquema = carpeta.createFile(NOMBRE_ESQUEMA_INSTANCIA_, JSON.stringify(ESQUEMA_PREDETERMINADO_, null, 2), 'application/json');
    cambios.creadas.push(NOMBRE_ESQUEMA_INSTANCIA_);
  }
  var carpetaCiclos = componentes.ciclos.obj;
  if (!carpetaCiclos) {
    carpetaCiclos = carpeta.createFolder(NOMBRE_CICLOS_INSTANCIA_);
    cambios.creadas.push(NOMBRE_CICLOS_INSTANCIA_ + '/');
  }
  sincronizarClaveValorInstancia_(hojaSys, CLAVES_SYS_INSTANCIA_, { VERSION_ESTRUCTURA: VERSION_ESTRUCTURA_INSTANCIA_, ID_CARPETA: id,
    ID_ESQUEMA: archivoEsquema.getId(), ID_CARPETA_CICLOS: carpetaCiclos.getId(), FECHA_CREACION: new Date().toISOString() }, ['VERSION_ESTRUCTURA', 'ID_CARPETA', 'FECHA_CREACION']);
  return { id: id, libro: libro, carpetaCiclos: carpetaCiclos, archivoEsquema: archivoEsquema, cambios: cambios };
}

// Esquema de la raíz validado contra CFG - Catálogos. Lanza si tiene errores.
function esquemaValidadoRaiz_(raiz) {
  var catalogos = catalogosHojaInstancia_(raiz.libro.getSheetByName('CFG - Catálogos'));
  var r = validarTextoEsquema_(leerTextoArchivoInstancia_(raiz.archivoEsquema), catalogos.ids, null);
  if (r.errores.length) throw new Error('INSTANCIA: ' + MOTIVOS_INSTANCIA_.esquema_invalido);
  return { objeto: r.objeto, expandido: expandirEsquema_(r.objeto), catalogos: catalogos };
}

// Completa la carpeta Ciclos/<id> del ciclo (CA8, CA11) y rellena sus IDs en SYS - Ciclos.
// La BD solo crece; Empiria_Registro se regenera desde el esquema.
function completarCicloInstancia_(raiz, ciclo, esquema) {
  var carpetaCiclos = raiz.carpetaCiclos;
  var resuelta = resolverComponenteInstancia_(ciclo.ids.carpeta, function(v) { return subcarpetaEnCarpeta_(v, carpetaCiclos.getId()); },
    function() { return listaIterador_(carpetaCiclos.getFoldersByName(ciclo.id)); });
  if (resuelta.n > 1) throw new Error('INSTANCIA: hay ' + resuelta.n + ' carpetas llamadas ' + NOMBRE_CICLOS_INSTANCIA_ + '/' + ciclo.id + '; deja solo una');
  var carpeta = resuelta.obj || carpetaCiclos.createFolder(ciclo.id);
  var cambios = { creadas: resuelta.obj ? [] : [NOMBRE_CICLOS_INSTANCIA_ + '/' + ciclo.id], columnasAnadidas: [] };
  var componentes = componentesCicloInstancia_(carpeta, ciclo.ids);
  var ids = { carpeta: carpeta.getId() };
  Object.keys(componentes).forEach(function(k) {
    var c = componentes[k];
    if (c.n > 1) throw new Error('INSTANCIA: hay ' + c.n + ' elementos llamados ' + c.nombre + ' en ' + NOMBRE_CICLOS_INSTANCIA_ + '/' + ciclo.id + '; deja solo uno');
    var obj = c.obj || (c.tipo === 'carpeta' ? carpeta.createFolder(c.nombre) : crearLibroEnCarpeta_(c.nombre, carpeta));
    if (!c.obj) cambios.creadas.push(c.nombre);
    ids[k] = obj.getId();
  });
  var defs = pestanasCicloInstancia_(esquema.expandido, esquema.catalogos.descripciones);
  var bd = SpreadsheetApp.openById(ids.bd);
  cambios = sumarCambiosInstancia_(cambios, sincronizarPestanasInstancia_(bd, defs.bd));
  cambios.creadas = cambios.creadas.concat(regenerarRegistroInstancia_(SpreadsheetApp.openById(ids.registro), defs.registro, esquema.objeto.version));
  var version = String(esquema.objeto.version);
  sincronizarClaveValorInstancia_(bd.getSheetByName('SYS - Ciclo'), CLAVES_SYS_CICLO_, { ID_CARPETA_INSTANCIA: raiz.id,
    ID_CICLO: ciclo.id, VERSION_ESQUEMA: version }, ['ID_CARPETA_INSTANCIA', 'ID_CICLO']);
  var tabla = leerTablaInstancia_(raiz.libro.getSheetByName('SYS - Ciclos'), COLUMNAS_SYS_CICLOS_);
  var fila = tabla.filas.find(function(f) { return leerTextoCeldaInstancia_(f['ID ciclo']).trim() === ciclo.id; });
  if (fila) {
    Object.keys(COLUMNAS_IDS_CICLO_).forEach(function(k) { escribirCeldaTablaInstancia_(tabla, fila._fila, COLUMNAS_IDS_CICLO_[k], ids[k]); });
    escribirCeldaTablaInstancia_(tabla, fila._fila, 'Versión esquema', version);
  }
  return cambios;
}

function bloquearInstancia_() {
  var bloqueo = LockService.getUserLock();
  try { bloqueo.waitLock(30000); } catch (e) { throw new Error('INSTANCIA: operación en curso', { cause: e }); }
  return bloqueo;
}

function respuestaInstancia_(id) {
  var r = validarInstancia_(id);
  r.id = id;
  r.ciclo = r.cicloActivo ? r.cicloActivo.id : null;
  delete r.ciclos;
  delete r.cicloActivo;
  if (r.estado === 'ok') r.url = ScriptApp.getService().getUrl() + '?instancia=' + id;
  return r;
}

// Rechazos comunes de reparar y abrir ciclo.
function exigirInstanciaEditable_(v) {
  if (v.estado === 'formato' || v.estado === 'sin_acceso') throw new Error('INSTANCIA: ' + MOTIVOS_INSTANCIA_[v.estado]);
  if (['ambigua', 'ajena', 'antigua', 'esquema_invalido'].indexOf(v.estado) !== -1) throw new Error('INSTANCIA: ' + MOTIVOS_INSTANCIA_[v.estado]);
  if (!v.editable) throw new Error('PERMISO: solo lectura');
}

// Público (Config). Crea la raíz sin ningún ciclo (CA7).
function crearInstancia(nombre) {
  var limpio = String(nombre == null ? '' : nombre).trim();
  if (limpio.length < 1 || limpio.length > 80) throw new Error('INSTANCIA: el nombre debe tener entre 1 y 80 caracteres');
  var bloqueo = bloquearInstancia_();
  try {
    var carpeta = DriveApp.getRootFolder().createFolder('Empiria · ' + limpio);
    try { completarRaizInstancia_(carpeta); }
    catch (e) { throw new Error('INSTANCIA: la creación se interrumpió (' + (e && e.message ? e.message : e) + '). Abre Config con la carpeta ' + carpeta.getId() + ' y usa «Generar lo que falta»', { cause: e }); }
    return respuestaInstancia_(carpeta.getId());
  } finally {
    bloqueo.releaseLock();
  }
}

// Repara la raíz y, si lo hay, el ciclo activo. Devuelve { creadas, columnasAnadidas, ciclo }.
function aplicarReparacionInstancia_(id) {
  var raiz = completarRaizInstancia_(DriveApp.getFolderById(id));
  var esquema = esquemaValidadoRaiz_(raiz);
  var activo = ciclosDeHojaInstancia_(raiz.libro.getSheetByName('SYS - Ciclos')).find(function(c) { return c.estado === 'ACTIVO'; });
  var cambios = raiz.cambios;
  if (activo) cambios = sumarCambiosInstancia_(cambios, completarCicloInstancia_(raiz, activo, esquema));
  return { creadas: cambios.creadas, columnasAnadidas: cambios.columnasAnadidas, ciclo: activo ? activo.id : null };
}

// Público (Config, CA11). Idempotente y no destructivo: raíz + ciclo activo.
function repararInstancia(id) {
  id = String(id || '');
  if (!ID_INSTANCIA_REGEX_.test(id)) throw new Error('INSTANCIA: identificador no válido');
  olvidarInstancia_(id);
  var bloqueo = bloquearInstancia_();
  try {
    exigirInstanciaEditable_(validarInstancia_(id));
    var cambios = aplicarReparacionInstancia_(id);
    var r = respuestaInstancia_(id);
    r.creadas = cambios.creadas;
    r.columnasAnadidas = cambios.columnasAnadidas;
    return r;
  } finally {
    olvidarInstancia_(id);
    bloqueo.releaseLock();
  }
}

// INICIO: Editor del esquema (CA18)
// Valida el ID y el acceso; admite cualquier estado salvo los que impiden tocar la raíz.
function abrirParaEsquema_(id, escritura) {
  id = String(id || '');
  if (!ID_INSTANCIA_REGEX_.test(id)) throw new Error('INSTANCIA: identificador no válido');
  var v = validarInstancia_(id);
  if (v.estado === 'sin_acceso') throw new Error('INSTANCIA: ' + MOTIVOS_INSTANCIA_.sin_acceso);
  if (['ambigua', 'ajena', 'antigua'].indexOf(v.estado) !== -1) throw new Error('INSTANCIA: ' + MOTIVOS_INSTANCIA_[v.estado]);
  if (escritura && !v.editable) throw new Error('PERMISO: solo lectura');
  return v;
}

function textoEsquemaGuardado_(v) {
  if (!v.ids || !v.ids.esquema) return JSON.stringify(ESQUEMA_PREDETERMINADO_, null, 2);
  return leerTextoArchivoInstancia_(DriveApp.getFileById(v.ids.esquema));
}

function idsCatalogosEsquema_(v) {
  if (!v.ids || !v.ids.instancia) return [];
  try { return catalogosHojaInstancia_(SpreadsheetApp.openById(v.ids.instancia).getSheetByName('CFG - Catálogos')).ids; } catch (e) { return []; }
}

function objetoEsquemaGuardado_(texto) {
  var a = analizarTextoEsquema_(texto);
  return a.objeto && Array.isArray(a.objeto.tablas) ? a.objeto : null;
}

// Forma comparable de las tablas: sin `version` y con los valores por defecto explícitos.
function tablasNormalizadasEsquema_(objeto) {
  return JSON.stringify((objeto && Array.isArray(objeto.tablas) ? objeto.tablas : []).map(function(t) {
    return { captura: t.captura, destino: t.destino, columnas: (t.columnas || []).map(function(c) {
      return { nombre: c.nombre, tipo: c.tipo || 'texto', obligatoria: c.obligatoria === true, oculta: c.oculta === true, catalogo: c.catalogo || null };
    }) };
  }));
}

// Filas Completado de SYS - Tareas del ciclo activo (0 sin ciclo o si no se puede leer).
function tareasPublicadasInstancia_(v) {
  if (!v.cicloActivo || !v.cicloActivo.ids || !v.cicloActivo.ids.bd) return 0;
  try {
    var hoja = SpreadsheetApp.openById(v.cicloActivo.ids.bd).getSheetByName('SYS - Tareas');
    if (!hoja || !encabezadosCoinciden_(hoja, COLUMNAS_SYS_TAREAS_)) return 0;
    return leerTablaInstancia_(hoja, COLUMNAS_SYS_TAREAS_).filas.filter(function(f) { return leerTextoCeldaInstancia_(f['Estado']) === 'Completado'; }).length;
  } catch (e) { return 0; }
}

// Público (Config). Esquema guardado, sus errores y el contexto para confirmar cambios.
function obtenerEsquema(instancia) {
  var v = abrirParaEsquema_(instancia, false);
  var texto = textoEsquemaGuardado_(v);
  var analisis = validarTextoEsquema_(texto, idsCatalogosEsquema_(v), null);
  var objeto = objetoEsquemaGuardado_(texto);
  return { texto: texto, version: objeto && typeof objeto.version === 'number' ? objeto.version : null, errores: analisis.errores, avisos: analisis.avisos,
    tareasPublicadas: tareasPublicadasInstancia_(v), puedeEditar: !!v.editable };
}

// Público (Config). No escribe nada; los avisos comparan con el esquema guardado.
function validarEsquema(instancia, texto) {
  var v = abrirParaEsquema_(instancia, false);
  var r = validarTextoEsquema_(texto, idsCatalogosEsquema_(v), objetoEsquemaGuardado_(textoEsquemaGuardado_(v)));
  return { errores: r.errores, avisos: r.avisos };
}

// Escribe primero el esquema válido y después repara (raíz + ciclo activo), así sale de esquema_invalido.
// Mayor versión conocida aunque esquema.json sea ilegible o falte: la del texto guardado
// y las de SYS - Ciclos. Evita que la versión retroceda y coincida con tareas publicadas.
function versionMinimaEsquema_(v, guardado) {
  var maxima = 0;
  var m = typeof guardado === 'string' ? guardado.match(/"version"\s*:\s*(\d+)/) : null;
  if (m) maxima = Number(m[1]);
  try {
    var hoja = v.ids && v.ids.instancia ? SpreadsheetApp.openById(v.ids.instancia).getSheetByName('SYS - Ciclos') : null;
    if (hoja) ciclosDeHojaInstancia_(hoja).forEach(function(c) { var n = Number(c.versionEsquema); if (n > maxima) maxima = n; });
  } catch (e) {
    // Sin SYS - Ciclos legible, basta la versión del texto.
  }
  return maxima;
}

function guardarTextoEsquema_(id, texto) {
  id = String(id || '');
  if (!ID_INSTANCIA_REGEX_.test(id)) throw new Error('INSTANCIA: identificador no válido');
  olvidarInstancia_(id);
  var bloqueo = bloquearInstancia_();
  try {
    var v = abrirParaEsquema_(id, true);
    var guardado = v.ids && v.ids.esquema ? textoEsquemaGuardado_(v) : null;
    var anterior = guardado === null ? null : objetoEsquemaGuardado_(guardado);
    var r = validarTextoEsquema_(texto, idsCatalogosEsquema_(v), anterior);
    var versionGuardada = Math.max(anterior && typeof anterior.version === 'number' ? anterior.version : 0, versionMinimaEsquema_(v, guardado));
    if (r.errores.length) return { errores: r.errores, avisos: r.avisos, version: versionGuardada || null, reparacion: null };
    var version = versionGuardada || 4;
    if (!anterior || tablasNormalizadasEsquema_(anterior) !== tablasNormalizadasEsquema_(r.objeto)) {
      version = Math.max(4, versionGuardada + 1);
      var archivo = v.ids && v.ids.esquema ? DriveApp.getFileById(v.ids.esquema) : completarRaizInstancia_(DriveApp.getFolderById(id)).archivoEsquema;
      archivo.setContent(JSON.stringify({ version: version, tablas: r.objeto.tablas }, null, 2));
      olvidarInstancia_(id);
    }
    var reparacion = aplicarReparacionInstancia_(id);
    return { errores: [], avisos: r.avisos, version: version, reparacion: reparacion, instancia: respuestaInstancia_(id) };
  } finally {
    olvidarInstancia_(id);
    bloqueo.releaseLock();
  }
}

// Público (Config, escritura).
function guardarEsquema(instancia, texto) {
  return guardarTextoEsquema_(String(instancia), texto);
}

// Público (Config, escritura). Igual que guardar con el esquema predeterminado.
function restaurarEsquema(instancia) {
  return guardarTextoEsquema_(String(instancia), JSON.stringify(ESQUEMA_PREDETERMINADO_, null, 2));
}
// FIN: Editor del esquema

function fechaIsoValida_(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  var d = new Date(texto + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto;
}

// Público (Config, CA8). Abre el primer ciclo: escribe primero la carpeta y la fila ACTIVO
// en SYS - Ciclos y después crea el resto; si se interrumpe, «Reparar» lo completa.
function abrirCiclo(instancia, datos) {
  instancia = String(instancia == null ? '' : instancia);
  if (!ID_INSTANCIA_REGEX_.test(instancia)) throw new Error('INSTANCIA: ' + MOTIVOS_INSTANCIA_.formato);
  datos = datos || {};
  var idCiclo = String(datos.id == null ? '' : datos.id).trim();
  var inicio = String(datos.fechaInicio == null ? '' : datos.fechaInicio), fin = String(datos.fechaFin == null ? '' : datos.fechaFin);
  if (!ID_CICLO_REGEX_.test(idCiclo)) throw new Error('VALIDACION: el ciclo debe tener la forma AAAA-I o AAAA-II, p. ej. 2026-II');
  if (!fechaIsoValida_(inicio) || !fechaIsoValida_(fin)) throw new Error('VALIDACION: las fechas deben tener la forma AAAA-MM-DD');
  if (fin <= inicio) throw new Error('VALIDACION: la fecha de fin debe ser posterior a la de inicio');
  olvidarInstancia_(instancia);
  var bloqueo = bloquearInstancia_();
  try {
    var v = validarInstancia_(instancia);
    exigirInstanciaEditable_(v);
    if (v.ciclos.some(function(c) { return c.id === idCiclo; })) throw new Error('INSTANCIA: el ciclo ' + idCiclo + ' ya existe');
    if (v.ciclos.some(function(c) { return c.estado === 'ACTIVO'; })) throw new Error('INSTANCIA: ya hay un ciclo activo; ciérralo en la fase de ciclos');
    if (v.estado !== 'sin_ciclo') throw new Error('INSTANCIA: ' + MOTIVOS_INSTANCIA_.incompleta);
    var raiz = completarRaizInstancia_(DriveApp.getFolderById(instancia));
    var esquema = esquemaValidadoRaiz_(raiz);
    var existentes = listaIterador_(raiz.carpetaCiclos.getFoldersByName(idCiclo));
    if (existentes.length > 1) throw new Error('INSTANCIA: hay ' + existentes.length + ' carpetas llamadas ' + NOMBRE_CICLOS_INSTANCIA_ + '/' + idCiclo + '; deja solo una');
    var carpeta = existentes[0] || raiz.carpetaCiclos.createFolder(idCiclo);
    var tabla = leerTablaInstancia_(raiz.libro.getSheetByName('SYS - Ciclos'), COLUMNAS_SYS_CICLOS_);
    var fila = { 'ID ciclo': idCiclo, 'Nombre': 'Ciclo ' + idCiclo, 'Estado': 'ACTIVO', 'Fecha inicio': inicio, 'Fecha fin': fin, 'ID carpeta': carpeta.getId(), 'Fecha apertura': new Date().toISOString() };
    fila._fila = escribirFilaTablaInstancia_(tabla, fila);
    completarCicloInstancia_(raiz, cicloDesdeFila_(fila), esquema);
    return respuestaInstancia_(instancia);
  } finally {
    olvidarInstancia_(instancia);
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
  ajena: 'la instancia está ajena: su base de datos pertenece a otra carpeta', antigua: 'la carpeta es de la versión 1; crea una raíz nueva',
  esquema_invalido: 'el esquema no es válido; corrígelo en Config', sin_ciclo: 'la instancia no tiene un ciclo activo; ábrelo en Configuración'
};

function claveCacheInstancia_(id) {
  return 'EMPIRIA_INSTANCIA_' + id;
}

function claveCacheEsquema_(id) {
  return 'EMPIRIA_ESQUEMA_' + id;
}

// La caché es solo una optimización: si CacheService falla (p. ej. DEADLINE_EXCEEDED),
// se ignora y se valida contra Drive.
function cacheInstancia_(accion) {
  try { return accion(CacheService.getUserCache()); } catch (e) { return null; }
}

function olvidarInstancia_(id) {
  cacheInstancia_(function(c) { c.remove(claveCacheInstancia_(id)); c.remove(claveCacheEsquema_(id)); });
}

// Solo se cachea una validación 'ok'. La usan doGet y abrirInstancia_.
function recordarInstancia_(id, validacion) {
  var datos = { id: id, nombre: validacion.nombre, editable: !!validacion.editable, ids: validacion.ids, cicloActivo: validacion.cicloActivo ? validacion.cicloActivo.id : '' };
  if (validacion.estado === 'ok') cacheInstancia_(function(c) { c.put(claveCacheInstancia_(id), JSON.stringify(datos), SEGUNDOS_CACHE_INSTANCIA_); });
  return datos;
}

// Valida la instancia (o la toma de la caché de 5 minutos) y devuelve
// { id, nombre, editable, ids (de la raíz), cicloActivo }. Con `escritura`, exige acceso de edición.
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
    throw new Error('INSTANCIA: no se pudo abrir un archivo de la instancia; vuelve a cargar la página', { cause: e });
  }
}

function libroInstancia_(instancia, clave) {
  return abrirElementoInstancia_(instancia, function(id) { return SpreadsheetApp.openById(id); }, instancia.ids[clave]);
}

function carpetaInstancia_(instancia, clave) {
  return abrirElementoInstancia_(instancia, function(id) { return DriveApp.getFolderById(id); }, instancia.ids[clave]);
}

// Ciclos de SYS - Ciclos de una instancia abierta, del más reciente al más antiguo.
function leerCiclosInstancia_(abierta) {
  var hoja = libroInstancia_(abierta, 'instancia').getSheetByName('SYS - Ciclos');
  if (!hoja || !encabezadosCoinciden_(hoja, COLUMNAS_SYS_CICLOS_)) throw new Error('ESTRUCTURA: la pestaña SYS - Ciclos falta o sus encabezados no coinciden.');
  return ciclosDeHojaInstancia_(hoja);
}

// CA13: resuelve el ciclo («Ciclo 2026-II» o «2026-II») en SYS - Ciclos y devuelve
// { id, nombre, estado, fechaInicio, fechaFin, ids: { carpeta, bd, registro, plantillas, consolidados } }.
function abrirCicloInstancia_(abierta, ciclo, escritura) {
  var id = String(ciclo == null ? '' : ciclo).trim().replace(/^Ciclo /, '');
  var encontrado = leerCiclosInstancia_(abierta).find(function(c) { return c.id === id; });
  if (!encontrado) throw new Error('INSTANCIA: ciclo desconocido');
  if (escritura && encontrado.estado === 'CERRADO') throw new Error('PERMISO: ciclo cerrado');
  return encontrado;
}

// CA14: abre la instancia y el ciclo recibido, y expone los IDs del ciclo (bd, registro,
// plantillas, consolidados) en `ids`. Con `escritura`, exige edición y un ciclo no CERRADO.
function abrirInstanciaCiclo_(instancia, ciclo, escritura) {
  var abierta = abrirInstancia_(instancia, escritura);
  var abierto = abrirCicloInstancia_(abierta, ciclo, escritura);
  var ids = Object.assign({}, abierta.ids, { bd: abierto.ids.bd, registro: abierto.ids.registro, plantillas: abierto.ids.plantillas, consolidados: abierto.ids.consolidados });
  return Object.assign({}, abierta, { ids: ids, ciclo: abierto });
}

// Solo para el editor de Registro*: usa el ciclo ACTIVO de la instancia.
function abrirInstanciaCicloActivo_(instancia, escritura) {
  var abierta = abrirInstancia_(instancia, escritura);
  return abrirInstanciaCiclo_(instancia, abierta.cicloActivo, escritura);
}

// Objeto de esquema.json de la raíz (ya validado al abrir la instancia), con la misma caché.
function esquemaInstancia_(abierta) {
  var guardado = cacheInstancia_(function(c) { return c.get(claveCacheEsquema_(abierta.id)); });
  if (guardado) return JSON.parse(guardado);
  var texto = abrirElementoInstancia_(abierta, function(id) { return leerTextoArchivoInstancia_(DriveApp.getFileById(id)); }, abierta.ids.esquema);
  var objeto;
  try { objeto = JSON.parse(texto); }
  catch (e) { olvidarInstancia_(abierta.id); throw new Error('INSTANCIA: ' + MOTIVOS_INSTANCIA_.esquema_invalido, { cause: e }); }
  cacheInstancia_(function(c) { c.put(claveCacheEsquema_(abierta.id), JSON.stringify(objeto), SEGUNDOS_CACHE_INSTANCIA_); });
  return objeto;
}
// FIN: Apertura de la instancia
// FIN: Instancias de Empiria

