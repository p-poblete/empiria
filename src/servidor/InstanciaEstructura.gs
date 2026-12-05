// INICIO: Estructura de una instancia (pestañas requeridas y datos semilla)
// Única fuente de la lista de pestañas: la usan validarInstancia_ y repararInstancia.
var COLUMNAS_META_DESTINO_ = ['ID investigador (registrante)', 'Ciclo académico', 'ID tarea / Classroom', 'ID entrega', 'Fecha y hora de guardado', 'Fecha última actualización', 'Fuente', 'Estado de validación', 'ID origen'];
var COLUMNAS_SYS_INSTANCIA_ = ['Clave', 'Valor'];
var COLUMNAS_SYS_TAREAS_ = ['ID operación', 'ID tarea', 'Ciclo', 'ID clase Classroom', 'Título', 'Descripción', 'ID plantilla', 'Hoja inicial', 'Hoja final', 'Fecha límite', 'Estado', 'Fecha registro', 'Simulación'];
var COLUMNAS_CFG_PARAMETROS_ = ['Código', 'Valor', 'Tipo', 'Grupo', 'Caso de uso', 'Descripción', 'Editable'];
var COLUMNAS_CFG_CATALOGOS_ = ['Catálogo', 'ID', 'Descripción', 'Extra (JSON)'];
var CLAVES_SYS_INSTANCIA_ = ['VERSION_ESTRUCTURA', 'ID_CARPETA', 'ID_REGISTRO', 'ID_CARPETA_PLANTILLAS', 'ID_CARPETA_CONSOLIDADOS', 'FECHA_CREACION'];
var HOJAS_CON_ACTIVIDADES_ = ['R - Proyectos internos', 'R - Semilleros', 'R - Grupo Investigación'];

// Encabezados de una tabla de destino (DB - … o ACT - …) que superan el preflight
// de RegistroRecoleccion.gs: clave + columnas de negocio (slice(3, -3) del contrato)
// + metadatos que el recolector escribe.
function encabezadosDestinoInstancia_(clave, columnasContrato, desdeNegocio, hastaNegocio) {
  return [clave].concat(columnasContrato.slice(desdeNegocio, hastaNegocio), COLUMNAS_META_DESTINO_);
}

// Devuelve { bd: [...], registro: [...] }. Cada elemento:
// { nombre, columnas, filas?, enums?, oculta?, texto?, ocultarColumnas? }
function pestanasRequeridasInstancia_() {
  var bd = [], registro = [];
  ESQUEMA_REGISTRO.captura.forEach(function(s) {
    bd.push({ nombre: s.destino, columnas: encabezadosDestinoInstancia_('ID', s.columnas, 3, -3) });
  });
  var actividades = ESQUEMA_REGISTRO.auxiliares.find(function(a) { return a.title === 'R - Actividades'; });
  HOJAS_CON_ACTIVIDADES_.forEach(function(nombre) {
    bd.push({ nombre: nombre.replace(/^R - /, 'ACT - '), columnas: ['ID actividad', 'ID registro'].concat(actividades.columns.slice(3), COLUMNAS_META_DESTINO_) });
  });
  ESQUEMA_REGISTRO.tablasSistema.forEach(function(t) {
    bd.push({ nombre: t.title, columnas: t.columns, filas: t.rows, enums: t.enums });
  });
  bd.push({ nombre: 'CFG - Parámetros', columnas: COLUMNAS_CFG_PARAMETROS_, filas: filasParametrosInstancia_(), texto: true });
  bd.push({ nombre: 'CFG - Catálogos', columnas: COLUMNAS_CFG_CATALOGOS_, filas: filasCatalogosInstancia_(), texto: true });
  bd.push({ nombre: 'SYS - Instancia', columnas: COLUMNAS_SYS_INSTANCIA_, oculta: true, texto: true });
  bd.push({ nombre: 'SYS - Tareas', columnas: COLUMNAS_SYS_TAREAS_, oculta: true, texto: true });

  registro.push({ nombre: 'LEER PRIMERO', columnas: ['Instrucciones'], filas: [
    ['Complete solo las pestañas «R - …» que le hayan asignado, a partir de la segunda fila.'],
    ['No cambie los encabezados ni las columnas ocultas, y no añada columnas.']
  ] });
  ESQUEMA_REGISTRO.auxiliares.forEach(function(a) {
    if (a.title === 'SYS - Contexto') registro.push({ nombre: a.title, columnas: a.columns, filas: a.rows, oculta: true });
  });
  ESQUEMA_REGISTRO.captura.forEach(function(s) {
    registro.push({ nombre: s.hoja, columnas: s.columnas, ocultarColumnas: s.hoja === 'R - Base' ? 0 : 3 });
  });
  ['R - Participantes', 'R - Actividades'].forEach(function(nombre) {
    var a = ESQUEMA_REGISTRO.auxiliares.find(function(x) { return x.title === nombre; });
    registro.push({ nombre: nombre, columnas: a.columns, enums: a.enums, ocultarColumnas: 1 });
  });
  return { bd: bd, registro: registro };
}

function filasParametrosInstancia_() {
  return [['CICLO_VIGENTE', '2026-II', 'CICLO', 'Ciclo académico', 'CU-002 y CU-005',
    'Ciclo académico actual. La aplicación lo selecciona al ingresar; debe coincidir con un ID del catálogo ciclosAcademicos.', 'Sí']];
}

// Valores copiados de ServicioCatalogos.java.
function filasCatalogosInstancia_() {
  var filas = [];
  function agregar(catalogo, id, descripcion, extra) { filas.push([catalogo, id, descripcion, extra ? JSON.stringify(extra) : '']); }
  [['FAC-ING', 'Facultad de Ingeniería', 'FING'], ['FAC-CEM', 'Facultad de Ciencias Empresariales', 'FCEM'], ['FAC-ARQ', 'Facultad de Arquitectura', 'FARQ'],
    ['FAC-DER', 'Facultad de Derecho', 'FDER'], ['FAC-CSH', 'Facultad de Ciencias Sociales y Humanidades', 'FCSH']
  ].forEach(function(f) { agregar('facultades', f[0], f[1], { siglas: f[2] }); });
  [['CAR-SIS', 'Ingeniería de Sistemas', 'FAC-ING'], ['CAR-SOF', 'Ingeniería de Software', 'FAC-ING'], ['CAR-IND', 'Ingeniería Industrial', 'FAC-ING'],
    ['CAR-AMB', 'Ingeniería Ambiental', 'FAC-ING'], ['CAR-ICO', 'Ingeniería Comercial', 'FAC-CEM'], ['CAR-ANI', 'Administración y Negocios Internacionales', 'FAC-CEM'],
    ['CAR-ARQ', 'Arquitectura y Urbanismo', 'FAC-ARQ'], ['CAR-DER', 'Derecho', 'FAC-DER'], ['CAR-PSI', 'Psicología', 'FAC-CSH'],
    ['CAR-CCO', 'Ciencias de la Comunicación', 'FAC-CSH']
  ].forEach(function(c) { agregar('carreras', c[0], c[1], { idFacultad: c[2] }); });
  [['PLA-SIS-2020', 'Plan 2020 · Ingeniería de Sistemas', 'CAR-SIS', 2020, 220, false], ['PLA-SIS-2024', 'Plan 2024 · Ingeniería de Sistemas', 'CAR-SIS', 2024, 220, true],
    ['PLA-SOF-2024', 'Plan 2024 · Ingeniería de Software', 'CAR-SOF', 2024, 220, true], ['PLA-IND-2024', 'Plan 2024 · Ingeniería Industrial', 'CAR-IND', 2024, 220, true],
    ['PLA-AMB-2024', 'Plan 2024 · Ingeniería Ambiental', 'CAR-AMB', 2024, 220, true], ['PLA-ICO-2024', 'Plan 2024 · Ingeniería Comercial', 'CAR-ICO', 2024, 210, true],
    ['PLA-ANI-2024', 'Plan 2024 · Administración y Negocios Internacionales', 'CAR-ANI', 2024, 210, true], ['PLA-ARQ-2022', 'Plan 2022 · Arquitectura y Urbanismo', 'CAR-ARQ', 2022, 240, true],
    ['PLA-DER-2022', 'Plan 2022 · Derecho', 'CAR-DER', 2022, 240, true], ['PLA-PSI-2024', 'Plan 2024 · Psicología', 'CAR-PSI', 2024, 220, true],
    ['PLA-CCO-2024', 'Plan 2024 · Ciencias de la Comunicación', 'CAR-CCO', 2024, 210, true]
  ].forEach(function(p) { agregar('planesEstudio', p[0], p[1], { idCarrera: p[2], anio: p[3], creditos: p[4], vigente: p[5] }); });
  [['LIN-01', 'Inteligencia Artificial y Ciencia de Datos', 'CAR-SIS'], ['LIN-02', 'Sistemas Distribuidos', 'CAR-SIS'], ['LIN-03', 'Ingeniería de Software', 'CAR-SIS'],
    ['LIN-04', 'Calidad y arquitectura de software', 'CAR-SOF'], ['LIN-05', 'Ingeniería de requisitos', 'CAR-SOF'], ['LIN-06', 'Optimización de procesos', 'CAR-IND'],
    ['LIN-07', 'Logística sostenible', 'CAR-IND'], ['LIN-08', 'Gestión Ambiental', 'CAR-AMB'], ['LIN-09', 'Recursos Hídricos', 'CAR-AMB'],
    ['LIN-10', 'Analítica comercial', 'CAR-ICO'], ['LIN-11', 'Comportamiento del consumidor', 'CAR-ICO'], ['LIN-12', 'Internacionalización empresarial', 'CAR-ANI'],
    ['LIN-13', 'Gestión estratégica', 'CAR-ANI'], ['LIN-14', 'Diseño urbano sostenible', 'CAR-ARQ'], ['LIN-15', 'Patrimonio y habitabilidad', 'CAR-ARQ'],
    ['LIN-16', 'Derechos fundamentales', 'CAR-DER'], ['LIN-17', 'Justicia y transformación digital', 'CAR-DER'], ['LIN-18', 'Salud mental comunitaria', 'CAR-PSI'],
    ['LIN-19', 'Psicología educativa', 'CAR-PSI'], ['LIN-20', 'Comunicación pública de la ciencia', 'CAR-CCO'], ['LIN-21', 'Narrativas digitales', 'CAR-CCO']
  ].forEach(function(l) { agregar('lineasInvestigacion', l[0], l[1], { idCarrera: l[2] }); });
  [['2026-II', 'Ciclo 2026-II', 'ACTIVO', '2026-08-17', '2026-12-31'], ['2026-I', 'Ciclo 2026-I', 'CERRADO', '2026-03-16', '2026-06-30'],
    ['2025-II', 'Ciclo 2025-II', 'CERRADO', '2025-08-18', '2025-12-31']
  ].forEach(function(c) { agregar('ciclosAcademicos', c[0], c[1], { estado: c[2], fechaInicio: c[3], fechaFin: c[4] }); });
  // CA9: clases de Classroom por ciclo (no es catálogo requerido).
  agregar('clasesClassroom', 'DEMO-CLS-2026-II', 'Investigadores 2026-II', { ciclo: '2026-II', estudiantes: ['Mariana Quispe', 'Jorge Ríos', 'Valeria Soto'] });
  agregar('clasesClassroom', 'DEMO-CLS-2026-I', 'Investigadores 2026-I', { ciclo: '2026-I', estudiantes: ['Ana Torres', 'Renzo Paredes'] });
  agregar('clasesClassroom', 'DEMO-CLS-2025-II', 'Investigadores 2025-II', { ciclo: '2025-II', estudiantes: ['Ana Torres', 'Renzo Paredes'] });
  [['categoriasDocente', [['CAT-PRI', 'Principal'], ['CAT-ASO', 'Asociado'], ['CAT-AUX', 'Auxiliar']]],
    ['dedicaciones', [['DED-DE', 'Dedicación Exclusiva'], ['DED-TC', 'Tiempo Completo'], ['DED-TP', 'Tiempo Parcial']]],
    ['nivelesRenacyt', [['REN-I', 'Nivel I'], ['REN-II', 'Nivel II'], ['REN-III', 'Nivel III'], ['REN-IV', 'Nivel IV'], ['REN-V', 'Nivel V'], ['REN-VI', 'Nivel VI'], ['REN-VII', 'Nivel VII'], ['REN-SC', 'Sin clasificación']]],
    ['tiposActividad', [['ACT-PUB', 'Publicación'], ['ACT-PRO', 'Proyecto de investigación'], ['ACT-EVE', 'Evento académico'], ['ACT-ENT', 'Entrega de seguimiento']]]
  ].forEach(function(g) { g[1].forEach(function(e) { agregar(g[0], e[0], e[1]); }); });
  return filas;
}

// Los valores que empiezan por = + - @ se prefijan con ' (CA11).
function textoCeldaInstancia_(valor) {
  return typeof valor === 'string' && /^[=+@-]/.test(valor) ? "'" + valor : valor;
}

// Encabezados de la fila 1 (como mucho n columnas, sin salir de la cuadrícula).
function encabezadosHojaInstancia_(hoja, n) {
  var columnas = Math.min(n, hoja.getMaxColumns());
  return hoja.getRange(1, 1, 1, columnas).getValues()[0].map(String);
}

function encabezadosCoinciden_(hoja, columnas) {
  var actuales = encabezadosHojaInstancia_(hoja, columnas.length);
  return actuales.length === columnas.length && actuales.every(function(v, i) { return v === columnas[i]; });
}

// Crea una pestaña con su encabezado y datos semilla en una sola escritura.
function crearPestanaInstancia_(libro, def) {
  var hoja = libro.insertSheet(def.nombre);
  var n = def.columnas.length;
  if (hoja.getMaxColumns() < n) hoja.insertColumnsAfter(hoja.getMaxColumns(), n - hoja.getMaxColumns());
  if (def.texto) hoja.getRange(1, 1, hoja.getMaxRows(), n).setNumberFormat('@');
  var filas = [def.columnas].concat((def.filas || []).map(function(f) { return def.texto ? f.map(textoCeldaInstancia_) : f; }));
  hoja.getRange(1, 1, filas.length, n).setValues(filas);
  hoja.getRange(1, 1, 1, n).setFontWeight('bold');
  hoja.setFrozenRows(1);
  Object.keys(def.enums || {}).forEach(function(columna) {
    var indice = def.columnas.indexOf(columna);
    if (indice === -1 || hoja.getMaxRows() < 2) return;
    var regla = SpreadsheetApp.newDataValidation().requireValueInList(def.enums[columna], true).setAllowInvalid(false).build();
    hoja.getRange(2, indice + 1, hoja.getMaxRows() - 1, 1).setDataValidation(regla);
  });
  if (def.ocultarColumnas) hoja.hideColumns(1, def.ocultarColumnas);
  if (def.oculta) hoja.hideSheet();
  return hoja;
}

// Crea solo las pestañas ausentes. Una pestaña existente (válida o con encabezados
// distintos) no se toca. Devuelve los nombres creados.
function sincronizarPestanasInstancia_(libro, defs) {
  var creadas = [];
  var inicial = libro.getSheets()[0];
  defs.forEach(function(def) {
    if (libro.getSheetByName(def.nombre)) return;
    crearPestanaInstancia_(libro, def);
    creadas.push(def.nombre);
  });
  // Solo el libro recién creado conserva la hoja vacía predeterminada.
  if (creadas.length === defs.length && inicial && inicial.getLastRow() === 0 && !defs.some(function(d) { return d.nombre === inicial.getName(); })) libro.deleteSheet(inicial);
  return creadas;
}

// Informa pestañas ausentes e inválidas; devuelve las hojas encontradas por nombre.
function revisarPestanasInstancia_(libro, defs, etiqueta, faltantes, invalidos) {
  var hojas = {};
  defs.forEach(function(def) {
    var hoja = libro.getSheetByName(def.nombre);
    if (!hoja) { faltantes.push('Pestaña ' + def.nombre + ' (' + etiqueta + ')'); return; }
    hojas[def.nombre] = hoja;
    if (!encabezadosCoinciden_(hoja, def.columnas)) invalidos.push('Pestaña ' + def.nombre + ' (' + etiqueta + '): los encabezados no coinciden con el esquema; corrígelos a mano');
  });
  return hojas;
}
// FIN: Estructura de una instancia
