// INICIO: FA-007 de CU-005 · Consolidado del ciclo en Google Sheets
// Busca en la subcarpeta Consolidados de la instancia el libro «Empiria · Consolidado
// <ciclo>» (paso 2); si no existe, lo crea allí con los datos (paso 3). Un lector
// puede abrir uno existente, pero crear exige edición (PERMISO:). Un fallo se
// propaga al cliente como FA-017.
function obtenerConsolidadoCiclo(instancia, ciclo) {
  var abierta = abrirInstancia_(instancia);
  if (!/^Ciclo 20\d{2}-(I|II)$/.test(ciclo || '')) throw new Error('VALIDACION: ciclo inválido.');
  var nombre = 'Empiria · Consolidado ' + ciclo;
  var carpeta = carpetaInstancia_(abierta, 'consolidados');
  var existente = archivosHojaPorNombre_(carpeta, nombre).filter(function(a) { return !a.isTrashed(); })[0];
  if (existente) return existente.getUrl();
  if (!abierta.editable) throw new Error('PERMISO: solo lectura');
  var libro = crearLibroEnCarpeta_(nombre, carpeta);
  var filas = [["ID", "Investigador", "Carrera", "RENACYT", "Publicaciones", "Proyectos", "Eventos"]];
  obtenerDatosReportes(instancia).investigadores.forEach(function (inv) {
    var delCiclo = function (lista) {
      return lista.filter(function (item) { return item.ciclo === ciclo; }).length;
    };
    filas.push([inv.id, inv.nombre, inv.carrera || "", inv.renacytNivel || ""].map(textoCeldaInstancia_)
      .concat([delCiclo(inv.publicaciones), delCiclo(inv.proyectos), delCiclo(inv.eventos)]));
  });
  var hoja = libro.getSheets()[0];
  hoja.getRange(1, 1, filas.length, filas[0].length).setValues(filas);
  hoja.protect().setDescription("Consolidado de solo consulta").setWarningOnly(true);
  return libro.getUrl();
}
// FIN: FA-007 de CU-005 · Consolidado del ciclo en Google Sheets
