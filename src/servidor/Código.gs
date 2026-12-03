// INICIO: Entrada de la aplicación web
function doGet(e) {
  var id = e && e.parameter ? String(e.parameter.instancia || '') : '';
  var validacion = id ? validarInstancia_(id) : { estado: 'sin_instancia' };
  if (validacion.estado !== 'ok') {
    var config = HtmlService.createTemplateFromFile("Config");
    config.motivo = jsonParaHtml_({ estado: validacion.estado, id: id, nombre: validacion.nombre || '', editable: !!validacion.editable, faltantes: validacion.faltantes || [], invalidos: validacion.invalidos || [] });
    return config
      .evaluate()
      .setTitle("Configuración de Empiria")
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  recordarInstancia_(id, validacion);
  var plantilla = HtmlService.createTemplateFromFile("Index");
  plantilla.instancia = jsonParaHtml_({ id: id, nombre: validacion.nombre, editable: validacion.editable,
    urlPlantillas: 'https://drive.google.com/drive/folders/' + validacion.ids.plantillas, urlConfiguracion: ScriptApp.getService().getUrl() });
  // Parámetros de CFG - Parámetros de la instancia, leídos al ingresar.
  plantilla.configuracionInicial = jsonParaHtml_(cargarConfiguracionInicial_(id));
  return plantilla
    .evaluate()
    .setTitle("Empiria · Gestión de investigación")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// FIN: Entrada de la aplicación web

// INICIO: Composición de plantillas HTML
// Evalúa inclusiones anidadas: Reportes compone sus dos submódulos HTML.
function include(filename) {
  return HtmlService.createTemplateFromFile(filename).evaluate().getContent();
}

// JSON seguro para insertarlo dentro de <script> en la plantilla.
function jsonParaHtml_(valor) {
  // Desde ES2019, U+2028/U+2029 son válidos en literales; solo se escapa '<'.
  return JSON.stringify(valor).replace(/</g, '\\u003c');
}

// FIN: Composición de plantillas HTML
