// INICIO: Entrada de la aplicación web
// Vistas que sirve doGet: página en vistas/ y título de la pestaña («<titulo> · Empiria»).
var VISTAS_ = {
  inicio: { archivo: 'Inicio', titulo: 'Inicio' },
  tareas: { archivo: 'Tareas', titulo: 'Tareas' },
  plantillas: { archivo: 'Plantillas', titulo: 'Plantillas' },
  reportes: { archivo: 'Reportes', titulo: 'Reportes' },
  ciclo: { archivo: 'Ciclo', titulo: 'Ciclo' },
  clases: { archivo: 'Clases', titulo: 'Clases' },
  configuracion: { archivo: 'Configuracion', titulo: 'Configuración' }
};
function doGet(e) {
  var parametros = e && e.parameter ? e.parameter : {};
  var id = String(parametros.instancia || '');
  // La auditoría completa de la instancia es lenta: se reutiliza la validación 'ok' de la caché (5 min),
  // salvo en Config, que muestra el detalle.
  var guardada = id && ID_INSTANCIA_REGEX_.test(id) && parametros.vista !== 'config' ? validacionGuardada_(id) : null;
  var validacion = guardada || (id ? validarInstancia_(id) : { estado: 'sin_instancia' });
  // CA12: Config sin instancia, con un estado distinto de ok o con vista=config.
  if (validacion.estado !== 'ok' || parametros.vista === 'config') {
    return servirPagina_('vistas/Config', 'Configuración de Empiria', { motivo: { estado: validacion.estado, id: id, nombre: validacion.nombre || '', editable: !!validacion.editable,
      faltantes: validacion.faltantes || [], invalidos: validacion.invalidos || [], errores: validacion.errores || [], avisos: validacion.avisos || [],
      url: validacion.estado === 'ok' ? ScriptApp.getService().getUrl() + '?instancia=' + id : '' } });
  }
  var recordada = guardada ? { id: id, ids: guardada.ids } : recordarInstancia_(id, validacion);
  // CA3: sin rol (o sin correo) solo se muestra la página de acceso denegado, con el nombre de la instancia.
  var correo = correoSesion_();
  if (!rolUsuario_(recordada, correo)) return servirPagina_('vistas/AccesoDenegado', 'Acceso denegado · Empiria', { instancia: { nombre: validacion.nombre }, usuario: { correo: correo, rol: null } });
  var datos = datosPagina_(id, validacion, parametros.vista, parametros.ciclo, ScriptApp.getService().getUrl());
  var vista = VISTAS_[datos.vista];
  return servirPagina_('vistas/' + vista.archivo, vista.titulo + ' · Empiria', datos);
}

// Inyecta `datos` en <script type="application/json" id="datos-servidor"> de la página (CA7b).
function servirPagina_(archivo, titulo, datos) {
  var plantilla = HtmlService.createTemplateFromFile(archivo);
  plantilla.datos = jsonParaHtml_(datos);
  return plantilla
    .evaluate()
    .setTitle(titulo)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// Datos de una página con instancia válida. Vista desconocida: inicio; ciclo fuera de la lista: el vigente.
function datosPagina_(id, validacion, vista, ciclo, urlApp) {
  var abierta = abrirInstancia_(id);
  vista = typeof vista === 'string' && Object.prototype.hasOwnProperty.call(VISTAS_, vista) ? vista : 'inicio';
  if (abierta.rol !== 'director' && vista !== 'inicio' && vista !== 'reportes') vista = 'inicio';
  var configuracionInicial = cargarConfiguracionInicial_(id);
  var ciclos = ciclosPagina_(id, validacion);
  var conocido = ciclos.lista.some(function(c) { return c.nombre === ciclo; });
  return {
    vista: vista,
    ciclo: conocido ? ciclo : ciclos.vigente,
    ciclos: ciclos,
    usuario: { correo: abierta.correo, rol: abierta.rol },
    urlApp: urlApp,
    instancia: { id: id, nombre: validacion.nombre, editable: validacion.editable, urlPlantillas: 'https://drive.google.com/drive/folders/' + validacion.cicloActivo.ids.plantillas },
    configuracionInicial: configuracionInicial
  };
}

// Ciclos del selector de la cabecera (SYS - Ciclos); el vigente es el ACTIVO. Nunca lanza:
// si SYS - Ciclos no se puede leer, solo el vigente.
function ciclosPagina_(id, validacion) {
  var vigente = validacion.cicloActivo.nombre;
  try {
    var lista = ciclosInstanciaGuardados_(abrirInstancia_(id)).map(function(c) { return { nombre: c.nombre, estado: c.estado }; });
    if (lista.some(function(c) { return c.nombre === vigente; })) return { lista: lista, vigente: vigente };
  } catch (e) {
    // SYS - Ciclos ilegible: se ofrece solo el vigente.
  }
  return { lista: [{ nombre: vigente, estado: 'ACTIVO' }], vigente: vigente };
}

// FIN: Entrada de la aplicación web

// INICIO: Composición de plantillas HTML
// Evalúa inclusiones anidadas por ruta con carpeta (p. ej. 'comun/Cabeza').
function include(ruta) {
  return HtmlService.createTemplateFromFile(ruta).evaluate().getContent();
}

// JSON seguro para insertarlo dentro de <script> en la plantilla.
function jsonParaHtml_(valor) {
  return JSON.stringify(valor)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

// FIN: Composición de plantillas HTML
