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
// Ciclo que se usa si la instancia no permite leer CICLO_VIGENTE.
var CICLO_PREDETERMINADO_ = 'Ciclo 2026-II';

function doGet(e) {
  var parametros = e && e.parameter ? e.parameter : {};
  var id = String(parametros.instancia || '');
  var validacion = id ? validarInstancia_(id) : { estado: 'sin_instancia' };
  if (validacion.estado !== 'ok') {
    return servirPagina_('vistas/Config', 'Configuración de Empiria', { motivo: { estado: validacion.estado, id: id, nombre: validacion.nombre || '', editable: !!validacion.editable,
      faltantes: validacion.faltantes || [], invalidos: validacion.invalidos || [] } });
  }
  recordarInstancia_(id, validacion);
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
  vista = typeof vista === 'string' && Object.prototype.hasOwnProperty.call(VISTAS_, vista) ? vista : 'inicio';
  var configuracionInicial = cargarConfiguracionInicial_(id);
  var ciclos = ciclosPagina_(id, configuracionInicial);
  var conocido = ciclos.lista.some(function(c) { return c.nombre === ciclo; });
  return {
    vista: vista,
    ciclo: conocido ? ciclo : ciclos.vigente,
    ciclos: ciclos,
    usuario: { correo: String(Session.getActiveUser().getEmail() || '') },
    urlApp: urlApp,
    instancia: { id: id, nombre: validacion.nombre, editable: validacion.editable, urlPlantillas: 'https://drive.google.com/drive/folders/' + validacion.ids.plantillas },
    configuracionInicial: configuracionInicial
  };
}

// Ciclos del selector de la cabecera. Nunca lanza: sin catálogo legible, solo el vigente.
function ciclosPagina_(id, configuracionInicial) {
  var parametro = configuracionInicial.disponible && configuracionInicial.datos.parametros.find(function(p) { return p.codigo === 'CICLO_VIGENTE'; });
  var vigente = parametro && parametro.valor ? 'Ciclo ' + parametro.valor : CICLO_PREDETERMINADO_;
  try {
    var lista = ciclosInstancia_(leerCatalogosInstancia_(abrirInstancia_(id)), parametro && parametro.valor).map(function(c) { return { nombre: c.nombre, estado: c.estado }; });
    if (lista.some(function(c) { return c.nombre === vigente; })) return { lista: lista, vigente: vigente };
  } catch (e) {
    // Catálogo ilegible: se ofrece solo el vigente.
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
