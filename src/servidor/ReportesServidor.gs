// INICIO: Consulta y validación de datos para reportes
// CU-005 real: lee las tablas DB - … y SYS - … de la instancia (docs/MAPEO_SHEETS_CU005.md).
// FA-012: ESTRUCTURA: pestaña ausente o encabezados alterados. FA-013: REPOSITORIO: fallo de acceso.
function obtenerDatosReportes(instancia, ciclo) {
  var abierta = abrirInstanciaCiclo_(instancia, ciclo);
  var investigadores = leerInvestigadoresInstancia_(abierta);
  return { investigadores: investigadores };
}

// Contribuciones de DB - … → colección del contrato. `campos` lleva contrato: columna
// (o lista de columnas, la primera con valor); `numeros` y `fechas` se normalizan.
var TABLAS_REPORTE_ = {
  'DB - Journal': { coleccion: 'publicaciones', fijos: { tipo: 'Journal' }, ranking: 'CUARTIL',
    campos: { titulo: 'TÍTULO DEL ARTÍCULO', evento: 'NOMBRE DEL JOURNAL/REVISTAS', linea: 'LINEA DE INVESTIGACIÓN', indexacion: 'INDEXACIÓN', cuartil: 'CUARTIL', estado: 'ESTADO', pais: 'PAÍS', ciudad: 'CIUDAD', urlPublicacion: 'LINK JOURNAL/REVISTA', urlEvidencia: ['LINK EVIDENCIA DOCUMENTO', 'LINK EVIDENCIA IMAGEN'] },
    numeros: { hIndex: 'H-INDEX', jif: 'JIF - Journal Impact Factor', jci: 'JCI - Journla Citation Indicator' }, fechas: { fecha: 'FECHA DE PUBLICACIÓN' } },
  'DB - Revistas (editor)': { coleccion: 'publicaciones', fijos: { tipo: 'Editor' }, ranking: 'CUARTIL',
    campos: { titulo: 'NOMBRE DE LA REVISTA', indexacion: 'INDEXACIÓN', cuartil: 'CUARTIL', estado: 'ESTADO', pais: 'PAÍS', ciudad: 'CIUDAD', urlPublicacion: 'LINK JOURNAL/REVISTA', urlEvidencia: ['LINK EVIDENCIA DOCUMENTO', 'LINK EVIDENCIA IMAGEN'] },
    numeros: { hIndex: 'H-INDEX', jif: 'JIF - Journal Impact Factor', jci: 'JCI - Journla Citation Indicator' }, fechas: {} },
  'DB - Conferencia': { coleccion: 'publicaciones', fijos: { tipo: 'Conferencia' }, ranking: 'RANKING',
    campos: { titulo: 'TÍTULO DEL ARTÍCULO', evento: 'NOMBRE DEL EVENTO', linea: 'LINEA DE INVESTIGACIÓN', indexacion: 'INDEXACIÓN', rankingConferencia: 'RANKING', estado: 'ESTADO', pais: 'PAÍS', ciudad: 'CIUDAD', urlPublicacion: 'LINK EVENTO', urlEvidencia: ['LINK EVIDENCIA DOCUMENTO', 'LINK EVIDENCIA IMAGEN'] },
    numeros: { hIndex: 'H-INDEX' }, fechas: { fecha: 'FECHA DE PUBLICACIÓN' } },
  'DB - Otras publicaciones': { coleccion: 'publicaciones', fijos: { tipo: 'Otro' },
    campos: { titulo: 'Título publicación', subtipo: 'Tipo', estado: 'Estado', rol: 'Rol', evento: 'Editorial', urlEvidencia: 'Link de evidencia' }, numeros: {}, fechas: {} },
  'DB - Proyectos internos': { coleccion: 'proyectos', fijos: { tipo: 'Interno' }, campos: CAMPOS_PROYECTO_(), numeros: { presupuesto: 'Presupuesto total', ejecutado: 'Presupuesto ejecutado' }, fechas: { fechaInicio: 'Fecha inicio', fechaFin: 'Fecha fin' }, fechaPrincipal: 'fechaInicio' },
  'DB - Proyectos externos': { coleccion: 'proyectos', fijos: { tipo: 'Externo' }, campos: Object.assign(CAMPOS_PROYECTO_(), { financiador: 'Entidad que financia' }), numeros: { presupuesto: 'Presupuesto total', ejecutado: 'Presupuesto ejecutado' }, fechas: { fechaInicio: 'Fecha inicio', fechaFin: 'Fecha fin' }, fechaPrincipal: 'fechaInicio' },
  'DB - Eventos académicos': { coleccion: 'eventos', fijos: {}, campos: { titulo: 'NOMBRE DEL EVENTO', tipo: 'TIPO DE EVENTO', modalidad: 'MODALIDAD', estado: 'ESTADO', rol: 'ROL', pais: 'PAÍS', ciudad: 'CIUDAD', urlEvento: 'LINK EVENTO', urlEvidencia: ['LINK EVIDENCIA DOCUMENTO', 'LINK EVIDENCIA IMAGEN'] }, numeros: {}, fechas: { fecha: 'FECHA' } }
};
function CAMPOS_PROYECTO_() {
  return { codigo: 'N° proyecto', tipoProyecto: 'Tipo de Proyecto', titulo: 'Título del proyecto', descripcion: 'Objetivo General', objetivos: 'Objetivos específicos', linea: 'Línea de investigación', area: 'Área Temática ODCE', estado: 'Estado del proyecto', recursosHumanos: 'Recursos humanos', resultados: 'Resultados', urlEvidencia: 'link del proyecto' };
}
var DIAS_REPORTE_ = [['Disponibilidad lunes', 'L'], ['Disponibilidad martes', 'Ma'], ['Disponibilidad miércoles', 'Mi'], ['Disponibilidad jueves', 'J'], ['Disponibilidad viernes', 'V']];

function textoReporte_(v) {
  if (v == null) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : fechaReporte_(v);
  return String(v).trim();
}
function fechaReporte_(d) {
  function dos(n) { return (n < 10 ? '0' : '') + n; }
  return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
}
// Ausente o no numérico → null (nunca 0).
function numeroReporte_(v) {
  if (v === '' || v == null || typeof v === 'boolean') return null;
  var n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return isFinite(n) ? n : null;
}
function cicloReporte_(v) {
  var t = textoReporte_(v);
  return /^20\d{2}-(I|II)$/.test(t) ? 'Ciclo ' + t : t;
}
function primerValorReporte_(fila, columnas) {
  var lista = Array.isArray(columnas) ? columnas : [columnas];
  for (var i = 0; i < lista.length; i++) { var t = textoReporte_(fila[lista[i]]); if (t) return t; }
  return '';
}

// Lee una pestaña con un solo getValues y la devuelve como filas { encabezado: valor }, por nombre de columna.
// CA15: una DB - … que el esquema no define (o que falta en el libro) se omite, salvo DB - Reg. Investigador;
// de las DB - … solo la columna técnica ID es obligatoria (las de negocio ausentes se leen vacías);
// las SYS - … exigen todas sus columnas.
function leerFilasInstancia_(libro, def, nombre) {
  var opcional = /^DB - /.test(nombre) && nombre !== 'DB - Reg. Investigador';
  if (!def && opcional) return [];
  if (!def) throw new Error('ESTRUCTURA: el esquema no define la pestaña ' + nombre + '.');
  var hoja = libro.getSheetByName(nombre);
  if (!hoja) {
    if (opcional) return [];
    throw new Error('ESTRUCTURA: falta la pestaña ' + nombre + '.');
  }
  // Una sola lectura por pestaña (encabezados y filas): cada llamada a Sheets cuesta.
  var valores;
  try { valores = hoja.getDataRange().getValues(); }
  catch (e) { throw new Error('REPOSITORIO: no se pudo leer ' + nombre + '.', { cause: e }); }
  var encabezados = (valores[0] || []).map(String);
  while (encabezados.length && encabezados[encabezados.length - 1] === '') encabezados.pop();
  var requeridas = /^DB - /.test(nombre) ? ['ID'] : def.columnas;
  var coinciden = requeridas.every(function(c) { var i = encabezados.indexOf(c); return i !== -1 && encabezados.lastIndexOf(c) === i; });
  if (!coinciden) throw new Error('ESTRUCTURA: los encabezados de ' + nombre + ' no coinciden con el esquema.');
  var indices = def.columnas.map(function(c) { return encabezados.indexOf(c); });
  var filas = [];
  for (var i = 1; i < valores.length; i++) {
    var v = valores[i].slice(0, encabezados.length);
    if (!v.some(function(c) { return c !== '' && c != null; })) continue;
    var o = { _fila: i + 1 };
    def.columnas.forEach(function(c, k) { o[c] = indices[k] === -1 ? '' : v[indices[k]]; });
    filas.push(o);
  }
  return filas;
}

function contribucionReporte_(def, fila, id, origen) {
  var item = { id: id };
  Object.keys(def.fijos).forEach(function(k) { item[k] = def.fijos[k]; });
  Object.keys(def.campos).forEach(function(k) { item[k] = primerValorReporte_(fila, def.campos[k]); });
  Object.keys(def.numeros).forEach(function(k) { item[k] = numeroReporte_(fila[def.numeros[k]]); });
  Object.keys(def.fechas).forEach(function(k) { item[k] = textoReporte_(fila[def.fechas[k]]); });
  var principal = def.fechaPrincipal ? item[def.fechaPrincipal] : item.fecha;
  item.fecha = principal || textoReporte_(origen['Fecha académica']);
  item.ciclo = cicloReporte_(origen['Ciclo de contribución']);
  if (def.ranking) item.ranking = textoReporte_(fila[def.ranking]);
  if (item.pais !== undefined) item.lugar = [item.ciudad, item.pais].filter(Boolean).join(', ');
  return item;
}

// CA15/CA16: arma los investigadores desde la BD de la instancia. La persona se une a
// sus filas por SYS - Orígenes (ID investigador Empiria + Tabla destino + ID registro
// destino); se omite lo dado de baja (SYS - Bajas Aprobada → ID origen).
function leerInvestigadoresInstancia_(abierta) {
  var libro;
  try { libro = SpreadsheetApp.openById(abierta.ids.bd); }
  catch (e) { olvidarInstancia_(abierta.id); throw new Error('REPOSITORIO: no se pudo abrir la base de datos de la instancia.', { cause: e }); }
  var defs = {};
  pestanasCicloInstancia_(expandirEsquema_(esquemaInstancia_(abierta))).bd.forEach(function(d) { defs[d.nombre] = d; });
  function leer(nombre) { return leerFilasInstancia_(libro, defs[nombre], nombre); }

  var personas = {};
  leer('SYS - Personas').forEach(function(f) { personas[textoReporte_(f['ID investigador Empiria'])] = textoReporte_(f['Nombre de presentación']); });
  var dadosDeBaja = {};
  leer('SYS - Bajas').forEach(function(f) { if (textoReporte_(f['Estado']) === 'Aprobada') dadosDeBaja[textoReporte_(f['ID origen'])] = true; });
  var duenos = {}, conFicha = {}, aportantes = [];
  leer('SYS - Orígenes').forEach(function(f) {
    var persona = textoReporte_(f['ID investigador Empiria']);
    if (textoReporte_(f['Tabla destino']) === 'DB - Reg. Investigador') conFicha[persona] = true;
    if (dadosDeBaja[textoReporte_(f['ID origen'])]) return;
    duenos[textoReporte_(f['Tabla destino']) + '|' + textoReporte_(f['ID registro destino'])] = f;
    aportantes.push(persona);
  });

  var porPersona = {}, orden = [];
  leer('DB - Reg. Investigador').forEach(function(f) {
    var origenFicha = duenos['DB - Reg. Investigador|' + textoReporte_(f['ID'])];
    var persona = origenFicha && textoReporte_(origenFicha['ID investigador Empiria']);
    if (!persona) return;
    var nombre = [textoReporte_(f['Nombres']), textoReporte_(f['Apellidos'])].filter(Boolean).join(' ') || personas[persona] || '';
    if (!nombre) return;
    var dias = DIAS_REPORTE_.filter(function(d) { return /^(s[ií]|x|1|true|disponible)$/i.test(textoReporte_(f[d[0]])); }).map(function(d) { return d[1]; });
    if (!porPersona[persona]) orden.push(persona);
    porPersona[persona] = {
      id: persona, nombre: nombre, correo: textoReporte_(f['Correo']), dedicacion: textoReporte_(f['Tipo de dedicación']),
      categoria: textoReporte_(f['Categoría']), carrera: textoReporte_(f['Carrera profesional']),
      renacytCodigo: textoReporte_(f['Código RENACYT']), renacytGrupo: textoReporte_(f['Grupo y nivel RENACYT']),
      renacytNivel: textoReporte_(f['Nivel clasificación RENACYT']), ctivitaeUrl: textoReporte_(f['CTIVITAE']),
      linea1: textoReporte_(f['Línea de investigación 1']), linea2: textoReporte_(f['Línea de investigación 2']),
      linea3: textoReporte_(f['Línea de investigación 3']), dias: dias,
      publicaciones: [], proyectos: [], eventos: [], entregas: [], grupos: [], semilleros: []
    };
  });
  // Quien aportó registros sin haber entregado nunca su ficha aparece con su nombre y el resto vacío.
  aportantes.forEach(function(persona) {
    if (porPersona[persona] || conFicha[persona] || !personas[persona]) return;
    orden.push(persona);
    porPersona[persona] = {
      id: persona, nombre: personas[persona], correo: '', dedicacion: '', categoria: '', carrera: '', renacytCodigo: '', renacytGrupo: '',
      renacytNivel: '', ctivitaeUrl: '', linea1: '', linea2: '', linea3: '', dias: [],
      publicaciones: [], proyectos: [], eventos: [], entregas: [], grupos: [], semilleros: []
    };
  });
  Object.keys(TABLAS_REPORTE_).forEach(function(nombre) {
    var def = TABLAS_REPORTE_[nombre];
    leer(nombre).forEach(function(f) {
      var id = textoReporte_(f['ID']);
      var origen = duenos[nombre + '|' + id];
      var inv = origen && porPersona[textoReporte_(origen['ID investigador Empiria'])];
      if (inv) inv[def.coleccion].push(contribucionReporte_(def, f, id, origen));
    });
  });
  // CA15: nombres de grupos y semilleros por origen, sin repetir.
  [['DB - Grupo Investigación', 'Nombre del grupo de investigación', 'grupos'], ['DB - Semilleros', 'Nombre del semillero', 'semilleros']].forEach(function(t) {
    leer(t[0]).forEach(function(f) {
      var origen = duenos[t[0] + '|' + textoReporte_(f['ID'])];
      var inv = origen && porPersona[textoReporte_(origen['ID investigador Empiria'])];
      var nombre = textoReporte_(f[t[1]]);
      if (inv && nombre && inv[t[2]].indexOf(nombre) < 0) inv[t[2]].push(nombre);
    });
  });
  // CA16: una entrega por asignación no cancelada; Completada si Classroom la entregó.
  var entregadas = {};
  leer('SYS - Entregas').forEach(function(f) {
    if (['TURNED_IN', 'RETURNED'].indexOf(textoReporte_(f['Estado Classroom'])) >= 0) entregadas[textoReporte_(f['ID tarea Classroom']) + '|' + textoReporte_(f['ID usuario Classroom'])] = true;
  });
  leer('SYS - Asignaciones').forEach(function(f) {
    var inv = porPersona[textoReporte_(f['ID investigador Empiria'])];
    if (!inv || textoReporte_(f['Estado asignación']) === 'Cancelada') return;
    inv.entregas.push({ id: textoReporte_(f['ID asignación']), ciclo: cicloReporte_(f['Ciclo de asignación']), fechaLimite: textoReporte_(f['Fecha límite']),
      estado: entregadas[textoReporte_(f['ID tarea Classroom']) + '|' + textoReporte_(f['ID usuario Classroom'])] ? 'Completada' : 'Pendiente' });
  });
  return orden.map(function(id) { return porPersona[id]; });
}

// FIN: Consulta y validación de datos para reportes

// INICIO: CU-005 · Comparativo entre ciclos (CA26)
// Recorre SYS - Ciclos y cuenta, por ciclo, las filas de cada DB - … del esquema y los investigadores
// Verificada de SYS - Personas. Un dato que no se pudo leer es null (nunca 0); un ciclo cuya BD no
// se abre sale con `error` y no rompe el resto. Lo ven director y lector.
function obtenerComparativoCiclos(instancia) {
  var abierta = abrirInstancia_(instancia);
  var tablas = pestanasCicloInstancia_(expandirEsquema_(esquemaInstancia_(abierta))).bd
    .filter(function(d) { return /^DB - /.test(d.nombre); }).map(function(d) { return d.nombre; });
  var ciclos = ciclosInstanciaGuardados_(abierta).map(function(c) {
    var r = { id: c.id, nombre: c.nombre, estado: c.estado, error: '', filas: {}, investigadores: null };
    tablas.forEach(function(t) { r.filas[t] = null; });
    var libro;
    try { libro = SpreadsheetApp.openById(c.ids.bd); }
    catch (e) { r.error = 'No se pudo abrir la base de datos del ciclo.'; return r; }
    tablas.forEach(function(t) {
      try {
        var hoja = libro.getSheetByName(t);
        if (hoja) r.filas[t] = leerTablaInstancia_(hoja, ['ID']).filas.length;
      } catch (e) { r.filas[t] = null; }
    });
    try {
      var hoja = libro.getSheetByName('SYS - Personas');
      if (hoja) {
        var vistos = {};
        leerTablaInstancia_(hoja, ['ID investigador Empiria', 'Estado identidad']).filas.forEach(function(f) {
          var id = textoReporte_(f['ID investigador Empiria']);
          if (id && textoReporte_(f['Estado identidad']) === 'Verificada') vistos[id] = true;
        });
        r.investigadores = Object.keys(vistos).length;
      }
    } catch (e) { r.investigadores = null; }
    return r;
  });
  return { tablas: tablas, ciclos: ciclos };
}
// FIN: CU-005 · Comparativo entre ciclos
