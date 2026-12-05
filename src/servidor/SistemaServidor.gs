// INICIO: Parámetros y catálogos del sistema (CFG - … de la instancia)
// Los datos viven en la BD de la instancia.
var CATALOGOS_REQUERIDOS_ = ['facultades', 'carreras', 'planesEstudio', 'lineasInvestigacion', 'ciclosAcademicos'];

function hojaConfiguracionInstancia_(instancia, nombre, columnas) {
  var hoja = libroInstancia_(instancia, 'bd').getSheetByName(nombre);
  if (!hoja || !encabezadosCoinciden_(hoja, columnas)) throw new Error('ESTRUCTURA: la pestaña ' + nombre + ' falta o sus encabezados no coinciden.');
  return hoja;
}

function filasConfiguracion_(hoja, n) {
  var ultima = hoja.getLastRow();
  return ultima < 2 ? [] : hoja.getRange(2, 1, ultima - 1, n).getValues();
}

// Inverso de textoCeldaInstancia_: quita el ' que protege de fórmulas.
function leerTextoCeldaInstancia_(valor) {
  var texto = String(valor == null ? '' : valor);
  return /^'[=+@-]/.test(texto) ? texto.slice(1) : texto;
}

function parametroDesdeFila_(fila) {
  var t = fila.map(leerTextoCeldaInstancia_);
  return { codigo: t[0], valor: t[1], tipo: t[2], grupo: t[3], casoUso: t[4], descripcion: t[5], editable: /^(sí|si|true|1)$/i.test(t[6].trim()) };
}

function leerParametrosInstancia_(instancia) {
  var hoja = hojaConfiguracionInstancia_(instancia, 'CFG - Parámetros', COLUMNAS_CFG_PARAMETROS_);
  var filas = filasConfiguracion_(hoja, COLUMNAS_CFG_PARAMETROS_.length);
  return { hoja: hoja, filas: filas, parametros: filas.map(parametroDesdeFila_) };
}

function leerCatalogosInstancia_(instancia) {
  var hoja = hojaConfiguracionInstancia_(instancia, 'CFG - Catálogos', COLUMNAS_CFG_CATALOGOS_);
  var datos = {};
  CATALOGOS_REQUERIDOS_.forEach(function(nombre) { datos[nombre] = []; });
  filasConfiguracion_(hoja, COLUMNAS_CFG_CATALOGOS_.length).forEach(function(fila, i) {
    var t = fila.map(leerTextoCeldaInstancia_);
    if (!t[0] && !t[1]) return;
    var extra = {};
    if (t[3]) {
      try { extra = JSON.parse(t[3]); } catch (e) { extra = null; }
      if (!extra || typeof extra !== 'object' || Array.isArray(extra)) throw new Error('ESTRUCTURA: Extra (JSON) inválido en CFG - Catálogos, fila ' + (i + 2) + '.');
    }
    if (!datos[t[0]]) datos[t[0]] = [];
    var item = Object.assign({}, extra, { id: t[1], descripcion: t[2] });
    Object.defineProperty(item, 'fila', { value: i + 2 }); // no enumerable: no viaja al cliente
    datos[t[0]].push(item);
  });
  if (CATALOGOS_REQUERIDOS_.some(function(nombre) {
    return datos[nombre].some(function(item) { return !item.id || !item.descripcion; });
  })) throw new Error('ESTRUCTURA: CFG - Catálogos tiene filas sin ID o descripción.');
  return datos;
}

// Nunca lanza: si la lectura falla, la app abre igual y Configuración informa el motivo.
function cargarConfiguracionInicial_(instancia) {
  try {
    return { disponible: true, origen: 'doGet', datos: obtenerParametrosSistema(instancia) };
  } catch (e) {
    return { disponible: false, origen: 'doGet', error: String(e.message || e) };
  }
}

// Endpoints para google.script.run. Conservan los nombres y la forma que espera AlpineSistema.
function obtenerParametrosSistema(instancia) {
  return { parametros: leerParametrosInstancia_(abrirInstancia_(instancia)).parametros };
}

function actualizarParametroSistema(instancia, codigo, valor) {
  var abierta = abrirInstancia_(instancia, true);
  if (!/^[A-Z][A-Z0-9_]{1,59}$/.test(codigo || '')) throw new Error('VALIDACION: código de parámetro inválido.');
  if (typeof valor !== 'string' || valor.length > 200) throw new Error('VALIDACION: el valor debe ser texto de hasta 200 caracteres.');
  var lectura = leerParametrosInstancia_(abierta);
  var indice = lectura.parametros.findIndex(function(p) { return p.codigo === codigo; });
  if (indice === -1) throw new Error('VALIDACION: el parámetro ' + codigo + ' no existe.');
  var parametro = lectura.parametros[indice];
  if (!parametro.editable) throw new Error('VALIDACION: el parámetro ' + codigo + ' no es editable.');
  if ((parametro.tipo === 'CICLO' || codigo === 'CICLO_VIGENTE') && !leerCatalogosInstancia_(abierta).ciclosAcademicos.some(function(c) { return c.id === valor; }))
    throw new Error('VALIDACION: ' + codigo + ' debe coincidir con un ID del catálogo ciclosAcademicos.');
  lectura.hoja.getRange(indice + 2, 2).setNumberFormat('@').setValue(textoCeldaInstancia_(valor));
  parametro.valor = valor;
  return parametro;
}

function obtenerCatalogosSistema(instancia) {
  return leerCatalogosInstancia_(abrirInstancia_(instancia));
}
// FIN: Parámetros y catálogos del sistema
