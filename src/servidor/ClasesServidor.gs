// Clases de Classroom vinculadas al ciclo (SYS - Clases de la BD del ciclo). Todo es del director.

// Mensaje legible de un fallo de Classroom: prefijo CLASSROOM: (permiso, cuota o servicio).
function errorClassroom_(e) {
  var texto = String(e && e.message || e || '');
  if (/^(CLASSROOM|PERMISO|VALIDACION):/.test(texto)) return e;
  var codigo = Number(e && (e.code || e.details && e.details.code)) || 0;
  var detalle;
  if (codigo === 403 || /\b403\b|permission/i.test(texto)) detalle = 'Google Classroom rechazó el permiso. Comprueba que tu cuenta es profesora de la clase y que la app tiene acceso a Classroom.';
  else if (codigo === 429 || /\b429\b|quota|rate/i.test(texto)) detalle = 'Google Classroom superó su cuota de peticiones. Inténtalo de nuevo en unos minutos.';
  else detalle = 'Google Classroom no está disponible o respondió con un error. Inténtalo de nuevo.';
  return new Error('CLASSROOM: ' + detalle, { cause: e });
}

function conClassroom_(accion) {
  try { return accion(); } catch (e) { throw errorClassroom_(e); }
}

// CA11b: comprueba que la cuenta es profesora de la clase. 403 o 404 → PERMISO; otro fallo → CLASSROOM.
// Lo reutilizan las operaciones sobre una clase (vincular, desvincular, estudiantes, tareas).
function exigirProfesorClase_(idClase) {
  if (typeof idClase !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(idClase)) throw new Error('VALIDACION: clase de Classroom no válida.');
  try { Classroom.Courses.Teachers.get(idClase, 'me'); }
  catch (e) {
    var codigo = Number(e && (e.code || e.details && e.details.code)) || 0;
    var texto = String(e && e.message || '');
    if (codigo === 403 || codigo === 404 || /\b(403|404)\b/.test(texto)) throw new Error('PERMISO: no eres profesor de esta clase en Classroom', { cause: e });
    throw errorClassroom_(e);
  }
}

// SYS - Clases del ciclo como filas { fila, columna: texto }. Con `tolerante`, un ciclo sin la pestaña da [].
function leerClasesInstancia_(abierta, tolerante) {
  var hoja = libroInstancia_(abierta, 'bd').getSheetByName('SYS - Clases');
  if (!hoja || !encabezadosCoinciden_(hoja, COLUMNAS_SYS_CLASES_)) {
    if (tolerante) return { hoja: null, tabla: null, filas: [] };
    throw new Error('ESTRUCTURA: la pestaña SYS - Clases falta o sus encabezados no coinciden; repara la instancia.');
  }
  var tabla = leerTablaInstancia_(hoja, COLUMNAS_SYS_CLASES_);
  var filas = tabla.filas.map(function(f) {
    var o = { fila: f._fila };
    COLUMNAS_SYS_CLASES_.forEach(function(c) { o[c] = leerTextoCeldaInstancia_(f[c]); });
    return o;
  });
  return { hoja: hoja, tabla: tabla, filas: filas };
}

function claseDeFila_(f) {
  return { id: f['ID clase Classroom'], nombre: f['Nombre'], seccion: f['Sección'], enlace: f['Enlace'], fechaVinculo: f['Fecha vínculo'] };
}

// Clases `Vinculada` del ciclo, para Tareas y la vista Clases.
function clasesVinculadas_(abierta) {
  return leerClasesInstancia_(abierta, true).filas.filter(function(f) { return f['Estado'] === 'Vinculada'; }).map(claseDeFila_);
}

function abrirClasesDirector_(instancia, ciclo, escritura) {
  var abierta = abrirInstanciaCiclo_(instancia, ciclo, escritura);
  exigirDirector_(abierta);
  return abierta;
}

// Público (Clases): clases vinculadas del ciclo.
function obtenerClasesCiclo(instancia, ciclo) {
  return clasesVinculadas_(abrirClasesDirector_(instancia, ciclo));
}

// CA12: cursos ACTIVE de Classroom donde la cuenta es profesora, con los ya vinculados marcados.
function obtenerCursosClassroom(instancia, ciclo) {
  var abierta = abrirClasesDirector_(instancia, ciclo);
  var vinculadas = {};
  clasesVinculadas_(abierta).forEach(function(c) { vinculadas[c.id] = true; });
  var cursos = conClassroom_(function() {
    var lista = [];
    var pagina = '';
    do {
      var r = Classroom.Courses.list({ teacherId: 'me', courseStates: ['ACTIVE'], pageSize: 100, pageToken: pagina || undefined }) || {};
      (r.courses || []).forEach(function(c) { lista.push(c); });
      pagina = r.nextPageToken || '';
    } while (pagina);
    return lista;
  });
  return cursos.map(function(c) {
    return { id: String(c.id), nombre: c.name || '', seccion: c.section || '', enlace: c.alternateLink || '', vinculada: !!vinculadas[String(c.id)] };
  });
}

// CA13: vincula (o reactiva) una clase de Classroom en el ciclo activo.
function vincularClase(instancia, ciclo, idClase) {
  var abierta = abrirClasesDirector_(instancia, ciclo, true);
  exigirProfesorClase_(idClase);
  var curso = conClassroom_(function() { return Classroom.Courses.get(idClase); });
  if (curso.courseState && curso.courseState !== 'ACTIVE') throw new Error('VALIDACION: la clase de Classroom no está activa.');
  var datos = { 'ID clase Classroom': idClase, 'Nombre': curso.name || '', 'Sección': curso.section || '', 'Enlace': curso.alternateLink || '', 'Estado': 'Vinculada', 'Fecha vínculo': new Date().toISOString() };
  return conBloqueoTareas_(function() {
    var clases = leerClasesInstancia_(abierta);
    var previa = clases.filas.find(function(f) { return f['ID clase Classroom'] === idClase; });
    if (previa) COLUMNAS_SYS_CLASES_.forEach(function(c) { escribirCeldaTablaInstancia_(clases.tabla, previa.fila, c, datos[c]); });
    else escribirFilaTablaInstancia_(clases.tabla, datos);
    return claseDeFila_(datos);
  });
}

// CA13: desvincula la clase salvo que tenga tareas publicadas (Completado) en el ciclo.
function desvincularClase(instancia, ciclo, idClase) {
  var abierta = abrirClasesDirector_(instancia, ciclo, true);
  exigirProfesorClase_(idClase);
  return conBloqueoTareas_(function() {
    var clases = leerClasesInstancia_(abierta);
    var fila = clases.filas.find(function(f) { return f['ID clase Classroom'] === idClase && f['Estado'] === 'Vinculada'; });
    if (!fila) throw new Error('VALIDACION: la clase no está vinculada a este ciclo.');
    if (leerTareasInstancia_(abierta).filas.some(function(t) { return t['ID clase Classroom'] === idClase && t['Estado'] === 'Completado'; })) {
      throw new Error('VALIDACION: la clase tiene tareas publicadas en este ciclo; no se puede desvincular.');
    }
    escribirCeldaTablaInstancia_(clases.tabla, fila.fila, 'Estado', 'Desvinculada');
    return { id: idClase, estado: 'Desvinculada' };
  });
}

// Estudiantes en vivo de una clase (Courses.Students.list, paginado): { userId, nombre, correo }.
function estudiantesClase_(idClase) {
  return conClassroom_(function() {
    var lista = [];
    var pagina = '';
    do {
      var r = Classroom.Courses.Students.list(idClase, { pageSize: 100, pageToken: pagina || undefined }) || {};
      (r.students || []).forEach(function(e) {
        var perfil = e.profile || {};
        lista.push({ userId: String(e.userId || perfil.id || ''), nombre: perfil.name && perfil.name.fullName || '', correo: perfil.emailAddress || '' });
      });
      pagina = r.nextPageToken || '';
    } while (pagina);
    return lista;
  });
}

// CA14: estudiantes en vivo de una clase vinculada (no se copian a la BD).
function obtenerEstudiantesClase(instancia, ciclo, idClase) {
  var abierta = abrirClasesDirector_(instancia, ciclo);
  exigirProfesorClase_(idClase);
  if (!clasesVinculadas_(abierta).some(function(c) { return c.id === idClase; })) throw new Error('VALIDACION: la clase no está vinculada a este ciclo.');
  return estudiantesClase_(idClase);
}
