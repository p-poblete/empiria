// Corte 3: la app opera con la instancia (CA9–CA14, CA10b, CA19).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { servidorConInstancia, servidorDemo, raiz, libroCiclo, libroRaiz, carpetaCiclo } = require('./soporte.cjs');
// El Registro del ciclo encabeza siempre el catálogo; estas pruebas miran solo Plantillas/.
const sinBase = r => ({ ...r, plantillas: r.plantillas.filter(p => !p.base) });

const mensaje = f => { try { f(); } catch (e) { return e.message; } return null; };
const bd = (drive, id) => libroCiclo(drive, id);
const hoja = (libro, nombre) => libro.hojas.find(h => h.nombre === nombre);

test('CA9: todo endpoint público exige la instancia como primer argumento', () => {
  const { s, id } = servidorConInstancia({ sembrar: true });
  const llamadas = {
    crearPlantillaInstancia: x => s.crearPlantillaInstancia(x, 'Ciclo 2026-II', 'Nueva', ''),
    obtenerPlantillasTarea: x => s.obtenerPlantillasTarea(x, 'Ciclo 2026-II'),
    publicarTarea: x => s.publicarTarea(x, 'Ciclo 2026-II', {}),
    cancelarTarea: x => s.cancelarTarea(x, 'Ciclo 2026-II', 'operacion-prueba-1'),
    obtenerDatosReportes: x => s.obtenerDatosReportes(x, 'Ciclo 2026-II', {}),
    obtenerConsolidadoCiclo: x => s.obtenerConsolidadoCiclo(x, 'Ciclo 2026-II'),
    obtenerParametrosSistema: x => s.obtenerParametrosSistema(x),
    actualizarParametroSistema: x => s.actualizarParametroSistema(x, 'NOMBRE_INSTITUCION', 'Otra'),
    obtenerCatalogosSistema: x => s.obtenerCatalogosSistema(x)
  };
  for (const [nombre, llamar] of Object.entries(llamadas)) {
    for (const invalida of [undefined, '', 'corto', 'Z'.repeat(25)]) assert.match(String(mensaje(() => llamar(invalida))), /^INSTANCIA: /, nombre + ' con ' + invalida);
  }
  assert.equal(sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II')).plantillas.length, 2);
  assert.ok(s.obtenerDatosReportes(id, 'Ciclo 2026-II').investigadores.length > 0);
  // La firma antigua (sin instancia) ya no funciona.
  assert.match(String(mensaje(() => sinBase(s.obtenerPlantillasTarea()))), /^INSTANCIA: /);
});

test('caché de §6: solo ok, reparar la invalida y un libro inaccesible da INSTANCIA y la borra', () => {
  const { s, id, drive } = servidorConInstancia();
  let validaciones = 0;
  const validar = s.validarInstancia_;
  s.validarInstancia_ = x => { validaciones++; return validar(x); };
  s.obtenerParametrosSistema(id);
  s.obtenerCatalogosSistema(id);
  assert.equal(validaciones, 1);
  s.repararInstancia(id);
  s.obtenerParametrosSistema(id);
  assert.equal(validaciones, 4); // reparar valida dos veces y no cachea
  // Incompleta no se cachea.
  const otro = drive.carpetaNueva('Incompleta', 'Incompleta_00000000000001');
  assert.match(mensaje(() => s.obtenerParametrosSistema(otro)), /^INSTANCIA: la estructura está incompleta/);
  assert.match(mensaje(() => s.obtenerParametrosSistema(otro)), /^INSTANCIA: /);
  assert.equal(validaciones, 6);
  // Con la caché vigente, el libro deja de abrirse: INSTANCIA y se vuelve a validar.
  drive.libros.delete(libroRaiz(drive, id).id);
  assert.match(mensaje(() => s.obtenerParametrosSistema(id)), /^INSTANCIA: no se pudo abrir/);
  assert.match(mensaje(() => s.obtenerParametrosSistema(id)), /^INSTANCIA: /);
  assert.equal(validaciones, 7);
});

test('CA11: parámetros desde CFG - Parámetros de la raíz; guardar, rechazos y escape de fórmulas', () => {
  const { s, id, drive } = servidorConInstancia();
  const lectura = s.obtenerParametrosSistema(id);
  // Los tres predeterminados van primero; NOMBRE_INSTITUCION es un fixture de las pruebas.
  assert.deepEqual(JSON.parse(JSON.stringify(lectura.parametros.slice(3))), [{ codigo: 'NOMBRE_INSTITUCION', valor: 'Universidad de prueba', tipo: 'TEXTO', grupo: 'Institución', casoUso: 'CU-005',
    descripcion: 'Nombre de la institución en los reportes.', editable: true }]);
  const guardado = s.actualizarParametroSistema(id, 'NOMBRE_INSTITUCION', 'Otra');
  assert.equal(guardado.valor, 'Otra');
  const cfg = hoja(libroRaiz(drive, id), 'CFG - Parámetros');
  assert.equal(cfg.api.getRange(5, 2).getValues()[0][0], 'Otra');
  assert.equal(s.obtenerParametrosSistema(id).parametros[3].valor, 'Otra');
  assert.match(mensaje(() => s.actualizarParametroSistema(id, 'ciclo', '2026-I')), /^VALIDACION: código/);
  assert.match(mensaje(() => s.actualizarParametroSistema(id, 'NOMBRE_INSTITUCION', 'x'.repeat(201))), /^VALIDACION: el valor/);
  assert.match(mensaje(() => s.actualizarParametroSistema(id, 'NO_EXISTE', 'x')), /^VALIDACION: .*no existe/);
  // Un parámetro no editable se rechaza en el servidor; un texto con = se guarda con ' y se lee sin él.
  cfg.api.getRange(6, 1, 2, 7).setValues([['SOLO_LECTURA', 'fijo', 'TEXTO', 'G', '', '', 'No'], ['NOTA', '', 'TEXTO', 'G', '', '', 'Sí']]);
  assert.match(mensaje(() => s.actualizarParametroSistema(id, 'SOLO_LECTURA', 'otro')), /^VALIDACION: .*no es editable/);
  assert.equal(cfg.api.getRange(6, 2).getValues()[0][0], 'fijo');
  assert.equal(s.actualizarParametroSistema(id, 'NOTA', '=IMPORTXML("u")').valor, '=IMPORTXML("u")');
  assert.equal(cfg.api.getRange(7, 2).getValues()[0][0], '\'=IMPORTXML("u")');
  assert.equal(s.obtenerParametrosSistema(id).parametros[5].valor, '=IMPORTXML("u")');
  // Encabezados alterados: ESTRUCTURA.
  cfg.api.getRange(1, 1).setValue('Codigo');
  assert.match(mensaje(() => s.obtenerParametrosSistema(id)), /^ESTRUCTURA: /);
});

test('parámetros predeterminados: validación, instancia anterior sin filas y efecto en las plantillas', () => {
  const { s, id, drive } = servidorConInstancia({ sinPlantillas: true });
  for (const [codigo, valor] of [['HORA_ENTREGA', '25:00'], ['HORA_ENTREGA', ''], ['MAX_PLANTILLAS', '0'], ['MAX_PLANTILLAS', '201'], ['MAX_PLANTILLAS', 'x']])
    assert.match(mensaje(() => s.actualizarParametroSistema(id, codigo, valor)), /^VALIDACION: /, codigo + '=' + valor);
  // Instancia anterior: la pestaña existe, sin las filas. Se muestran y al guardar se añade la fila una sola vez.
  const cfg = hoja(libroRaiz(drive, id), 'CFG - Parámetros').api;
  cfg.getRange(2, 1, 4, 7).setValues(Array.from({ length: 4 }, () => Array(7).fill('')));
  assert.equal(s.obtenerParametrosSistema(id).parametros.find(p => p.codigo === 'HORA_ENTREGA').valor, '23:59');
  s.actualizarParametroSistema(id, 'MAX_PLANTILLAS', '2');
  s.actualizarParametroSistema(id, 'MAX_PLANTILLAS', '1');
  const leidos = s.obtenerParametrosSistema(id).parametros.filter(p => p.codigo === 'MAX_PLANTILLAS');
  assert.equal(leidos.length, 1);
  assert.equal(leidos[0].valor, '1');
  const carpeta = plantillasDe(drive);
  for (let i = 0; i < 2; i++) drive.agregarPlantilla(carpeta, { id: 'P' + i, nombre: 'P' + i, hojas: ['Hoja1'], creado: '2026-03-10T12:00:00-05:00' });
  assert.match(mensaje(() => s.obtenerPlantillasTarea(id, 'Ciclo 2026-II')), /^VALIDACION: hay más de 1 plantillas/);
  s.actualizarParametroSistema(id, 'MAX_PLANTILLAS', '5');
  assert.equal(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II').plantillas.length, 3);
});

test('CA11: catálogos desde CFG - Catálogos con su forma de datos', () => {
  const { s, id, drive } = servidorConInstancia();
  const c = s.obtenerCatalogosSistema(id);
  assert.deepEqual(Object.keys(c).sort(), ['carreras', 'categoriasDocente', 'dedicaciones', 'facultades', 'lineasInvestigacion', 'nivelesRenacyt', 'planesEstudio', 'tiposActividad']);
  assert.deepEqual(JSON.parse(JSON.stringify(c.facultades[0])), { siglas: 'FING', id: 'FAC-ING', descripcion: 'Facultad de Ingeniería' });
  assert.equal(c.planesEstudio[0].vigente, false);
  hoja(libroRaiz(drive, id), 'CFG - Catálogos').api.getRange(2, 4).setValue('{roto');
  assert.match(mensaje(() => s.obtenerCatalogosSistema(id)), /^ESTRUCTURA: /);
});

test('CA10b: con acceso de lector se lee, pero guardar parámetro y crear consolidado dan PERMISO', () => {
  const { s, id, drive } = servidorConInstancia({ sembrar: true });
  drive.estado.acceso = 'VIEW';
  s.CacheService.getUserCache().remove('EMPIRIA_INSTANCIA_' + id);
  assert.equal(s.obtenerParametrosSistema(id).parametros.length, 4);
  assert.ok(s.obtenerDatosReportes(id, 'Ciclo 2026-II').investigadores.length > 0);
  const antes = drive.estado.escrituras;
  assert.equal(mensaje(() => s.actualizarParametroSistema(id, 'NOMBRE_INSTITUCION', 'Otra')), 'PERMISO: solo lectura');
  assert.equal(mensaje(() => s.obtenerConsolidadoCiclo(id, 'Ciclo 2026-II')), 'PERMISO: solo lectura');
  assert.equal(drive.estado.escrituras, antes);
});

test('CA13: el consolidado se crea en Consolidados y se reutiliza por nombre, sin Script Properties', () => {
  const { s, id, drive } = servidorConInstancia();
  s.PropertiesService = { getScriptProperties: () => { throw new Error('No debe usarse Script Properties'); } };
  const consolidados = drive.hija(carpetaCiclo(drive, id).id, 'Consolidados').id;
  const url = s.obtenerConsolidadoCiclo(id, 'Ciclo 2026-II');
  const creados = [...drive.archivos.values()].filter(a => a.nombre === 'Empiria · Consolidado Ciclo 2026-II');
  assert.equal(creados.length, 1);
  assert.equal(creados[0].padre, consolidados);
  assert.equal(url, 'https://docs.google.com/spreadsheets/d/' + creados[0].id + '/edit');
  assert.deepEqual(creados[0].libro.hojas[0].api.getRange(1, 1, 1, 2).getValues()[0], ['ID', 'Investigador']);
  // Se reutiliza aunque la caché se haya perdido, y también para un lector.
  s.CacheService.getUserCache().remove('EMPIRIA_INSTANCIA_' + id);
  drive.estado.acceso = 'VIEW';
  assert.equal(s.obtenerConsolidadoCiclo(id, 'Ciclo 2026-II'), url);
  assert.equal([...drive.archivos.values()].filter(a => a.nombre === 'Empiria · Consolidado Ciclo 2026-II').length, 1);
  assert.match(mensaje(() => s.obtenerConsolidadoCiclo(id, '2026-II; borrar')), /^INSTANCIA: ciclo desconocido/);
});

test('CA14/CA22: Registro toma BD y plantilla de la instancia abierta y solo la usa el director', () => {
  const { s, id, drive } = servidorConInstancia({ drive: { correo: 'docente@example.test' } });
  const abierta = s.abrirInstanciaCiclo_(id, 'Ciclo 2026-II');
  const config = s.configuracionRegistro_(abierta);
  assert.equal(config.bd, bd(drive, id).id);
  assert.equal(config.plantilla, libroCiclo(drive, id, 'Empiria_Registro').id);
  assert.equal(config.esquema.version, 4);
  assert.equal(config.ids.bd, config.bd);
  assert.match(mensaje(() => s.configuracionRegistro_({ ...abierta, rol: 'lector' })), /^PERMISO: /);
  ['instanciaEditorRegistro_', 'prepararPruebaRegistro_', 'recolectarEntregaEditorRegistro_', 'solicitarBajaEditorRegistro_', 'resolverBajaEditorRegistro_', 'prepararPlantillaRegistro_', 'abrirInstanciaCicloActivo_'].forEach(f => assert.equal(typeof s[f], 'undefined', f));
  assert.equal(fs.existsSync(path.join(raiz, 'src/servidor/RegistroPrueba.gs')), false);
});

test('CA19: sin Spring ni UrlFetchApp en src/', () => {
  assert.equal(fs.existsSync(path.join(raiz, 'src/servidor/IntegracionSpring.gs')), false);
  assert.equal(fs.existsSync(path.join(raiz, 'tests/integracion-spring.test.cjs')), false);
  for (const nombre of fs.readdirSync(path.join(raiz, 'src'), { recursive: true }).filter(n => /\.(gs|html)$/.test(n))) {
    const texto = fs.readFileSync(path.join(raiz, 'src', nombre), 'utf8');
    assert.doesNotMatch(texto, /UrlFetchApp|Spring|SPRING_|\/api\/(parametros|catalogos)/, nombre);
  }
  const s = servidorDemo();
  assert.equal(typeof s.execGet, 'undefined');
  assert.equal(typeof s.jsonParaHtml_, 'function');
});

test('CA12/CA10: cliente sin ID_CARPETA_PLANTILLAS y con un único tratamiento de INSTANCIA:/PERMISO:', () => {
  const leer = r => fs.readFileSync(path.join(raiz, 'src', r), 'utf8');
  for (const r of ['vistas/Plantillas.html', 'scripts/partes/Sistema.html', 'scripts/partes/Tareas.html']) assert.doesNotMatch(leer(r), /ID_CARPETA_PLANTILLAS|carpetaEsEjemplo/, r);
  const base = leer('comun/Base.html');
  assert.match(base, /datosServidor\.instancia\.id/);
  assert.match(base, /Tu acceso a esta instancia es de solo lectura/);
  const usos = fs.readdirSync(path.join(raiz, 'src'), { recursive: true }).filter(n => n.endsWith('.html')).map(n => n.split(path.sep).join('/')).filter(r => /INSTANCIA\|PERMISO|Tu acceso a esta instancia/.test(leer(r)));
  assert.deepEqual(usos, ['comun/Base.html']);
});

// Corte 1 de plantillas-tareas: CA1, CA3 y CA4.
const plantillasDe = drive => drive.hija(carpetaCiclo(drive).id, 'Plantillas').id;
const plano = x => JSON.parse(JSON.stringify(x));

test('CA1/CA16: lista las hojas de Plantillas/ ordenadas, con pestañas reales (sin R - … es no_publicable), sin subcarpetas ni papelera', () => {
  const { s, id, drive } = servidorConInstancia({ sinPlantillas: true });
  const carpeta = plantillasDe(drive);
  drive.agregarPlantilla(carpeta, { id: 'ZETA', nombre: 'zeta', hojas: ['Datos', 'Notas'], creado: '2026-03-15T23:30:00-05:00' });
  drive.agregarPlantilla(carpeta, { id: 'ALFA', nombre: 'Alfa', hojas: ['R - Journal'], creado: '2026-03-10T12:00:00-05:00' });
  drive.agregarPlantilla(carpeta, { id: 'BORR', nombre: 'Borrada', hojas: ['Hoja1'], creado: '2026-03-10T12:00:00-05:00' });
  drive.archivos.get('BORR').papelera = true;
  drive.agregarPlantilla(drive.carpetaNueva('Sub', 'Sub_00000000000000000001'), { id: 'HIJA', nombre: 'Hija', hojas: ['Hoja1'], creado: '2026-03-10T12:00:00-05:00' });
  drive.archivos.get('HIJA').padre = [...drive.carpetas.values()].find(c => c.nombre === 'Sub').id;
  const r = plano(sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II')));
  assert.equal(r.omitidas, 0);
  assert.deepEqual(r.plantillas, [
    { id: 'ALFA', nombre: 'Alfa', extension: '.gsheet', fechaSubida: '10/03/2026', numHojas: 1, hojas: ['R - Journal'], urlSheets: 'https://docs.google.com/spreadsheets/d/ALFA/edit', estado: 'disponible', cicloAsociado: null },
    { id: 'ZETA', nombre: 'zeta', extension: '.gsheet', fechaSubida: '15/03/2026', numHojas: 2, hojas: ['Datos', 'Notas'], urlSheets: 'https://docs.google.com/spreadsheets/d/ZETA/edit', estado: 'no_publicable', cicloAsociado: null }
  ]);
});

test('CA1: un archivo ilegible se omite y se cuenta; más de 50 da VALIDACION', () => {
  const { s, id, drive } = servidorConInstancia({ sinPlantillas: true });
  const carpeta = plantillasDe(drive);
  drive.agregarPlantilla(carpeta, { id: 'OK', nombre: 'Buena', hojas: ['Hoja1'], creado: '2026-03-10T12:00:00-05:00' });
  drive.agregarPlantilla(carpeta, { id: 'MAL', nombre: 'Mala', hojas: ['Hoja1'], creado: '2026-03-10T12:00:00-05:00' });
  drive.libros.delete('MAL');
  const r = plano(sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II')));
  assert.deepEqual([r.plantillas.map(p => p.id), r.omitidas], [['OK'], 1]);
  for (let i = 0; i < 50; i++) drive.agregarPlantilla(carpeta, { id: 'X' + i, nombre: 'X' + i, hojas: ['Hoja1'], creado: '2026-03-10T12:00:00-05:00' });
  assert.match(mensaje(() => sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II'))), /^VALIDACION: /);
});

test('CA3: carpeta vacía devuelve lista vacía y el código no trae P1/P2', () => {
  const { s, id } = servidorConInstancia({ sinPlantillas: true });
  assert.deepEqual(plano(sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II'))), { plantillas: [], omitidas: 0 });
  for (const ruta of ['src/servidor/TareasServidor.gs', 'src/scripts/Tareas.html', 'src/scripts/Plantillas.html', 'src/scripts/partes/Tareas.html']) assert.doesNotMatch(fs.readFileSync(path.join(raiz, ruta), 'utf8'), /'P[12]'|sheets\.new/);
});

test('CA4: crea la hoja en Plantillas/ con descripción; rechaza nombre vacío, largo o repetido', () => {
  const { s, id, drive } = servidorConInstancia({ sinPlantillas: true });
  const creada = plano(s.crearPlantillaInstancia(id, 'Ciclo 2026-II', '  Mi plantilla  ', 'Para seguimiento'));
  assert.equal(creada.nombre, 'Mi plantilla');
  assert.equal(creada.estado, 'disponible');
  assert.equal(creada.urlSheets, 'https://docs.google.com/spreadsheets/d/' + creada.id + '/edit');
  const datos = drive.archivos.get(creada.id);
  assert.equal(datos.padre, plantillasDe(drive));
  assert.equal(datos.api.getDescription(), 'Para seguimiento');
  assert.deepEqual(plano(sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II'))).plantillas.map(p => p.id), [creada.id]);
  for (const nombre of ['', '   ', 'x'.repeat(101), 'MI PLANTILLA']) assert.match(mensaje(() => s.crearPlantillaInstancia(id, 'Ciclo 2026-II', nombre, '')), /^VALIDACION: /);
  assert.equal(plano(sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II'))).plantillas.length, 1);
});

test('CA4: sin edición responde PERMISO y no crea nada', () => {
  const { s, id, drive } = servidorConInstancia({ sinPlantillas: true });
  drive.estado.acceso = 'VIEW';
  assert.match(mensaje(() => s.crearPlantillaInstancia(id, 'Ciclo 2026-II', 'Otra', '')), /^PERMISO: solo lectura/);
  assert.equal(plano(sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II'))).plantillas.length, 0);
});
