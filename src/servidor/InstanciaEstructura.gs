// INICIO: Estructura de una instancia (pestañas requeridas y datos semilla)
// Única fuente de las pestañas de la raíz y del ciclo: la usan validarInstancia_, repararInstancia y abrirCiclo.
var COLUMNAS_META_DESTINO_ = ['ID investigador (registrante)', 'Ciclo académico', 'ID tarea / Classroom', 'ID entrega', 'Fecha y hora de guardado', 'Fecha última actualización', 'Fuente', 'Estado de validación', 'ID origen'];
var COLUMNAS_SYS_INSTANCIA_ = ['Clave', 'Valor'];
var COLUMNAS_SYS_TAREAS_ = ['ID operación', 'ID tarea', 'Ciclo', 'ID clase Classroom', 'Título', 'Descripción', 'ID plantilla', 'Hoja inicial', 'Hoja final', 'Fecha límite', 'Estado', 'Fecha registro', 'Enlace Classroom'];
var COLUMNAS_SYS_CLASES_ = ['ID clase Classroom', 'Nombre', 'Sección', 'Enlace', 'Estado', 'Fecha vínculo'];
var COLUMNAS_CFG_PARAMETROS_ = ['Código', 'Valor', 'Tipo', 'Grupo', 'Caso de uso', 'Descripción', 'Editable'];
// Parámetros que la app usa. Una instancia anterior sin estas filas los muestra con su valor predeterminado.
var PARAMETROS_PREDETERMINADOS_ = [
  ['HORA_ENTREGA', '23:59', 'HORA', 'Tareas', 'CU-002', 'Hora de entrega propuesta al crear una tarea (HH:MM, 24 horas).', 'Sí'],
  ['INSTRUCCIONES_TAREA', 'Completa las hojas asignadas de tu copia y pulsa Entregar en Classroom.', 'TEXTO', 'Tareas', 'CU-002', 'Instrucciones propuestas al crear una tarea.', 'Sí'],
  ['MAX_PLANTILLAS', '50', 'NUMERO', 'Plantillas', 'CU-003', 'Máximo de libros en la carpeta Plantillas del ciclo (1 a 200).', 'Sí']
];
var COLUMNAS_CFG_CATALOGOS_ = ['Catálogo', 'ID', 'Descripción', 'Extra (JSON)'];
var COLUMNAS_SYS_USUARIOS_ = ['Correo', 'Rol', 'Nombre', 'Activo'];
var COLUMNAS_SYS_CICLOS_ = ['ID ciclo', 'Nombre', 'Estado', 'Fecha inicio', 'Fecha fin', 'ID carpeta', 'ID base de datos', 'ID registro', 'ID carpeta plantillas', 'ID carpeta consolidados', 'Versión esquema', 'Fecha apertura', 'Fecha cierre'];
var CLAVES_SYS_INSTANCIA_ = ['VERSION_ESTRUCTURA', 'ID_CARPETA', 'ID_ESQUEMA', 'ID_CARPETA_CICLOS', 'FECHA_CREACION'];
var CLAVES_SYS_CICLO_ = ['ID_CARPETA_INSTANCIA', 'ID_CICLO', 'VERSION_ESQUEMA'];
var HOJAS_CON_ACTIVIDADES_ = ['R - Proyectos internos', 'R - Semilleros', 'R - Grupo Investigación'];

// Encabezados de una tabla de destino (DB - … o ACT - …) que superan el preflight
// de RegistroRecoleccion.gs: clave + columnas de negocio (slice(3, -3) del contrato)
// + metadatos que el recolector escribe.
function encabezadosDestinoInstancia_(clave, columnasContrato, desdeNegocio, hastaNegocio) {
  return [clave].concat(columnasContrato.slice(desdeNegocio, hastaNegocio), COLUMNAS_META_DESTINO_);
}

// Libro Empiria_Instancia de la raíz (CA7). SYS - Usuarios se siembra solo al crear la raíz.
function pestanasRaizInstancia_() {
  return [
    { nombre: 'CFG - Parámetros', columnas: COLUMNAS_CFG_PARAMETROS_, filas: PARAMETROS_PREDETERMINADOS_, texto: true },
    { nombre: 'CFG - Catálogos', columnas: COLUMNAS_CFG_CATALOGOS_, filas: filasCatalogosInstancia_(), texto: true },
    { nombre: 'SYS - Instancia', columnas: COLUMNAS_SYS_INSTANCIA_, oculta: true, texto: true },
    { nombre: 'SYS - Usuarios', columnas: COLUMNAS_SYS_USUARIOS_, oculta: true, texto: true },
    { nombre: 'SYS - Ciclos', columnas: COLUMNAS_SYS_CICLOS_, oculta: true, texto: true }
  ];
}

// Libros de un ciclo (CA8). `esquema` es el esquema expandido (expandirEsquema_; por defecto el
// predeterminado) y `descripciones`, { idCatalogo: [descripciones] } de CFG - Catálogos (CA6).
// Devuelve { bd: [...], registro: [...] }. Cada elemento:
// { nombre, columnas, filas?, enums?, oculta?, texto?, exacta?, ocultarColumnas?, atributos?, catalogos? }
function pestanasCicloInstancia_(esquema, descripciones) {
  esquema = esquema || esquemaPredeterminadoExpandido_();
  var bd = [], registro = [];
  esquema.captura.forEach(function(s) {
    bd.push({ nombre: s.destino, columnas: encabezadosDestinoInstancia_('ID', s.columnas, 3, -3) });
  });
  var actividades = esquema.auxiliares.find(function(a) { return a.title === 'R - Actividades'; });
  var capturas = esquema.captura.map(function(s) { return s.hoja; });
  HOJAS_CON_ACTIVIDADES_.filter(function(nombre) { return capturas.indexOf(nombre) !== -1; }).forEach(function(nombre) {
    bd.push({ nombre: nombre.replace(/^R - /, 'ACT - '), columnas: ['ID actividad', 'ID registro'].concat(actividades.columns.slice(3), COLUMNAS_META_DESTINO_) });
  });
  esquema.tablasSistema.forEach(function(t) {
    bd.push({ nombre: t.title, columnas: t.columns, filas: t.rows, enums: t.enums });
  });
  bd.push({ nombre: 'SYS - Tareas', columnas: COLUMNAS_SYS_TAREAS_, oculta: true, texto: true });
  bd.push({ nombre: 'SYS - Clases', columnas: COLUMNAS_SYS_CLASES_, oculta: true, texto: true });
  bd.push({ nombre: 'SYS - Ciclo', columnas: COLUMNAS_SYS_INSTANCIA_, oculta: true, texto: true });

  registro.push({ nombre: 'LEER PRIMERO', columnas: ['Instrucciones'], filas: [
    ['Complete solo las pestañas «R - …» que le hayan asignado, a partir de la segunda fila.'],
    ['No cambie los encabezados ni las columnas ocultas, y no añada columnas.'],
    ['No renombre ni borre pestañas. Use las listas desplegables y pase el cursor por el encabezado para ver qué se espera; los encabezados amarillos son obligatorios.'],
    ['En Participantes y Actividades, elija por su nombre un registro que ya haya escrito en su sección.']
  ] });
  esquema.auxiliares.forEach(function(a) {
    if (a.title !== 'SYS - Contexto') return;
    var filas = a.rows.map(function(f) { return f[0] === 'Versión de esquema' ? [f[0], String(esquema.version), f[2]] : f; });
    registro.push({ nombre: a.title, columnas: a.columns, filas: filas, oculta: true });
  });
  esquema.captura.forEach(function(s) {
    registro.push({ nombre: s.hoja, columnas: s.columnas, exacta: true, ocultarColumnas: s.hoja === 'R - Base' ? 0 : 3, atributos: s.atributos, catalogos: descripciones || {} });
  });
  ['R - Participantes', 'R - Actividades'].forEach(function(nombre) {
    var a = esquema.auxiliares.find(function(x) { return x.title === nombre; });
    registro.push({ nombre: nombre, columnas: a.columns, enums: a.enums, exacta: true, ocultarColumnas: 1 });
  });
  return { bd: bd, registro: registro };
}

// CFG - Catálogos -> { ids: [idCatalogo], descripciones: { idCatalogo: [descripciones] } }.
// Un catálogo «existe» si tiene al menos una fila (CA4).
function catalogosHojaInstancia_(hoja) {
  var r = { ids: [], descripciones: {} };
  if (!hoja) return r;
  leerTablaInstancia_(hoja, COLUMNAS_CFG_CATALOGOS_).filas.forEach(function(f) {
    var catalogo = leerTextoCeldaInstancia_(f['Catálogo']);
    if (!catalogo) return;
    if (!r.descripciones[catalogo]) { r.descripciones[catalogo] = []; r.ids.push(catalogo); }
    r.descripciones[catalogo].push(leerTextoCeldaInstancia_(f['Descripción']));
  });
  return r;
}

// Catálogos reales de la raíz (CA7). Sin ciclosAcademicos (los ciclos viven en SYS - Ciclos)
// ni clases de Classroom (viven en SYS - Clases de cada ciclo).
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

// Encabezados de la fila 1 hasta la última columna con datos.
function encabezadosHojaInstancia_(hoja) {
  var n = hoja.getLastColumn();
  return n < 1 ? [] : hoja.getRange(1, 1, 1, n).getValues()[0].map(String);
}

// CA10: la pestaña contiene cada columna requerida exactamente una vez, en cualquier orden.
function encabezadosCoinciden_(hoja, columnas) {
  var actuales = encabezadosHojaInstancia_(hoja);
  return columnas.every(function(c) { var i = actuales.indexOf(c); return i !== -1 && actuales.lastIndexOf(c) === i; });
}

// Las R - … de Empiria_Registro se leen por posición: coincidencia exacta y en orden.
function encabezadosExactos_(hoja, columnas) {
  var actuales = encabezadosHojaInstancia_(hoja);
  return actuales.length === columnas.length && actuales.every(function(v, i) { return v === columnas[i]; });
}

// Lee una tabla por nombre de columna, sin depender del orden (CA10). Devuelve
// { hoja, encabezados, filas: [{ _fila, <columna>: valor }] } sin las filas vacías.
// Una columna de `columnas` ausente se lee vacía.
function leerTablaInstancia_(hoja, columnas) {
  var encabezados = encabezadosHojaInstancia_(hoja);
  var ultima = hoja.getLastRow();
  var valores = ultima < 2 || !encabezados.length ? [] : hoja.getRange(2, 1, ultima - 1, encabezados.length).getValues();
  var filas = [];
  valores.forEach(function(v, i) {
    if (!v.some(function(c) { return c !== '' && c != null; })) return;
    var o = { _fila: i + 2 };
    columnas.forEach(function(c) { var j = encabezados.indexOf(c); o[c] = j === -1 ? '' : v[j]; });
    filas.push(o);
  });
  return { hoja: hoja, encabezados: encabezados, filas: filas };
}

// Añade una fila { columna: valor } al final, cada valor bajo su encabezado (texto protegido).
function escribirFilaTablaInstancia_(tabla, objeto) {
  var fila = tabla.encabezados.map(function(c) { return textoCeldaInstancia_(objeto[c] == null ? '' : objeto[c]); });
  var destino = tabla.hoja.getLastRow() + 1;
  tabla.hoja.getRange(destino, 1, 1, fila.length).setValues([fila]);
  return destino;
}

// Escribe `valor` en la columna `columna` de la fila `fila` si es distinto. Devuelve si escribió.
function escribirCeldaTablaInstancia_(tabla, fila, columna, valor) {
  var j = tabla.encabezados.indexOf(columna);
  if (j === -1) return false;
  var celda = tabla.hoja.getRange(fila, j + 1);
  if (String(celda.getValues()[0][0]) === String(valor)) return false;
  celda.setNumberFormat('@').setValue(textoCeldaInstancia_(valor));
  return true;
}

// Pares Clave/Valor de una pestaña SYS - Instancia o SYS - Ciclo.
function leerClaveValorInstancia_(hoja) {
  var datos = {};
  leerTablaInstancia_(hoja, COLUMNAS_SYS_INSTANCIA_).filas.forEach(function(f) {
    if (f.Clave !== '') datos[String(f.Clave)] = leerTextoCeldaInstancia_(f.Valor);
  });
  return datos;
}

// Añade las claves ausentes y actualiza las que cambian. Las de `fijas` solo se escriben si están vacías.
function sincronizarClaveValorInstancia_(hoja, claves, deseados, fijas) {
  if (!hoja || !encabezadosCoinciden_(hoja, COLUMNAS_SYS_INSTANCIA_)) return;
  var tabla = leerTablaInstancia_(hoja, COLUMNAS_SYS_INSTANCIA_);
  claves.forEach(function(clave) {
    var deseado = String(deseados[clave] == null ? '' : deseados[clave]);
    var fila = tabla.filas.find(function(f) { return String(f.Clave) === clave; });
    if (!fila) { escribirFilaTablaInstancia_(tabla, { Clave: clave, Valor: deseado }); return; }
    var actual = leerTextoCeldaInstancia_(fila.Valor);
    if (deseado && actual !== deseado && (!actual || fijas.indexOf(clave) === -1)) escribirCeldaTablaInstancia_(tabla, fila._fila, 'Valor', deseado);
  });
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
  if (def.atributos) aplicarAtributosColumnasInstancia_(hoja, def);
  if (def.oculta) hoja.hideSheet();
  return hoja;
}

// CA6: oculta, catálogo, fecha, número y texto plano de las columnas de negocio de una R - …
// (`obligatoria` solo se guarda en el esquema; la aplicará la recolección).
function aplicarAtributosColumnasInstancia_(hoja, def) {
  var filas = hoja.getMaxRows() - 1;
  def.atributos.forEach(function(a, i) {
    if (!a || filas < 1) return;
    var rango = hoja.getRange(2, i + 1, filas, 1);
    var regla = null;
    if (a.catalogo) regla = SpreadsheetApp.newDataValidation().requireValueInList((def.catalogos || {})[a.catalogo] || [], true).setAllowInvalid(false).build();
    else if (a.tipo === 'fecha') regla = SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).build();
    else if (a.tipo === 'numero') regla = SpreadsheetApp.newDataValidation().requireNumberBetween(-Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER).setAllowInvalid(false).build();
    else rango.setNumberFormat('@');
    if (regla) rango.setDataValidation(regla);
    if (a.oculta) hoja.hideColumns(i + 1, 1);
  });
}

// Solo el libro recién creado conserva la hoja vacía predeterminada: se borra.
function borrarHojaInicialInstancia_(libro, inicial, defs) {
  if (inicial && libro.getSheets().length > 1 && inicial.getLastRow() === 0 && !defs.some(function(d) { return d.nombre === inicial.getName(); })) libro.deleteSheet(inicial);
}

// CA11: crea las pestañas ausentes y añade al final las columnas requeridas que falten,
// sin borrar, renombrar ni reordenar nada. Devuelve { creadas, columnasAnadidas }.
function sincronizarPestanasInstancia_(libro, defs) {
  var cambios = { creadas: [], columnasAnadidas: [] };
  var inicial = libro.getSheets()[0];
  defs.forEach(function(def) {
    var hoja = libro.getSheetByName(def.nombre);
    if (!hoja) { crearPestanaInstancia_(libro, def); cambios.creadas.push(def.nombre); return; }
    var actuales = encabezadosHojaInstancia_(hoja);
    var faltan = def.columnas.filter(function(c) { return actuales.indexOf(c) === -1; });
    if (!faltan.length) return;
    var desde = actuales.length + 1;
    if (hoja.getMaxColumns() < actuales.length + faltan.length) hoja.insertColumnsAfter(hoja.getMaxColumns(), actuales.length + faltan.length - hoja.getMaxColumns());
    if (def.texto) hoja.getRange(1, desde, hoja.getMaxRows(), faltan.length).setNumberFormat('@');
    hoja.getRange(1, desde, 1, faltan.length).setValues([faltan]);
    faltan.forEach(function(c) { cambios.columnasAnadidas.push(def.nombre + ': ' + c); });
  });
  if (cambios.creadas.length === defs.length) borrarHojaInicialInstancia_(libro, inicial, defs);
  return cambios;
}

// CA11: Empiria_Registro es una plantilla sin datos. Se crean las pestañas fijas que falten,
// se borran las R - … que ya no están en el esquema y se vuelven a crear todas las R - ….
// Devuelve los nombres de las pestañas que no existían.
function regenerarRegistroInstancia_(libro, defs, version) {
  var nombres = defs.map(function(d) { return d.nombre; });
  // Por ID: la primera pestaña puede ser una R - … que se borra y se recrea abajo.
  var idInicial = libro.getSheets()[0].getSheetId();
  var creadas = [];
  defs.forEach(function(def) {
    if (def.exacta || libro.getSheetByName(def.nombre)) return;
    crearPestanaInstancia_(libro, def);
    creadas.push(def.nombre);
  });
  libro.getSheets().forEach(function(h) {
    if (/^R - /.test(h.getName()) && nombres.indexOf(h.getName()) === -1) libro.deleteSheet(h);
  });
  defs.forEach(function(def) {
    if (!def.exacta) return;
    var hoja = libro.getSheetByName(def.nombre);
    if (hoja) libro.deleteSheet(hoja); else creadas.push(def.nombre);
    crearPestanaInstancia_(libro, def);
  });
  var contexto = libro.getSheetByName('SYS - Contexto');
  if (contexto) {
    var tabla = leerTablaInstancia_(contexto, ['Campo', 'Valor']);
    var fila = tabla.filas.find(function(f) { return f.Campo === 'Versión de esquema'; });
    if (fila) escribirCeldaTablaInstancia_(tabla, fila._fila, 'Valor', String(version));
  }
  var inicial = libro.getSheets().filter(function(h) { return h.getSheetId() === idInicial; })[0];
  borrarHojaInicialInstancia_(libro, inicial, defs);
  return creadas;
}

// Revisa las pestañas de un libro. Columnas ausentes -> faltantes (se reparan); repetidas -> invalidos;
// columnas de más -> avisos (huérfanas). Con `exacta`, cualquier diferencia es reparable (CA10).
// Devuelve las hojas encontradas por nombre.
function revisarPestanasInstancia_(libro, defs, etiqueta, faltantes, invalidos, avisos) {
  var hojas = {};
  defs.forEach(function(def) {
    var hoja = libro.getSheetByName(def.nombre);
    var donde = 'Pestaña ' + def.nombre + ' (' + etiqueta + ')';
    if (!hoja) { faltantes.push(donde); return; }
    hojas[def.nombre] = hoja;
    if (def.exacta) {
      if (!encabezadosExactos_(hoja, def.columnas)) faltantes.push(donde + ': los encabezados no coinciden con el esquema');
      return;
    }
    var actuales = encabezadosHojaInstancia_(hoja);
    def.columnas.forEach(function(c) {
      var i = actuales.indexOf(c);
      if (i === -1) faltantes.push(donde + ': falta la columna «' + c + '»');
      else if (actuales.lastIndexOf(c) !== i) invalidos.push(donde + ': la columna «' + c + '» está repetida; corrígela a mano');
    });
    actuales.forEach(function(c) { if (c && def.columnas.indexOf(c) === -1) avisos.push(donde + ': columna huérfana «' + c + '»'); });
  });
  return hojas;
}
// FIN: Estructura de una instancia
