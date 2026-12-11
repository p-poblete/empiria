// INICIO: Parámetros y catálogos del sistema (CFG - … de la instancia)
// Los datos viven en el libro Empiria_Instancia de la raíz.
var CATALOGOS_REQUERIDOS_ = ['facultades', 'carreras', 'planesEstudio', 'lineasInvestigacion'];

function hojaConfiguracionInstancia_(instancia, nombre, columnas) {
  var hoja = libroInstancia_(instancia, 'instancia').getSheetByName(nombre);
  if (!hoja || !encabezadosCoinciden_(hoja, columnas)) throw new Error('ESTRUCTURA: la pestaña ' + nombre + ' falta o sus encabezados no coinciden.');
  return hoja;
}

// Filas por nombre de columna (CA10), como listas en el orden de `columnas`, con su n.º de fila en `_fila`.
function filasConfiguracion_(hoja, columnas) {
  var tabla = leerTablaInstancia_(hoja, columnas);
  return { tabla: tabla, filas: tabla.filas.map(function(o) { var f = columnas.map(function(c) { return o[c]; }); f._fila = o._fila; return f; }) };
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
  var lectura = filasConfiguracion_(hoja, COLUMNAS_CFG_PARAMETROS_);
  var parametros = lectura.filas.map(parametroDesdeFila_);
  PARAMETROS_PREDETERMINADOS_.forEach(function(p) {
    if (!parametros.some(function(x) { return x.codigo === p[0]; })) parametros.push(parametroDesdeFila_(p));
  });
  return { tabla: lectura.tabla, filas: lectura.filas, parametros: parametros };
}

// Mensaje de error de un valor, o '' si vale. Los códigos que la app no usa admiten cualquier texto.
function problemaParametro_(codigo, valor) {
  if (codigo === 'HORA_ENTREGA' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(valor)) return 'la hora debe tener la forma HH:MM, p. ej. 23:59.';
  if (codigo === 'MAX_PLANTILLAS' && !(/^\d{1,3}$/.test(valor) && Number(valor) >= 1 && Number(valor) <= 200)) return 'el máximo debe ser un número entero de 1 a 200.';
  return '';
}

// Valor vigente de un parámetro predeterminado; si la hoja no se puede leer o su valor no vale, el predeterminado.
function valorParametro_(instancia, codigo) {
  var defecto = PARAMETROS_PREDETERMINADOS_.find(function(p) { return p[0] === codigo; })[1];
  try {
    var valor = leerParametrosInstancia_(instancia).parametros.find(function(p) { return p.codigo === codigo; }).valor;
    return problemaParametro_(codigo, valor) ? defecto : valor;
  } catch (e) { return defecto; }
}

function leerCatalogosInstancia_(instancia) {
  var hoja = hojaConfiguracionInstancia_(instancia, 'CFG - Catálogos', COLUMNAS_CFG_CATALOGOS_);
  var datos = {};
  CATALOGOS_REQUERIDOS_.forEach(function(nombre) { datos[nombre] = []; });
  filasConfiguracion_(hoja, COLUMNAS_CFG_CATALOGOS_).filas.forEach(function(fila) {
    var t = fila.map(leerTextoCeldaInstancia_);
    if (!t[0] && !t[1]) return;
    var extra = {};
    if (t[3]) {
      try { extra = JSON.parse(t[3]); } catch (e) { extra = null; }
      if (!extra || typeof extra !== 'object' || Array.isArray(extra)) throw new Error('ESTRUCTURA: Extra (JSON) inválido en CFG - Catálogos, fila ' + fila._fila + '.');
    }
    if (!datos[t[0]]) datos[t[0]] = [];
    var item = Object.assign({}, extra, { id: t[1], descripcion: t[2] });
    Object.defineProperty(item, 'fila', { value: fila._fila }); // no enumerable: no viaja al cliente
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
  var problema = problemaParametro_(codigo, valor);
  if (problema) throw new Error('VALIDACION: ' + problema);
  var fila = lectura.filas[indice] && lectura.filas[indice]._fila;
  if (!fila) {
    var p = PARAMETROS_PREDETERMINADOS_.find(function(x) { return x[0] === codigo; });
    var nueva = {};
    COLUMNAS_CFG_PARAMETROS_.forEach(function(c, i) { nueva[c] = c === 'Valor' ? '' : p[i]; });
    fila = escribirFilaTablaInstancia_(lectura.tabla, nueva);
  }
  lectura.tabla.hoja.getRange(fila, lectura.tabla.encabezados.indexOf('Valor') + 1).setNumberFormat('@').setValue(textoCeldaInstancia_(valor));
  parametro.valor = valor;
  return parametro;
}

function obtenerCatalogosSistema(instancia) {
  return leerCatalogosInstancia_(abrirInstancia_(instancia));
}
// FIN: Parámetros y catálogos del sistema
