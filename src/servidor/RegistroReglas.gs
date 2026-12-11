// Reglas de captura: listas desplegables y validaciones de la copia de cada tarea, y su comprobación al recolectar.
// El estudiante es propietario de su copia en Classroom y puede quitar validaciones o protecciones:
// lo que de verdad decide es validarDatosRegistro_, en el servidor.
var HOJA_LISTAS_REGISTRO_ = 'SYS - Listas';
var ESTADOS_ARTICULO_ = ['Planificado', 'En preparación', 'En revisión', 'En corrección', 'En espera de decisión', 'Aceptado', 'Publicado', 'Rechazado'];
var ESTADOS_PROYECTO_ = ['Postulado', 'Aprobado', 'En desarrollo', 'Finalizado', 'Cancelado'];
var CUARTILES_ = ['Q1', 'Q2', 'Q3', 'Q4'];
var PAISES_ = 'Afganistán|Albania|Alemania|Andorra|Angola|Anguila|Antártida|Antigua y Barbuda|Arabia Saudí|Argelia|Argentina|Armenia|Aruba|Australia|Austria|Azerbaiyán|Bahamas|Bangladés|Barbados|Baréin|Bélgica|Belice|Benín|Bermudas|Bielorrusia|Bolivia|Bosnia y Herzegovina|Botsuana|Brasil|Brunéi|Bulgaria|Burkina Faso|Burundi|Bután|Cabo Verde|Camboya|Camerún|Canadá|Caribe neerlandés|Catar|Chad|Chequia|Chile|China|Chipre|Ciudad del Vaticano|Colombia|Comoras|Congo|Corea del Norte|Corea del Sur|Costa Rica|Côte d’Ivoire|Croacia|Cuba|Curazao|Dinamarca|Dominica|Ecuador|Egipto|El Salvador|Emiratos Árabes Unidos|Eritrea|Eslovaquia|Eslovenia|España|Estados Unidos|Estonia|Esuatini|Etiopía|Filipinas|Finlandia|Fiyi|Francia|Gabón|Gambia|Georgia|Ghana|Gibraltar|Granada|Grecia|Groenlandia|Guadalupe|Guam|Guatemala|Guayana Francesa|Guernesey|Guinea|Guinea Ecuatorial|Guinea-Bisáu|Guyana|Haití|Honduras|Hungría|India|Indonesia|Irak|Irán|Irlanda|Isla de Man|Isla de Navidad|Isla Norfolk|Islandia|Islas Aland|Islas Caimán|Islas Cocos|Islas Cook|Islas Feroe|Islas Malvinas|Islas Marianas del Norte|Islas Marshall|Islas Salomón|Islas Turcas y Caicos|Islas Vírgenes Británicas|Islas Vírgenes de EE. UU.|Israel|Italia|Jamaica|Japón|Jersey|Jordania|Kazajistán|Kenia|Kirguistán|Kiribati|Kosovo|Kuwait|Laos|Lesoto|Letonia|Líbano|Liberia|Libia|Liechtenstein|Lituania|Luxemburgo|Macedonia del Norte|Madagascar|Malasia|Malaui|Maldivas|Mali|Malta|Marruecos|Martinica|Mauricio|Mauritania|Mayotte|México|Micronesia|Moldavia|Mónaco|Mongolia|Montenegro|Montserrat|Mozambique|Myanmar (Birmania)|Namibia|Nauru|Nepal|Nicaragua|Níger|Nigeria|Niue|Noruega|Nueva Caledonia|Nueva Zelanda|Omán|Países Bajos|Pakistán|Palaos|Panamá|Papúa Nueva Guinea|Paraguay|Perú|Polinesia Francesa|Polonia|Portugal|Puerto Rico|RAE de Hong Kong (China)|RAE de Macao (China)|Reino Unido|República Centroafricana|República Democrática del Congo|República Dominicana|Reunión|Ruanda|Rumanía|Rusia|Sáhara Occidental|Samoa|Samoa Americana|San Bartolomé|San Cristóbal y Nieves|San Marino|San Martín|San Pedro y Miquelón|San Vicente y las Granadinas|Santa Elena|Santa Lucía|Santo Tomé y Príncipe|Senegal|Serbia|Seychelles|Sierra Leona|Singapur|Sint Maarten|Siria|Somalia|Sri Lanka|Sudáfrica|Sudán|Sudán del Sur|Suecia|Suiza|Surinam|Svalbard y Jan Mayen|Tailandia|Taiwán|Tanzania|Tayikistán|Territorios Palestinos|Timor-Leste|Togo|Tokelau|Tonga|Trinidad y Tobago|Túnez|Turkmenistán|Turquía|Tuvalu|Ucrania|Uganda|Uruguay|Uzbekistán|Vanuatu|Venezuela|Vietnam|Wallis y Futuna|Yemen|Yibuti|Zambia|Zimbabue'.split('|');

// Listas cerradas por «hoja|columna» o «columna»; las de LISTAS_ABIERTAS_ solo sugieren y admiten otro valor.
var LISTAS_CERRADAS_ = {
  'CUARTIL': CUARTILES_, 'MODALIDAD': ['Presencial', 'Virtual', 'Híbrida'], 'RANKING': ['A', 'A1', 'A2', 'B', 'B1', 'B2', 'B3', 'B4', 'B5', 'C', 'C1', 'C2', 'C3'],
  'PAÍS': PAISES_, 'Moneda': ['PEN', 'USD', 'EUR'], 'R - Conferencia|ESTADO': ESTADOS_ARTICULO_, 'R - Journal|ESTADO': ESTADOS_ARTICULO_,
  'R - Participantes|Tipo de vínculo': ['Autoría', 'Participación', 'Membresía', 'Responsabilidad']
};
var LISTAS_ABIERTAS_ = {
  'INDEXACIÓN': ['Scopus', 'WoS', 'SciELO', 'Latindex', 'Sin indexación'], 'Estado del proyecto': ESTADOS_PROYECTO_, 'Tipo de Proyecto': ['Investigación básica', 'Investigación aplicada'],
  'R - Eventos académicos|TIPO DE EVENTO': ['Congreso', 'Conferencia', 'Seminario', 'Simposio', 'Taller', 'Otro'], 'R - Eventos académicos|ESTADO': ['Programado', 'Realizado', 'Cancelado'],
  'R - Eventos académicos|ROL': ['Ponente', 'Expositor', 'Organizador', 'Asistente'], 'R - Revistas (editor)|ESTADO': ['En desarrollo', 'Activo', 'Finalizado'],
  'R - Otras publicaciones|Tipo': ['Libro', 'Capítulo de libro', 'Informe', 'Artículo de divulgación', 'Otro'], 'R - Otras publicaciones|Estado': ESTADOS_ARTICULO_,
  'R - Otras publicaciones|Rol': ['Autor', 'Coautor', 'Editor'], 'R - Participantes|Rol': ['Principal', 'Coinvestigador', 'Autor', 'Coautor', 'Asesor', 'Integrante'],
  'R - Actividades|Estado actividad': ['Planificada', 'En curso', 'Finalizada', 'Cancelada']
};
// Columnas cuya lista sale de CFG - Catálogos aunque el esquema no lo indique.
var CATALOGOS_POR_COLUMNA_ = { 'LINEA DE INVESTIGACIÓN': 'lineasInvestigacion', 'Línea de investigación': 'lineasInvestigacion', 'Facultad': 'facultades' };
var COLUMNAS_PERSONA_ = ['Investigador responsable', 'Nombre investigador principal', 'Docente responsable ULASALLE'];
var COLUMNAS_FECHA_ = ['Fecha académica adicional', 'Vigencia desde', 'Vigencia hasta', 'Fecha inicio actividad', 'Fecha fin actividad'];
var COLUMNAS_URL_ = ['Link evidencia imagen', 'Link evidencia documento'];
var COLUMNAS_OBLIGATORIAS_ = ['R - Actividades|Actividad'];
var PATRONES_COLUMNA_ = { 'DNI': { patron: /^\d{8}$/, ayuda: 'DNI de 8 dígitos' }, 'Celular': { patron: /^\+?[\d ]{9,15}$/, ayuda: 'Solo números, 9 dígitos' } };
var ANIO_MINIMO_REGISTRO_ = 1980, ANIO_MAXIMO_REGISTRO_ = 2100;

// Valores propios de la instancia y el ciclo. `estudiantes` ([{ nombre }]) son los de la clase, aún sin registrar.
function listasCapturaRegistro_(abierta, estudiantes) {
  var catalogos = catalogosHojaInstancia_(libroInstancia_(abierta, 'instancia').getSheetByName('CFG - Catálogos')).descripciones;
  var personas = leerTablaSistemaCiclo_(abierta, 'SYS - Personas').filas.filter(function(p) { return leerTextoCeldaInstancia_(p['Estado identidad']) === 'Verificada'; })
    .map(function(p) { return leerTextoCeldaInstancia_(p['Nombre de presentación']); }).concat((estudiantes || []).map(function(e) { return String(e.nombre || ''); }));
  var anio = Number(String(abierta.ciclo.id).slice(0, 4)), ciclos = [];
  for (var a = anio; a && a > anio - 4; a--) ciclos.push(a + '-II', a + '-I');
  return { catalogos: catalogos, personas: personas.filter(function(n, i) { return n && personas.indexOf(n) === i; }).sort(), ciclos: ciclos };
}

// Regla de una columna o null: { lista, abierta } | { tipo: fecha|numero|url|correo } | { patron, ayuda }; con `obligatoria`.
function reglaColumnaRegistro_(hoja, columna, atributo, listas) {
  atributo = atributo || {};
  var clave = hoja + '|' + columna;
  var regla = {};
  var catalogo = (listas.catalogos || {})[atributo.catalogo || CATALOGOS_POR_COLUMNA_[columna]];
  var cerrada = LISTAS_CERRADAS_[clave] || LISTAS_CERRADAS_[columna], sugerida = LISTAS_ABIERTAS_[clave] || LISTAS_ABIERTAS_[columna];
  if (atributo.catalogo || catalogo) { if (catalogo && catalogo.length) regla.lista = catalogo; }
  else if (columna === 'Ciclo de contribución') { if ((listas.ciclos || []).length) regla.lista = listas.ciclos; }
  else if (atributo.tipo && atributo.tipo !== 'texto') regla.tipo = atributo.tipo;
  else if (COLUMNAS_FECHA_.indexOf(columna) !== -1) regla.tipo = 'fecha';
  else if (COLUMNAS_URL_.indexOf(columna) !== -1) regla.tipo = 'url';
  else if (cerrada) regla.lista = cerrada;
  else if (sugerida) { regla.lista = sugerida; regla.abierta = true; }
  else if (COLUMNAS_PERSONA_.indexOf(columna) !== -1 && (listas.personas || []).length) { regla.lista = listas.personas; regla.abierta = true; }
  else if (PATRONES_COLUMNA_[columna]) regla = Object.assign(regla, PATRONES_COLUMNA_[columna]);
  regla.obligatoria = atributo.obligatoria === true || COLUMNAS_OBLIGATORIAS_.indexOf(clave) !== -1;
  return regla;
}

function atributosSeccionRegistro_(nombre, esquema) {
  var principal = esquema.captura.find(function(s) { return s.hoja === nombre; });
  return principal && principal.atributos || [];
}

function ayudaReglaRegistro_(regla) {
  var ayuda = regla.ayuda || (regla.lista ? (regla.abierta ? 'Elija de la lista o escriba otro valor' : 'Elija un valor de la lista') : { fecha: 'Fecha, p. ej. 25/11/2026', numero: 'Número igual o mayor que 0', url: 'Enlace completo, empieza por https://', correo: 'Correo electrónico' }[regla.tipo] || '');
  return (regla.obligatoria ? 'Obligatorio. ' : '') + ayuda;
}

// Desplegables, validaciones y notas en la copia de la tarea. Las columnas técnicas ocultas no se tocan.
function aplicarReglasCapturaRegistro_(libro, secciones, esquema, listas) {
  secciones.principales.concat(secciones.auxiliares.filter(function(n) { return n.indexOf('R - ') === 0; })).forEach(function(nombre) {
    var hoja = libro.getSheetByName(nombre), contrato = contratoSeccionRegistro_(nombre, esquema), atributos = atributosSeccionRegistro_(nombre, esquema);
    var filas = hoja.getMaxRows() - 1;
    contrato.columnas.forEach(function(columna, i) {
      if (i < contrato.inicioDatos) return;
      var regla = reglaColumnaRegistro_(nombre, columna, atributos[i], listas), ayuda = ayudaReglaRegistro_(regla);
      var v = SpreadsheetApp.newDataValidation(), hay = true;
      if (regla.lista) v.requireValueInList(regla.lista.slice(0, 500), true);
      else if (regla.tipo === 'fecha') v.requireDateBetween(new Date(ANIO_MINIMO_REGISTRO_, 0, 1), new Date(ANIO_MAXIMO_REGISTRO_, 11, 31));
      else if (regla.tipo === 'numero') v.requireNumberGreaterThanOrEqualTo(0);
      else if (regla.tipo === 'url') v.requireTextIsUrl();
      else if (regla.tipo === 'correo') v.requireTextIsEmail();
      else hay = false;
      var rango = hoja.getRange(2, i + 1, filas, 1);
      if (hay) rango.setDataValidation(v.setAllowInvalid(!!regla.abierta).setHelpText(ayuda).build());
      if (regla.tipo === 'fecha') rango.setNumberFormat('dd/mm/yyyy');
      var cabecera = hoja.getRange(1, i + 1);
      if (ayuda) cabecera.setNote(ayuda);
      if (regla.obligatoria) cabecera.setBackground('#fff2cc');
    });
  });
  aplicarReferenciasCapturaRegistro_(libro, secciones, listas);
}

// Participantes y Actividades eligen el registro por su nombre (primera columna académica de su sección).
// Una fórmula en la hoja oculta reúne esos nombres mientras el estudiante escribe.
function aplicarReferenciasCapturaRegistro_(libro, secciones, listas) {
  var grupos = { 'R - Participantes': secciones.principales.filter(function(n) { return SECCIONES_SIN_PARTICIPANTES_.indexOf(n) === -1; }),
    'R - Actividades': secciones.principales.filter(function(n) { return HOJAS_CON_ACTIVIDADES_.indexOf(n) !== -1; }) };
  var lista = null;
  Object.keys(grupos).forEach(function(nombre, i) {
    var hoja = libro.getSheetByName(nombre);
    if (!hoja || !grupos[nombre].length) return;
    if (!lista) lista = libro.insertSheet(HOJA_LISTAS_REGISTRO_);
    var origen = 'FLATTEN(' + grupos[nombre].map(function(n) { return "'" + n.replace(/'/g, "''") + "'!D2:D"; }).join(';') + ')';
    // «;» vale en cualquier configuración regional; con «,» la lista da #ERROR! en las que usan coma decimal.
    lista.getRange(1, i + 1).setFormula('=IFERROR(UNIQUE(FILTER(' + origen + ';' + origen + '<>""));"")');
    var filas = hoja.getMaxRows() - 1;
    var listaDe = function(columna, valores) { hoja.getRange(2, columna, filas, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(valores.slice(0, 500), true).setAllowInvalid(false).build()); };
    listaDe(2, grupos[nombre]);
    hoja.getRange(2, 3, filas, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(lista.getRange(1, i + 1, lista.getMaxRows(), 1), true).setAllowInvalid(false).setHelpText('Elija por su nombre un registro que ya haya escrito en la sección indicada').build());
    hoja.getRange(1, 3).setNote('Obligatorio. Elija por su nombre un registro que ya haya escrito en la sección indicada');
    if (nombre === 'R - Participantes' && (listas.personas || []).length) { listaDe(4, listas.personas); hoja.getRange(1, 4).setNote('Obligatorio. Elija a la persona por su nombre'); }
  });
  if (lista) lista.hideSheet();
}

// La copia del estudiante conserva los ID de pestaña de la plantilla: si renombró una, se le devuelve su nombre.
function restaurarNombresRegistro_(libro, contexto) {
  var secciones = seccionesRegistro_(contexto.seleccion, contexto.esquema);
  var faltan = secciones.principales.concat(secciones.auxiliares).filter(function(n) { return n.indexOf('R - ') === 0 && !libro.getSheetByName(n); });
  if (!faltan.length || !contexto.idPlantillaTarea) return;
  var plantilla;
  try { plantilla = SpreadsheetApp.openById(contexto.idPlantillaTarea); } catch (e) { return; }
  faltan.forEach(function(nombre) {
    var original = plantilla.getSheetByName(nombre);
    var hoja = original && libro.getSheets().find(function(h) { return h.getSheetId() === original.getSheetId(); });
    if (hoja) hoja.setName(nombre);
  });
}

function problemaCeldaRegistro_(regla, valor) {
  if (valor === '') return regla.obligatoria ? 'falta completarla' : '';
  var texto = String(valor);
  if (regla.lista) return regla.abierta || regla.lista.indexOf(texto) !== -1 ? '' : 'elija un valor de la lista';
  if (regla.tipo === 'fecha') {
    var valida = Object.prototype.toString.call(valor) === '[object Date]' && valor.getFullYear() >= ANIO_MINIMO_REGISTRO_ && valor.getFullYear() <= ANIO_MAXIMO_REGISTRO_;
    return valida ? '' : 'no es una fecha válida (desde ' + ANIO_MINIMO_REGISTRO_ + ')';
  }
  if (regla.tipo === 'numero') return typeof valor === 'number' && valor >= 0 ? '' : 'debe ser un número igual o mayor que 0';
  if (regla.tipo === 'url') return /^https?:\/\/[^\s.]+\.\S+$/i.test(texto) ? '' : 'debe ser un enlace completo (https://…)';
  if (regla.tipo === 'correo') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto) ? '' : 'no es un correo válido';
  if (regla.patron) return regla.patron.test(texto) ? '' : 'formato no válido (' + regla.ayuda + ')';
  return '';
}

// Comprueba todos los datos antes de escribir nada. El error nombra hoja, fila y columna, sin repetir el dato.
function validarDatosRegistro_(plan, contexto) {
  var problemas = [];
  plan.registros.forEach(function(r) {
    var atributos = atributosSeccionRegistro_(r.seccion, contexto.esquema);
    r.contrato.columnas.forEach(function(columna, i) {
      if (i < r.contrato.inicioDatos) return;
      var problema = problemaCeldaRegistro_(reglaColumnaRegistro_(r.seccion, columna, atributos[i], contexto.listas || {}), r.valores[i]);
      if (problema) problemas.push(r.seccion + ', fila ' + r.fila + ', «' + columna + '»: ' + problema);
    });
  });
  if (problemas.length) errorRegistro_('DATOS_INVALIDOS', problemas.slice(0, 5).join('; ') + (problemas.length > 5 ? '; y ' + (problemas.length - 5) + ' más' : ''));
}
