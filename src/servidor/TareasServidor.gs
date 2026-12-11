// CU-002: plantillas reales de Plantillas/ del ciclo y publicación/cancelación de tareas en Classroom.
// dd/MM/yyyy en hora de Lima (UTC-5, sin horario de verano).
function fechaLima_(fecha) {
  var p = new Date(fecha.getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10).split('-');
  return p[2] + '/' + p[1] + '/' + p[0];
}

// Pestañas R - … del esquema que una tarea puede asignar (R - Base no se asigna).
function capturasPublicables_(abierta) {
  return expandirEsquema_(esquemaInstancia_(abierta)).captura.map(function(s) { return s.hoja; }).filter(function(n) { return n !== 'R - Base'; });
}

// Forma de CA1. `uso` es { ciclo } si la plantilla tiene una tarea Completado en SYS - Tareas.
// Sin ninguna pestaña R - … del esquema (`capturas`) la plantilla es no_publicable (CA16).
function plantillaDeArchivo_(archivo, libro, uso, capturas) {
  var hojas = libro.getSheets().map(function(h) { return h.getName(); });
  var publicable = hojas.some(function(n) { return capturas.indexOf(n) !== -1; });
  var estado = !publicable ? 'no_publicable' : uso ? 'en_uso' : 'disponible';
  return { id: archivo.getId(), nombre: archivo.getName(), extension: '.gsheet', fechaSubida: fechaLima_(archivo.getDateCreated()), numHojas: hojas.length, hojas: hojas, urlSheets: archivo.getUrl(), estado: estado, cicloAsociado: uso ? uso.ciclo : null };
}

function archivosPlantillas_(abierta) {
  return listaIterador_(carpetaInstancia_(abierta, 'plantillas').getFilesByType(MimeType.GOOGLE_SHEETS)).filter(function(a) { return !a.isTrashed(); });
}

// SYS - Tareas del ciclo como filas { fila: n.º de fila en la hoja, columna: texto }, por nombre
// de columna y sin las filas vacías.
function leerTareasInstancia_(abierta) {
  var hoja = libroInstancia_(abierta, 'bd').getSheetByName('SYS - Tareas');
  if (!hoja || !encabezadosCoinciden_(hoja, COLUMNAS_SYS_TAREAS_)) throw new Error('ESTRUCTURA: la pestaña SYS - Tareas falta o sus encabezados no coinciden.');
  var tabla = leerTablaInstancia_(hoja, COLUMNAS_SYS_TAREAS_);
  var filas = tabla.filas.map(function(f) {
    var o = { fila: f._fila };
    COLUMNAS_SYS_TAREAS_.forEach(function(c) { o[c] = leerTextoCeldaInstancia_(f[c]); });
    return o;
  });
  return { hoja: hoja, tabla: tabla, filas: filas };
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

function obtenerPlantillasTarea(instancia, ciclo) {
  var abierta = abrirInstanciaCiclo_(instancia, ciclo);
  exigirDirector_(abierta);
  var uso = usoPlantillasTareas_(leerTareasInstancia_(abierta).filas);
  var archivos = archivosPlantillas_(abierta);
  var maximo = Number(valorParametro_(abierta, 'MAX_PLANTILLAS'));
  if (archivos.length > maximo) throw new Error('VALIDACION: hay más de ' + maximo + ' plantillas; mueva las que no use fuera de la carpeta Plantillas.');
  archivos.sort(function(a, b) { var x = a.getName().toLowerCase(), y = b.getName().toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; });
  var omitidas = 0;
  var plantillas = [];
  var capturas = capturasPublicables_(abierta);
  archivos.forEach(function(a) {
    try { plantillas.push(plantillaDeArchivo_(a, SpreadsheetApp.openById(a.getId()), uso[a.getId()], capturas)); }
    catch (e) { omitidas++; }
  });
  // El Empiria_Registro del ciclo encabeza el catálogo como plantilla base fija (sigue en la carpeta del ciclo).
  try {
    var base = plantillaDeArchivo_(DriveApp.getFileById(abierta.ids.registro), SpreadsheetApp.openById(abierta.ids.registro), uso[abierta.ids.registro], capturas);
    base.base = true;
    plantillas.unshift(base);
  } catch (e) { omitidas++; }
  return { plantillas: plantillas, omitidas: omitidas };
}

function crearPlantillaInstancia(instancia, ciclo, nombre, descripcion) {
  var abierta = abrirInstanciaCiclo_(instancia, ciclo, true);
  nombre = String(nombre == null ? '' : nombre).trim();
  descripcion = String(descripcion == null ? '' : descripcion).trim();
  if (!nombre) throw new Error('VALIDACION: el nombre es obligatorio.');
  if (nombre.length > 100) throw new Error('VALIDACION: el nombre no puede superar 100 caracteres.');
  if (descripcion.length > 1000) throw new Error('VALIDACION: la descripción no puede superar 1000 caracteres.');
  if (archivosPlantillas_(abierta).some(function(a) { return a.getName().toLowerCase() === nombre.toLowerCase(); })) throw new Error('VALIDACION: ya existe una plantilla con ese nombre.');
  // CA16: copia de Empiria_Registro del ciclo, con todas sus pestañas R - …
  var archivo = DriveApp.getFileById(abierta.ids.registro).makeCopy(nombre, carpetaInstancia_(abierta, 'plantillas'));
  if (descripcion) archivo.setDescription(descripcion);
  return plantillaDeArchivo_(archivo, SpreadsheetApp.openById(archivo.getId()), null, capturasPublicables_(abierta));
}

// Valida solo el archivo elegido, sin listar la carpeta (CA6): debe ser el Registro del ciclo o estar en Plantillas/, y ser hoja de cálculo.
function plantillaPublicable_(abierta, idPlantilla) {
  var error = new Error('VALIDACION: plantilla no disponible en el catálogo del servidor.');
  if (typeof idPlantilla !== 'string' || !idPlantilla) throw error;
  var archivo, libro;
  try {
    archivo = DriveApp.getFileById(idPlantilla);
    if (archivo.isTrashed() || archivo.getMimeType() !== MimeType.GOOGLE_SHEETS || (idPlantilla !== abierta.ids.registro && !estaEnCarpeta_(archivo, abierta.ids.plantillas))) throw error;
    libro = SpreadsheetApp.openById(idPlantilla);
  } catch (e) { throw error; }
  return plantillaDeArchivo_(archivo, libro, null, capturasPublicables_(abierta));
}

// El bloqueo cubre leer SYS - Tareas, comprobar, llamar a Classroom y escribir (CA6).
function conBloqueoTareas_(accion) {
  var bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(10000);
  try { return accion(); } finally { bloqueo.releaseLock(); }
}


function respuestaTarea_(f) {
  var r = { idOperacion: f['ID operación'], estado: f['Estado'] };
  if (f['Estado'] === 'Completado') { r.idTarea = f['ID tarea']; r.ciclo = f['Ciclo']; r.titulo = f['Título']; r.enlace = f['Enlace Classroom']; }
  return r;
}

function validarOperacion_(id) {
  if (!/^[a-zA-Z0-9-]{10,100}$/.test(id || '')) throw new Error('Identificador de operación inválido.');
}

// Ciclo activo de la instancia (SYS - Ciclos), con su fecha de fin.
function cicloActivoInstancia_(abierta) {
  var ciclo = abierta.ciclo;
  if (ciclo.estado !== 'ACTIVO') throw new Error('PERMISO: el ciclo ' + ciclo.id + ' no está activo');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ciclo.fechaFin || '')) throw new Error('ESTRUCTURA: el ciclo activo de SYS - Ciclos no tiene Fecha fin.');
  return { nombre: ciclo.nombre, fechaFin: ciclo.fechaFin };
}

// CA10/CA15: ciclos (SYS - Ciclos), clases vinculadas (SYS - Clases) y tareas de la instancia para Tareas.
function obtenerContextoTareas(instancia, ciclo) {
  var abierta = abrirInstanciaCiclo_(instancia, ciclo);
  exigirDirector_(abierta);
  var filasCiclos = leerCiclosInstancia_(abierta);
  var ciclos = filasCiclos.map(function(c) { return { nombre: c.nombre, estado: c.estado, fechaFin: c.fechaFin || null }; });
  var tareas = leerTareasInstancia_(abierta).filas.filter(function(f) { return f['Estado'] === 'Completado'; })
    .map(function(f) { return { idOperacion: f['ID operación'], idTarea: f['ID tarea'], ciclo: f['Ciclo'], titulo: f['Título'], estado: f['Estado'], idPlantilla: f['ID plantilla'], idClase: f['ID clase Classroom'], enlace: f['Enlace Classroom'], fechaLimite: f['Fecha límite'] }; });
  return { ciclos: ciclos, clases: clasesVinculadas_(abierta), tareas: tareas };
}

// CA18: nombres de las pestañas R - … del esquema dentro de [hojaInicial, hojaFinal], en el orden de la plantilla.
function seccionesDeRango_(abierta, plantilla, hojaInicial, hojaFinal) {
  var inicio = plantilla.hojas.indexOf(hojaInicial);
  var fin = plantilla.hojas.indexOf(hojaFinal);
  if (inicio < 0 || fin < inicio) throw new Error('VALIDACION: rango de hojas inválido.');
  var capturas = capturasPublicables_(abierta);
  var secciones = plantilla.hojas.slice(inicio, fin + 1).filter(function(n) { return capturas.indexOf(n) !== -1; });
  if (!secciones.length) throw new Error('VALIDACION: el rango no contiene secciones de captura');
  return secciones;
}

// Tabla de sistema de la BD del ciclo (SYS - Personas, SYS - Asignaciones…), con sus columnas del contrato.
function leerTablaSistemaCiclo_(abierta, nombre) {
  var def = ESTRUCTURA_FIJA_.tablasSistema.find(function(t) { return t.title === nombre; });
  var hoja = libroInstancia_(abierta, 'bd').getSheetByName(nombre);
  if (!hoja || !encabezadosCoinciden_(hoja, def.columns)) throw new Error('ESTRUCTURA: la pestaña ' + nombre + ' falta o sus encabezados no coinciden; repara la instancia.');
  return leerTablaInstancia_(hoja, def.columns);
}

// Añade varias filas { columna: valor } de una vez, cada valor bajo su encabezado.
function agregarFilasTablaInstancia_(tabla, objetos) {
  if (!objetos.length) return;
  var matriz = objetos.map(function(o) { return tabla.encabezados.map(function(c) { return textoCeldaInstancia_(o[c] == null ? '' : o[c]); }); });
  var destino = tabla.hoja.getLastRow() + 1;
  var ultima = destino + matriz.length - 1;
  if (ultima > tabla.hoja.getMaxRows()) tabla.hoja.insertRowsAfter(tabla.hoja.getMaxRows(), ultima - tabla.hoja.getMaxRows());
  tabla.hoja.getRange(destino, 1, matriz.length, tabla.encabezados.length).setValues(matriz);
}

// `fila` es el número de una fila existente (Error reintentado) o vacío para añadir una nueva.
function guardarFilaTarea_(tareas, objeto, fila) {
  if (!fila) { escribirFilaTablaInstancia_(tareas.tabla, objeto); return; }
  COLUMNAS_SYS_TAREAS_.forEach(function(c) { if (c in objeto) escribirCeldaTablaInstancia_(tareas.tabla, fila, c, objeto[c]); });
}

function papeleraArchivo_(id) {
  try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* la copia ya no existe o no se puede borrar */ }
}

function esNoEncontrado_(e) {
  var codigo = Number(e && (e.code || e.details && e.details.code)) || 0;
  return codigo === 404 || /\b404\b/.test(String(e && e.message || ''));
}

function carpetaTareasCiclo_(abierta) {
  var plantillas = carpetaInstancia_(abierta, 'plantillas');
  var existentes = plantillas.getFoldersByName('Tareas');
  return existentes.hasNext() ? existentes.next() : plantillas.createFolder('Tareas');
}

// CA19 paso 4: escrituras preparadas en memoria y hechas una vez por hoja; SYS - Tareas va la última.
function registrarPublicacion_(abierta, tareas, filaError, ctx) {
  var ahora = new Date().toISOString();
  var personas = leerTablaSistemaCiclo_(abierta, 'SYS - Personas');
  var asignaciones = leerTablaSistemaCiclo_(abierta, 'SYS - Asignaciones');
  var secciones = leerTablaSistemaCiclo_(abierta, 'SYS - Secciones asignadas');
  var nuevas = [], cambios = [], filasAsignacion = [];
  ctx.estudiantes.forEach(function(e) {
    var previa = personas.filas.find(function(p) { return leerTextoCeldaInstancia_(p['ID usuario Classroom']) === e.userId; });
    var idInvestigador = previa && leerTextoCeldaInstancia_(previa['ID investigador Empiria']) || 'INV-' + Utilities.getUuid();
    var valores = { 'Nombre de presentación': e.nombre, 'Correo institucional': e.correo, 'Estado identidad': 'Verificada' };
    if (!previa) nuevas.push(Object.assign({ 'ID investigador Empiria': idInvestigador, 'ID usuario Classroom': e.userId, 'Fecha verificación': ahora }, valores));
    else {
      if (leerTextoCeldaInstancia_(previa['Estado identidad']) !== 'Verificada' || !leerTextoCeldaInstancia_(previa['Fecha verificación'])) valores['Fecha verificación'] = ahora;
      cambios.push({ fila: previa._fila, valores: valores });
    }
    filasAsignacion.push({ 'ID asignación': 'ASG-' + Utilities.getUuid(), 'ID clase Classroom': ctx.clase.id, 'ID tarea Classroom': ctx.tarea.id, 'ID usuario Classroom': e.userId, 'ID investigador Empiria': idInvestigador,
      'Ciclo de asignación': ctx.ciclo, 'ID plantilla': ctx.idCopia, 'Versión esquema': String(ctx.version), 'Fecha asignación': ahora, 'Fecha límite': ctx.limite, 'Estado asignación': 'Asignada' });
  });
  var filasSecciones = ctx.secciones.principales.map(function(n) { return [n, 'Principal']; }).concat(ctx.secciones.auxiliares.map(function(n) { return [n, 'Auxiliar']; })).map(function(par) {
    return { 'ID clase Classroom': ctx.clase.id, 'ID tarea Classroom': ctx.tarea.id, 'ID plantilla de tarea': ctx.idCopia, 'Versión esquema': String(ctx.version), 'Sección captura': par[0], 'Tipo de sección': par[1] };
  });
  cambios.forEach(function(c) { Object.keys(c.valores).forEach(function(col) { escribirCeldaTablaInstancia_(personas, c.fila, col, c.valores[col]); }); });
  agregarFilasTablaInstancia_(personas, nuevas);
  agregarFilasTablaInstancia_(asignaciones, filasAsignacion);
  agregarFilasTablaInstancia_(secciones, filasSecciones);
  guardarFilaTarea_(tareas, filaTarea_(ctx, 'Completado', ahora), filaError);
}

function filaTarea_(ctx, estado, ahora) {
  var d = ctx.datos;
  return { 'ID operación': d.idOperacion, 'ID tarea': ctx.tarea.id, 'Ciclo': ctx.ciclo, 'ID clase Classroom': ctx.clase.id, 'Título': d.titulo, 'Descripción': d.descripcion, 'ID plantilla': ctx.plantilla.id,
    'Hoja inicial': d.hojaInicial, 'Hoja final': d.hojaFinal, 'Fecha límite': ctx.limite, 'Estado': estado, 'Fecha registro': ahora, 'Enlace Classroom': ctx.tarea.alternateLink || '' };
}

// Asignaciones de la tarea con Estado asignación = `estado`.
function marcarAsignaciones_(abierta, idTarea, estado) {
  var asignaciones = leerTablaSistemaCiclo_(abierta, 'SYS - Asignaciones');
  asignaciones.filas.forEach(function(f) {
    if (leerTextoCeldaInstancia_(f['ID tarea Classroom']) === idTarea) escribirCeldaTablaInstancia_(asignaciones, f._fila, 'Estado asignación', estado);
  });
}

// CA19: fallo del paso 4. Quita la tarea de Classroom, envía la copia a la papelera, cancela las asignaciones
// escritas y deja la operación como Error. Siempre lanza.
function revertirPublicacion_(abierta, tareas, filaError, ctx, causa) {
  var enClassroom = false;
  try { Classroom.Courses.CourseWork.remove(ctx.clase.id, ctx.tarea.id); }
  catch (e) { if (!esNoEncontrado_(e)) enClassroom = true; }
  papeleraArchivo_(ctx.idCopia);
  try { marcarAsignaciones_(abierta, ctx.tarea.id, 'Cancelada'); } catch (e) { /* sin asignaciones escritas */ }
  try { guardarFilaTarea_(tareas, filaTarea_(ctx, 'Error', new Date().toISOString()), filaError); } catch (e) { /* el registro de Error es de mejor esfuerzo */ }
  if (enClassroom) throw new Error('CLASSROOM: tarea creada sin registrar; bórrala en Classroom (ID ' + ctx.tarea.id + ')', { cause: causa });
  throw new Error('ADJUNTO: se revirtió la tarea parcial', { cause: causa });
}

// CA17 a CA19: publica una tarea real en Classroom y la registra en la BD del ciclo.
function publicarTarea(instancia, ciclo, datos) {
  var abierta = abrirInstanciaCiclo_(instancia, ciclo, true);
  datos = datos || {};
  validarOperacion_(datos.idOperacion);
  // Un reenvío de la misma operación devuelve lo registrado sin revalidar
  // (la fecha puede haber vencido o el ciclo vigente haber cambiado). Una operación en Error se puede reintentar.
  var registrada = leerTareasInstancia_(abierta).filas.find(function(f) { return f['ID operación'] === datos.idOperacion && f['Estado'] !== 'Error'; });
  if (registrada) return respuestaTarea_(registrada);
  var activo = cicloActivoInstancia_(abierta);
  if (!String(datos.titulo || '').trim() || !String(datos.descripcion || '').trim()) throw new Error('VALIDACION: título y descripción obligatorios.');
  if (String(datos.titulo).length > 300 || String(datos.descripcion).length > 5000) throw new Error('VALIDACION: título o descripción demasiado largos.');
  datos.titulo = String(datos.titulo).trim();
  datos.descripcion = String(datos.descripcion).trim();
  var entrega = new Date(datos.fecha + 'T' + datos.hora + ':00-05:00');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datos.fecha || '') || !/^\d{2}:\d{2}$/.test(datos.hora || '') || isNaN(entrega.getTime()) || entrega <= new Date() || entrega > new Date(activo.fechaFin + 'T23:59:59-05:00')) throw new Error('VALIDACION: fecha fuera del periodo permitido (hora de Lima).');
  if (new Date(entrega.getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 16) !== datos.fecha + 'T' + datos.hora) throw new Error('VALIDACION: fecha de calendario inválida.');
  var clase = clasesVinculadas_(abierta).find(function(c) { return c.id === datos.idClase; });
  if (!clase) throw new Error('VALIDACION: la clase elegida no está vinculada al ciclo.');
  exigirProfesorClase_(clase.id);
  var plantilla = plantillaPublicable_(abierta, datos.plantillaId);
  var principales = seccionesDeRango_(abierta, plantilla, datos.hojaInicial, datos.hojaFinal);
  return conBloqueoTareas_(function() {
    var tareas = leerTareasInstancia_(abierta);
    // Reenviar la misma operación nunca crea otra tarea, incluso si fue cancelada.
    var anterior = tareas.filas.find(function(f) { return f['ID operación'] === datos.idOperacion; });
    if (anterior && anterior['Estado'] !== 'Error') return respuestaTarea_(anterior);
    var uso = usoPlantillasTareas_(tareas.filas)[plantilla.id];
    if (uso && uso.ciclo !== activo.nombre) throw new Error('VALIDACION: la plantilla ya está en uso en otro ciclo.');
    if (tareas.filas.some(function(f) { return f['Estado'] === 'Completado' && f['Ciclo'] === activo.nombre && f['ID clase Classroom'] === clase.id && f['Título'] === datos.titulo; })) throw new Error('DUPLICADO: ya existe una tarea con el mismo nombre en esta clase.');
    // Paso 3, antes de crear nada: sin estudiantes no se publica.
    var estudiantes = estudiantesClase_(clase.id);
    if (!estudiantes.length) throw new Error('VALIDACION: la clase no tiene estudiantes');
    var esquema = expandirEsquema_(esquemaInstancia_(abierta));
    // Paso 1: copia de la tarea en Plantillas/Tareas/.
    var copia;
    try { copia = prepararCopiaRegistro_(configTareasRegistro_(abierta, esquema), principales, 'Empiria — ' + datos.titulo, carpetaTareasCiclo_(abierta), listasCapturaRegistro_(abierta, estudiantes)); }
    catch (e) { throw new Error('ADJUNTO: no se pudo preparar la plantilla de la tarea (' + String(e && e.message || e).replace(/^[A-Z_]+: /, '') + ')', { cause: e }); }
    var idCopia = copia.idPlantillaTarea;
    // Paso 2: tarea en Classroom; fechas en UTC (Lima = UTC-5).
    var tarea;
    try {
      tarea = conClassroom_(function() {
        return Classroom.Courses.CourseWork.create({
          title: datos.titulo, description: datos.descripcion, workType: 'ASSIGNMENT', state: 'PUBLISHED',
          dueDate: { year: entrega.getUTCFullYear(), month: entrega.getUTCMonth() + 1, day: entrega.getUTCDate() },
          dueTime: { hours: entrega.getUTCHours(), minutes: entrega.getUTCMinutes() },
          materials: [{ driveFile: { driveFile: { id: idCopia }, shareMode: 'STUDENT_COPY' } }]
        }, clase.id);
      });
      if (!tarea || !tarea.id) throw new Error('Classroom no devolvió el ID de la tarea.');
    } catch (e) {
      papeleraArchivo_(idCopia);
      throw errorClassroom_(e);
    }
    var ctx = { datos: datos, clase: clase, plantilla: plantilla, tarea: tarea, idCopia: idCopia, estudiantes: estudiantes, ciclo: activo.nombre, version: esquema.version, limite: entrega.toISOString(), secciones: copia.secciones };
    var filaError = anterior ? anterior.fila : 0;
    // Paso 4.
    try { registrarPublicacion_(abierta, tareas, filaError, ctx); }
    catch (e) { revertirPublicacion_(abierta, tareas, filaError, ctx, e); }
    return { idOperacion: datos.idOperacion, idTarea: tarea.id, estado: 'Completado', ciclo: activo.nombre, titulo: datos.titulo, enlace: tarea.alternateLink || '' };
  });
}

// Enviada: TURNED_IN, o RETURNED si alguna vez se entregó (el profesor la devolvió antes de recolectarla).
// Una RETURNED sin entrega previa es un borrador devuelto y no se recolecta. Decisión: una RETURNED
// enviada se recolecta tal como esté, aunque el estudiante la esté editando de nuevo.
function entregaEnviada_(e) {
  if (e.state === 'TURNED_IN') return true;
  if (e.state !== 'RETURNED') return false;
  return (e.submissionHistory || []).some(function(h) { return h && h.stateHistory && h.stateHistory.state === 'TURNED_IN'; });
}

// CA20: entregas enviadas sin fila recolectada en SYS - Entregas (sinRecolectar) y entregas aún no enviadas (sinEntregar).
function resumenEntregasTarea_(abierta, idClase, idTarea) {
  var recolectadas = {};
  leerTablaSistemaCiclo_(abierta, 'SYS - Entregas').filas.forEach(function(f) {
    if (leerTextoCeldaInstancia_(f['ID tarea Classroom']) === idTarea && leerTextoCeldaInstancia_(f['Última recolección'])) recolectadas[leerTextoCeldaInstancia_(f['ID entrega Classroom'])] = true;
  });
  var resumen = { sinRecolectar: 0, sinEntregar: 0 };
  entregasTarea_(idClase, idTarea).forEach(function(e) {
    if (!e.enviada) resumen.sinEntregar++;
    else if (!recolectadas[e.id]) resumen.sinRecolectar++;
  });
  return resumen;
}

function contarEntregasSinRecolectar_(abierta, idClase, idTarea) {
  return resumenEntregasTarea_(abierta, idClase, idTarea).sinRecolectar;
}

// CA20. `opciones.confirmar` acepta perder las entregas sin recolectar.
function cancelarTarea(instancia, ciclo, idOperacion, opciones) {
  var abierta = abrirInstanciaCiclo_(instancia, ciclo, true);
  validarOperacion_(idOperacion);
  var confirmar = !!(opciones && opciones.confirmar);
  return conBloqueoTareas_(function() {
    var tareas = leerTareasInstancia_(abierta);
    var existente = tareas.filas.find(function(f) { return f['ID operación'] === idOperacion; });
    // Se registra incluso si la cancelación llegó antes que publicarTarea.
    if (!existente) { guardarFilaTarea_(tareas, { 'ID operación': idOperacion, 'Estado': 'Cancelado', 'Fecha registro': new Date().toISOString() }); return { idOperacion: idOperacion, estado: 'Cancelado' }; }
    if (existente['Estado'] === 'Completado') {
      var idClase = existente['ID clase Classroom'], idTarea = existente['ID tarea'];
      exigirProfesorClase_(idClase);
      var sinRecolectar = contarEntregasSinRecolectar_(abierta, idClase, idTarea);
      if (sinRecolectar > 0 && !confirmar) throw new Error('VALIDACION: hay entregas sin recolectar (' + sinRecolectar + ')');
      try { Classroom.Courses.CourseWork.remove(idClase, idTarea); }
      catch (e) { if (!esNoEncontrado_(e)) throw errorClassroom_(e); }
      marcarAsignaciones_(abierta, idTarea, 'Cancelada');
    }
    if (existente['Estado'] !== 'Cancelado') escribirCeldaTablaInstancia_(tareas.tabla, existente.fila, 'Estado', 'Cancelado');
    return { idOperacion: idOperacion, estado: 'Cancelado' };
  });
}

// CA23-CA25: recolección de las entregas enviadas (entregaEnviada_) de una tarea publicada.
var LIMITE_RECOLECCION_MS_ = 4.5 * 60 * 1000;

function relojMs_() { return Date.now(); }

var MENSAJES_RECOLECCION_ = {
  COPIA_NO_IDENTIFICADA: 'La entrega no tiene una única hoja adjunta',
  ARCHIVO_NO_INDIVIDUAL: 'El archivo adjunto no es una copia individual del estudiante',
  COPIA_DE_ENTREGA_CAMBIADA: 'La hoja adjunta cambió desde la última recolección',
  ENTREGA_NO_ENVIADA: 'La entrega no está enviada',
  IDENTIDAD_NO_VERIFICADA: 'El estudiante no tiene una identidad verificada',
  IDENTIDAD_DUPLICADA: 'El estudiante aparece repetido en SYS - Personas',
  ASIGNACION_NO_REGISTRADA: 'El estudiante no tiene la tarea asignada',
  CONTRATO_ASIGNACION_INVALIDO: 'La asignación no coincide con el esquema vigente',
  AUXILIARES_INVALIDAS: 'Las secciones asignadas no coinciden con la plantilla',
  SECCION_ASIGNADA_AUSENTE: 'Falta una sección asignada en la hoja del estudiante',
  DATOS_INVALIDOS: 'Hay datos por corregir',
  REFERENCIA_INVALIDA: 'Un participante o una actividad no indica un registro existente de su sección',
  ESTRUCTURA_ALTERADA: 'Se cambiaron los encabezados de la hoja del estudiante',
  FORMULA_EN_CAPTURA: 'La hoja contiene fórmulas en las secciones de captura',
  COLUMNAS_AÑADIDAS: 'La hoja tiene columnas añadidas en las secciones de captura',
  LIMITE_FILAS: 'La hoja supera el límite de filas permitido',
  PARTICIPANTE_NO_VERIFICADO: 'Un participante indicado no tiene identidad verificada',
  VINCULO_INVALIDO: 'Un participante tiene un vínculo no válido',
  PADRE_NO_IMPORTADO: 'Una actividad depende de un registro que no se pudo importar',
  CONTRIBUCION_SIN_IDENTIDAD: 'Un participante depende de un registro que no se pudo importar',
  RESERVA_REQUIERE_REVISION: 'Una recolección anterior quedó interrumpida y requiere revisión',
  DESTINO_DUPLICADO: 'El registro está duplicado en la base de datos del ciclo',
  DESTINO_SIN_ID_ESTABLE: 'Una tabla de destino no tiene la columna de identificador'
};

// { codigo, mensaje } legibles de cualquier fallo de una entrega; no expone detalles internos.
function errorRecoleccion_(e) {
  var texto = String(e && e.message || e || '');
  var registro = /^REGISTRO: ([A-Z_ÑÁÉÍÓÚ]+)/.exec(texto);
  if (registro) {
    var detalle = texto.split(' | ').slice(1).join(' | ');
    return { codigo: registro[1], mensaje: (MENSAJES_RECOLECCION_[registro[1]] || 'No se pudo recolectar la entrega (' + registro[1] + ')') + (detalle ? ': ' + detalle : '') };
  }
  if (/^(CLASSROOM|PERMISO|VALIDACION):/.test(texto)) return { codigo: texto.split(':')[0], mensaje: texto.replace(/^[A-Z]+: /, '') };
  return { codigo: 'ERROR_INESPERADO', mensaje: 'No se pudo recolectar la entrega' };
}

// Todas las entregas de la tarea (cualquier estado), paginadas.
function entregasTarea_(idClase, idTarea) {
  return conClassroom_(function() {
    var lista = [];
    var pagina = '';
    do {
      var r = Classroom.Courses.CourseWork.StudentSubmissions.list(idClase, idTarea, { pageSize: 100, pageToken: pagina || undefined }) || {};
      (r.studentSubmissions || []).forEach(function(e) { lista.push({ id: String(e.id), userId: String(e.userId || ''), state: e.state, enviada: entregaEnviada_(e) }); });
      pagina = r.nextPageToken || '';
    } while (pagina);
    return lista;
  });
}

// Quién tiene identidad verificada y la tarea asignada, y los nombres conocidos, para dar de alta solo a quien falte.
function identidadesTarea_(abierta, idTarea) {
  var estado = { verificadas: {}, asignadas: {}, nombres: {} };
  leerTablaSistemaCiclo_(abierta, 'SYS - Personas').filas.forEach(function(p) {
    var u = leerTextoCeldaInstancia_(p['ID usuario Classroom']);
    estado.nombres[u] = leerTextoCeldaInstancia_(p['Nombre de presentación']);
    if (leerTextoCeldaInstancia_(p['Estado identidad']) === 'Verificada') estado.verificadas[u] = true;
  });
  leerTablaSistemaCiclo_(abierta, 'SYS - Asignaciones').filas.forEach(function(a) {
    if (leerTextoCeldaInstancia_(a['ID tarea Classroom']) === idTarea && leerTextoCeldaInstancia_(a['Estado asignación']) === 'Asignada') estado.asignadas[leerTextoCeldaInstancia_(a['ID usuario Classroom'])] = true;
  });
  return estado;
}

// CA23: alta de quien se unió a la clase tras publicar, con las reglas de CA19 (persona Verificada y asignación Asignada).
function altaEstudianteTarea_(abierta, tarea, userId) {
  var idClase = tarea['ID clase Classroom'], idTarea = tarea['ID tarea'];
  var alumno = conClassroom_(function() { return Classroom.Courses.Students.get(idClase, userId); });
  var perfil = alumno && alumno.profile || {};
  var nombre = perfil.name && perfil.name.fullName || '';
  conBloqueoTareas_(function() {
    var ahora = new Date().toISOString();
    var personas = leerTablaSistemaCiclo_(abierta, 'SYS - Personas');
    var previa = personas.filas.find(function(p) { return leerTextoCeldaInstancia_(p['ID usuario Classroom']) === userId; });
    var idInvestigador = previa && leerTextoCeldaInstancia_(previa['ID investigador Empiria']) || 'INV-' + Utilities.getUuid();
    var valores = { 'Nombre de presentación': nombre, 'Correo institucional': perfil.emailAddress || '', 'Estado identidad': 'Verificada' };
    if (!previa) agregarFilasTablaInstancia_(personas, [Object.assign({ 'ID investigador Empiria': idInvestigador, 'ID usuario Classroom': userId, 'Fecha verificación': ahora }, valores)]);
    else {
      if (leerTextoCeldaInstancia_(previa['Estado identidad']) !== 'Verificada' || !leerTextoCeldaInstancia_(previa['Fecha verificación'])) valores['Fecha verificación'] = ahora;
      Object.keys(valores).forEach(function(c) { escribirCeldaTablaInstancia_(personas, previa._fila, c, valores[c]); });
    }
    var secciones = leerTablaSistemaCiclo_(abierta, 'SYS - Secciones asignadas').filas.filter(function(s) { return leerTextoCeldaInstancia_(s['ID tarea Classroom']) === idTarea; });
    if (!secciones.length) errorRegistro_('CONTRATO_ASIGNACION_INVALIDO');
    var asignaciones = leerTablaSistemaCiclo_(abierta, 'SYS - Asignaciones');
    agregarFilasTablaInstancia_(asignaciones, [{ 'ID asignación': 'ASG-' + Utilities.getUuid(), 'ID clase Classroom': idClase, 'ID tarea Classroom': idTarea, 'ID usuario Classroom': userId, 'ID investigador Empiria': idInvestigador,
      'Ciclo de asignación': tarea['Ciclo'], 'ID plantilla': leerTextoCeldaInstancia_(secciones[0]['ID plantilla de tarea']), 'Versión esquema': leerTextoCeldaInstancia_(secciones[0]['Versión esquema']), 'Fecha asignación': ahora, 'Fecha límite': tarea['Fecha límite'], 'Estado asignación': 'Asignada' }]);
  });
  return nombre;
}

// CA23/CA24. `pendientes` (IDs de entrega de una llamada anterior) se procesa en lugar de volver a listar.
function recolectarTarea(instancia, ciclo, idOperacion, pendientes) {
  var abierta = abrirInstanciaCiclo_(instancia, ciclo, true);
  exigirDirector_(abierta);
  validarOperacion_(idOperacion);
  if (pendientes != null && (!Array.isArray(pendientes) || pendientes.length > 10000 || pendientes.some(function(p) { return typeof p !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(p); }))) throw new Error('VALIDACION: lista de pendientes no válida.');
  var tarea = leerTareasInstancia_(abierta).filas.find(function(f) { return f['ID operación'] === idOperacion && f['Estado'] === 'Completado'; });
  if (!tarea) throw new Error('VALIDACION: la tarea no está publicada.');
  var idClase = tarea['ID clase Classroom'], idTarea = tarea['ID tarea'];
  exigirProfesorClase_(idClase);
  var inicio = relojMs_();
  var informe = { recolectadas: 0, sinCambios: 0, omitidas: 0, sinEntregar: [], errores: [], pendientes: [] };
  var identidades = identidadesTarea_(abierta, idTarea);
  // CA23: quien no envió se cuenta y se nombra para que el director sepa a quién reclamar.
  var omitir = function(e) { informe.omitidas++; informe.sinEntregar.push(identidades.nombres[e.userId] || e.userId || e.id); };
  var cola;
  if (pendientes) cola = pendientes.map(function(id) { return { id: id }; });
  else {
    cola = entregasTarea_(idClase, idTarea).filter(function(e) { if (e.enviada) return true; omitir(e); return false; });
  }
  for (var i = 0; i < cola.length; i++) {
    // Siempre avanza una entrega por llamada, aunque el reloj ya haya vencido.
    if (i > 0 && relojMs_() - inicio >= LIMITE_RECOLECCION_MS_) { informe.pendientes = cola.slice(i).map(function(e) { return e.id; }); break; }
    var entrega = cola[i];
    var etiqueta = entrega.id;
    try {
      if (!entrega.state) {
        var actual = conClassroom_(function() { return Classroom.Courses.CourseWork.StudentSubmissions.get(idClase, idTarea, entrega.id); });
        entrega = { id: entrega.id, userId: String(actual.userId || ''), state: actual.state, enviada: entregaEnviada_(actual) };
      }
      etiqueta = identidades.nombres[entrega.userId] || entrega.userId || entrega.id;
      if (!entrega.enviada) { omitir(entrega); continue; }
      if (!identidades.verificadas[entrega.userId] || !identidades.asignadas[entrega.userId]) {
        etiqueta = altaEstudianteTarea_(abierta, tarea, entrega.userId) || etiqueta;
        identidades.verificadas[entrega.userId] = identidades.asignadas[entrega.userId] = true;
        identidades.nombres[entrega.userId] = etiqueta;
      }
      var r = recolectarEntregaRegistro_(abierta, idClase, idTarea, entrega.id);
      if (r.creados + r.actualizados > 0) informe.recolectadas++; else informe.sinCambios++;
    } catch (e) {
      var detalle = errorRecoleccion_(e);
      informe.errores.push({ estudiante: etiqueta, codigo: detalle.codigo, mensaje: detalle.mensaje });
    }
  }
  return informe;
}
