// CU-002: plantillas reales de la subcarpeta Plantillas/ de la instancia.
var MAX_PLANTILLAS_ = 50;

// dd/MM/yyyy en hora de Lima (UTC-5, sin horario de verano).
function fechaLima_(fecha) {
  var p = new Date(fecha.getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10).split('-');
  return p[2] + '/' + p[1] + '/' + p[0];
}

// Forma de CA1. `uso` es { ciclo } si la plantilla tiene una tarea Completado en SYS - Tareas.
function plantillaDeArchivo_(archivo, libro, uso) {
  var hojas = libro.getSheets().map(function(h) { return h.getName(); });
  return { id: archivo.getId(), nombre: archivo.getName(), extension: '.gsheet', fechaSubida: fechaLima_(archivo.getDateCreated()), numHojas: hojas.length, hojas: hojas, urlSheets: archivo.getUrl(), estado: uso ? 'en_uso' : 'disponible', cicloAsociado: uso ? uso.ciclo : null };
}

function archivosPlantillas_(abierta) {
  return listaIterador_(carpetaInstancia_(abierta, 'plantillas').getFilesByType(MimeType.GOOGLE_SHEETS)).filter(function(a) { return !a.isTrashed(); });
}

// SYS - Tareas como filas { fila: n.º de fila en la hoja, columna: texto }, sin las filas vacías.
function leerTareasInstancia_(abierta) {
  var hoja = libroInstancia_(abierta, 'bd').getSheetByName('SYS - Tareas');
  if (!hoja || !encabezadosCoinciden_(hoja, COLUMNAS_SYS_TAREAS_)) throw new Error('ESTRUCTURA: la pestaña SYS - Tareas falta o sus encabezados no coinciden.');
  var ultima = hoja.getLastRow();
  var valores = ultima < 2 ? [] : hoja.getRange(2, 1, ultima - 1, COLUMNAS_SYS_TAREAS_.length).getValues();
  var filas = [];
  valores.forEach(function(v, i) {
    if (!v.some(function(c) { return c !== '' && c != null; })) return;
    var o = { fila: i + 2 };
    COLUMNAS_SYS_TAREAS_.forEach(function(c, j) { o[c] = leerTextoCeldaInstancia_(v[j]); });
    filas.push(o);
  });
  return { hoja: hoja, filas: filas };
}

// CA2: la plantilla queda asociada al ciclo de su fila Completado más antigua por Fecha registro.
function usoPlantillasTareas_(filas) {
  var uso = {};
  filas.forEach(function(f) {
    if (f['Estado'] !== 'Completado' || !f['ID plantilla']) return;
    var previo = uso[f['ID plantilla']];
    if (!previo || f['Fecha registro'] < previo.fecha) uso[f['ID plantilla']] = { ciclo: f['Ciclo'] || null, fecha: f['Fecha registro'] };
  });
  return uso;
}

function obtenerPlantillasTarea(instancia) {
  var abierta = abrirInstancia_(instancia);
  var uso = usoPlantillasTareas_(leerTareasInstancia_(abierta).filas);
  var archivos = archivosPlantillas_(abierta);
  if (archivos.length > MAX_PLANTILLAS_) throw new Error('VALIDACION: hay más de ' + MAX_PLANTILLAS_ + ' plantillas; mueva las que no use fuera de la carpeta Plantillas.');
  archivos.sort(function(a, b) { var x = a.getName().toLowerCase(), y = b.getName().toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; });
  var omitidas = 0;
  var plantillas = [];
  archivos.forEach(function(a) {
    try { plantillas.push(plantillaDeArchivo_(a, SpreadsheetApp.openById(a.getId()), uso[a.getId()])); }
    catch (e) { omitidas++; }
  });
  return { plantillas: plantillas, omitidas: omitidas };
}

function crearPlantillaInstancia(instancia, nombre, descripcion) {
  var abierta = abrirInstancia_(instancia, true);
  nombre = String(nombre == null ? '' : nombre).trim();
  descripcion = String(descripcion == null ? '' : descripcion).trim();
  if (!nombre) throw new Error('VALIDACION: el nombre es obligatorio.');
  if (nombre.length > 100) throw new Error('VALIDACION: el nombre no puede superar 100 caracteres.');
  if (descripcion.length > 1000) throw new Error('VALIDACION: la descripción no puede superar 1000 caracteres.');
  if (archivosPlantillas_(abierta).some(function(a) { return a.getName().toLowerCase() === nombre.toLowerCase(); })) throw new Error('VALIDACION: ya existe una plantilla con ese nombre.');
  var libro = crearLibroEnCarpeta_(nombre, carpetaInstancia_(abierta, 'plantillas'));
  var archivo = DriveApp.getFileById(libro.getId());
  if (descripcion) archivo.setDescription(descripcion);
  return plantillaDeArchivo_(archivo, libro);
}

// Valida solo el archivo elegido, sin listar la carpeta (CA6): debe estar en Plantillas/ y ser hoja de cálculo.
function plantillaPublicable_(abierta, idPlantilla) {
  var error = new Error('VALIDACION: plantilla no disponible en el catálogo del servidor.');
  if (typeof idPlantilla !== 'string' || !idPlantilla) throw error;
  var archivo, libro;
  try {
    archivo = DriveApp.getFileById(idPlantilla);
    if (archivo.isTrashed() || archivo.getMimeType() !== MimeType.GOOGLE_SHEETS || !estaEnCarpeta_(archivo, abierta.ids.plantillas)) throw error;
    libro = SpreadsheetApp.openById(idPlantilla);
  } catch (e) { throw error; }
  return plantillaDeArchivo_(archivo, libro);
}

// El bloqueo solo cubre leer SYS - Tareas, comprobar y escribir (CA6).
function conBloqueoTareas_(accion) {
  var bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(10000);
  try { return accion(); } finally { bloqueo.releaseLock(); }
}

function respuestaTarea_(f) {
  var r = { idOperacion: f['ID operación'], estado: f['Estado'], simulacion: true };
  if (f['Estado'] === 'Completado') { r.idTarea = f['ID tarea']; r.ciclo = f['Ciclo']; r.titulo = f['Título']; }
  return r;
}

function validarOperacionDemo_(id) {
  if (!/^[a-zA-Z0-9-]{10,100}$/.test(id || '')) throw new Error('Identificador de operación inválido.');
}

// Ciclo activo de la instancia: CICLO_VIGENTE y su fecha de fin en el catálogo ciclosAcademicos.
function cicloActivoInstancia_(abierta) {
  var vigente = leerParametrosInstancia_(abierta).parametros.find(function(p) { return p.codigo === 'CICLO_VIGENTE'; });
  var catalogos = leerCatalogosInstancia_(abierta);
  var ciclo = vigente && catalogos.ciclosAcademicos.find(function(c) { return c.id === vigente.valor; });
  if (!ciclo || !/^\d{4}-\d{2}-\d{2}$/.test(ciclo.fechaFin || '')) throw new Error('ESTRUCTURA: CICLO_VIGENTE no coincide con un ciclo del catálogo con fechaFin.');
  var clase = (catalogos.clasesClassroom || []).find(function(c) { return c.ciclo === ciclo.id; });
  return { nombre: 'Ciclo ' + ciclo.id, fechaFin: ciclo.fechaFin, idClase: clase ? clase.id : '' };
}

// Ciclos del catálogo ciclosAcademicos; el de CICLO_VIGENTE es el ACTIVO. La usan obtenerContextoTareas y doGet.
function ciclosInstancia_(catalogos, vigente) {
  return catalogos.ciclosAcademicos.map(function(c) {
    return { nombre: 'Ciclo ' + c.id, estado: vigente === c.id ? 'ACTIVO' : 'CERRADO', fechaFin: c.fechaFin || null };
  });
}

// CA10: ciclos, clases y tareas de la instancia para Tareas.
function obtenerContextoTareas(instancia) {
  var abierta = abrirInstancia_(instancia);
  var catalogos = leerCatalogosInstancia_(abierta);
  var vigente = leerParametrosInstancia_(abierta).parametros.find(function(p) { return p.codigo === 'CICLO_VIGENTE'; });
  var ciclos = ciclosInstancia_(catalogos, vigente && vigente.valor);
  var ids = {};
  catalogos.ciclosAcademicos.forEach(function(c) { ids[c.id] = true; });
  var clases = {};
  (catalogos.clasesClassroom || []).forEach(function(c) {
    var donde = ' en CFG - Catálogos, fila ' + c.fila + '.';
    if (!ids[c.ciclo]) throw new Error('ESTRUCTURA: clasesClassroom con ciclo inexistente' + donde);
    if (!Array.isArray(c.estudiantes) || c.estudiantes.some(function(e) { return typeof e !== 'string'; })) throw new Error('ESTRUCTURA: clasesClassroom con estudiantes que no es una lista de textos' + donde);
    if (clases['Ciclo ' + c.ciclo]) throw new Error('ESTRUCTURA: clasesClassroom repite el ciclo ' + c.ciclo + donde);
    clases['Ciclo ' + c.ciclo] = { id: c.id, nombre: c.descripcion, estudiantes: c.estudiantes };
  });
  var tareas = leerTareasInstancia_(abierta).filas.filter(function(f) { return f['Estado'] === 'Completado'; })
    .map(function(f) { return { ciclo: f['Ciclo'], titulo: f['Título'], estado: f['Estado'], idPlantilla: f['ID plantilla'] }; });
  return { ciclos: ciclos, clases: clases, tareas: tareas };
}

function publicarActividadDemo(instancia, datos, opciones) {
  var abierta = abrirInstancia_(instancia, true);
  datos = datos || {};
  opciones = opciones || {};
  validarOperacionDemo_(datos.idOperacion);
  // Un reenvío de la misma operación devuelve lo registrado sin revalidar
  // (la fecha puede haber vencido o el ciclo vigente haber cambiado).
  var registrada = leerTareasInstancia_(abierta).filas.find(function(f) { return f['ID operación'] === datos.idOperacion; });
  if (registrada) return respuestaTarea_(registrada);
  var activo = cicloActivoInstancia_(abierta);
  if (datos.ciclo !== activo.nombre) throw new Error('VALIDACION: solo se puede publicar en el ciclo activo.');
  if (!String(datos.titulo || '').trim() || !String(datos.descripcion || '').trim()) throw new Error('VALIDACION: título y descripción obligatorios.');
  if (String(datos.titulo).length > 300 || String(datos.descripcion).length > 5000) throw new Error('VALIDACION: título o descripción demasiado largos.');
  datos.titulo = String(datos.titulo).trim();
  datos.descripcion = String(datos.descripcion).trim();
  var entrega = new Date(datos.fecha + 'T' + datos.hora + ':00-05:00');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datos.fecha || '') || !/^\d{2}:\d{2}$/.test(datos.hora || '') || isNaN(entrega.getTime()) || entrega <= new Date() || entrega > new Date(activo.fechaFin + 'T23:59:59-05:00')) throw new Error('VALIDACION: fecha fuera del periodo permitido (hora de Lima).');
  if (new Date(entrega.getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 16) !== datos.fecha + 'T' + datos.hora) throw new Error('VALIDACION: fecha de calendario inválida.');
  var plantilla = plantillaPublicable_(abierta, datos.plantillaId);
  var inicio = plantilla.hojas.indexOf(datos.hojaInicial);
  var fin = plantilla.hojas.indexOf(datos.hojaFinal);
  if (inicio < 0 || fin < inicio) throw new Error('VALIDACION: rango de hojas inválido.');
  return conBloqueoTareas_(function() {
    var tareas = leerTareasInstancia_(abierta);
    // Reenviar la misma operación nunca crea otra tarea, incluso si fue cancelada.
    var anterior = tareas.filas.find(function(f) { return f['ID operación'] === datos.idOperacion; });
    if (anterior) return respuestaTarea_(anterior);
    var uso = usoPlantillasTareas_(tareas.filas)[plantilla.id];
    if (uso && uso.ciclo !== datos.ciclo) throw new Error('VALIDACION: la plantilla ya está en uso en otro ciclo.');
    if (tareas.filas.some(function(f) { return f['Estado'] === 'Completado' && f['Ciclo'] === datos.ciclo && f['Título'] === datos.titulo; })) throw new Error('DUPLICADO: ya existe una tarea con el mismo nombre en esta clase.');
    // Fallos de la API simulada, seleccionados por el panel de condiciones; antes de escribir (CA8).
    var errores = { sinPermisos: 'PERMISOS: no tiene el rol de Profesor (403).', cuota: 'CUOTA: peticiones excedidas (429).', sinConexion: 'CONEXION: servicio no disponible.', adjunto: 'ADJUNTO: no se pudo adjuntar la plantilla; se revirtió la tarea parcial.' };
    if (errores[opciones.comportamiento]) throw new Error(errores[opciones.comportamiento]);
    var resultado = { idOperacion: datos.idOperacion, idTarea: 'DEMO-' + Utilities.getUuid(), estado: 'Completado', ciclo: datos.ciclo, titulo: datos.titulo, simulacion: true };
    escribirFilaTarea_(tareas.hoja, [datos.idOperacion, resultado.idTarea, datos.ciclo, activo.idClase, datos.titulo, datos.descripcion, plantilla.id, datos.hojaInicial, datos.hojaFinal, entrega.toISOString(), 'Completado', new Date().toISOString(), 'Sí']);
    return resultado;
  });
}

function escribirFilaTarea_(hoja, fila) {
  hoja.getRange(hoja.getLastRow() + 1, 1, 1, fila.length).setValues([fila.map(textoCeldaInstancia_)]);
}

function cancelarActividadDemo(instancia, idOperacion) {
  var abierta = abrirInstancia_(instancia, true);
  validarOperacionDemo_(idOperacion);
  return conBloqueoTareas_(function() {
    var tareas = leerTareasInstancia_(abierta);
    var existente = tareas.filas.find(function(f) { return f['ID operación'] === idOperacion; });
    // Se registra incluso si la cancelación llegó antes que publicarActividadDemo. Nunca modifica Classroom.
    if (!existente) escribirFilaTarea_(tareas.hoja, [idOperacion, '', '', '', '', '', '', '', '', '', 'Cancelado', new Date().toISOString(), 'Sí']);
    else if (existente['Estado'] !== 'Cancelado') tareas.hoja.getRange(existente.fila, COLUMNAS_SYS_TAREAS_.indexOf('Estado') + 1).setValue('Cancelado');
    return { idOperacion: idOperacion, estado: 'Cancelado', simulacion: true };
  });
}
