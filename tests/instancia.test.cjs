const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { servidorDemo, raiz } = require('./soporte.cjs');

const { crearDrive } = require('./dobles-drive.cjs');

const ID = 'A1b2C3d4E5f6G7h8I9j0K';
// Dobles: Drive y Sheets en memoria (tests/dobles-drive.cjs); HtmlService registra plantilla, propiedades y título.
function entorno(carpetas = { [ID]: 'Carpeta de prueba' }) {
  const servida = [];
  const drive = crearDrive();
  Object.keys(carpetas).forEach(id => drive.carpetaNueva(carpetas[id], id));
  const s = servidorDemo({ servicios: {
    DriveApp: drive.DriveApp, SpreadsheetApp: drive.SpreadsheetApp, MimeType: drive.MimeType, Session: drive.Session,
    ScriptApp: { getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/X/exec' }) },
    HtmlService: {
      XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
      createTemplateFromFile: nombre => {
        const p = { nombre };
        p.evaluate = () => { const salida = { plantilla: p, setTitle(t) { this.titulo = t; return this; }, setXFrameOptionsMode() { return this; } }; servida.push(salida); return salida; };
        return p;
      }
    },
    Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) },
    UrlFetchApp: { fetch: () => { throw new Error('sin red'); } }
  } });
  return { s, servida, drive };
}

test('extrae el ID de URL de carpeta, ?id=, ID suelto y descarta basura', () => {
  const { s } = entorno();
  assert.equal(s.extraerIdInstancia_('https://drive.google.com/drive/folders/' + ID + '?usp=sharing'), ID);
  assert.equal(s.extraerIdInstancia_('https://drive.google.com/drive/u/0/folders/' + ID), ID);
  assert.equal(s.extraerIdInstancia_('https://drive.google.com/open?id=' + ID + '&x=1'), ID);
  assert.equal(s.extraerIdInstancia_('  ' + ID + '  '), ID);
  assert.equal(s.extraerIdInstancia_(''), '');
  assert.equal(s.extraerIdInstancia_(null), '');
  assert.equal(s.validarInstancia_(s.extraerIdInstancia_('hola mundo')).estado, 'formato');
});

test('CA2: formato inválido, inexistente o sin acceso e incompleta se distinguen', () => {
  const { s } = entorno();
  assert.equal(s.validarInstancia_('corto').estado, 'formato');
  assert.equal(s.validarInstancia_('x'.repeat(101)).estado, 'formato');
  assert.equal(s.validarInstancia_('Z'.repeat(25)).estado, 'sin_acceso');
  const r = s.validarInstancia_(ID);
  assert.equal(r.estado, 'incompleta');
  assert.equal(r.nombre, 'Carpeta de prueba');
  assert.ok(r.faltantes.length > 0);
});

test('CA5: consultarInstancia extrae, valida y solo da URL si es ok', () => {
  const { s } = entorno();
  const r = s.consultarInstancia('https://drive.google.com/drive/folders/' + ID);
  assert.equal(r.id, ID);
  assert.equal(r.estado, 'incompleta');
  assert.equal(r.url, undefined);
  s.validarInstancia_ = () => ({ estado: 'ok', nombre: 'N', editable: true, faltantes: [], invalidos: [], ids: {} });
  assert.equal(s.consultarInstancia(ID).url, 'https://script.google.com/macros/s/X/exec?instancia=' + ID);
});

test('CA1/CA2: doGet sirve Config sin instancia o con una no válida', () => {
  const { s, servida } = entorno();
  const casos = [[undefined, 'sin_instancia'], [{ parameter: {} }, 'sin_instancia'], [{ parameter: { instancia: 'corto' } }, 'formato'], [{ parameter: { instancia: 'Z'.repeat(25) } }, 'sin_acceso'], [{ parameter: { instancia: ID } }, 'incompleta']];
  casos.forEach(([e, estado], i) => {
    s.doGet(e);
    assert.equal(servida[i].plantilla.nombre, 'vistas/Config');
    assert.equal(servida[i].titulo, 'Configuración de Empiria');
    const datos = JSON.parse(servida[i].plantilla.datos);
    assert.equal(datos.motivo.estado, estado);
    assert.equal(datos.configuracionInicial, undefined);
  });
});

test('CA4 (ruta): con estado ok doGet sirve la página inicio con la instancia inyectada', () => {
  const { s, servida } = entorno();
  s.validarInstancia_ = () => ({ estado: 'ok', nombre: 'Mi instancia', editable: true, faltantes: [], invalidos: [], ids: {}, cicloActivo: { id: '2026-II', nombre: 'Ciclo 2026-II', ids: { plantillas: 'P' } } });
  s.doGet({ parameter: { instancia: ID } });
  assert.equal(servida[0].plantilla.nombre, 'vistas/Inicio');
  const datos = JSON.parse(servida[0].plantilla.datos);
  assert.equal(datos.instancia.id, ID);
  assert.ok(datos.configuracionInicial);
});

test('Config incluye comun/Cabeza y comun/Base y no depende de la instancia', () => {
  const html = fs.readFileSync(path.join(raiz, 'src/vistas/Config.html'), 'utf8');
  assert.match(html, /include\('comun\/Base'\)/);
  assert.match(html, /include\('comun\/Cabeza'\)/);
  assert.match(html, /consultarInstancia/);
  assert.doesNotMatch(html, /datosServidor\.instancia|EMPIRIA_INSTANCIA/);
});

// ---- Fase 2, corte 2: raíz + ciclo (CA7–CA13, CA21) ----
const CICLO = { id: '2026-II', fechaInicio: '2026-08-17', fechaFin: '2026-12-31' };
function creada(nombre = 'Prueba') {
  const e = entorno();
  const r = e.s.crearInstancia(nombre);
  return Object.assign(e, { r, id: r.id });
}
function conCiclo(nombre = 'Prueba') {
  const e = creada(nombre);
  e.ciclo = e.s.abrirCiclo(e.id, CICLO);
  return e;
}
const nombresHojas = libro => libro.hojas.map(h => h.nombre);
const plano = x => JSON.parse(JSON.stringify(x));
const mensaje = f => { try { f(); } catch (e) { return e.message; } return null; };
const raizDe = (drive, id) => drive.libroPorNombre(id, 'Empiria_Instancia');
const carpetaCicloDe = (drive, id, ciclo = '2026-II') => drive.hija(drive.hija(id, 'Ciclos').id, ciclo);
const bdDe = (drive, id) => drive.libroPorNombre(carpetaCicloDe(drive, id).id, 'Empiria_Base_de_Datos');
const registroDe = (drive, id) => drive.libroPorNombre(carpetaCicloDe(drive, id).id, 'Empiria_Registro');
const claveValor = hoja => Object.fromEntries(hoja.api.getRange(2, 1, hoja.api.getLastRow() - 1, 2).getValues());
const encabezados = hoja => hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0];
const filas = hoja => hoja.getLastRow() < 2 ? [] : hoja.getRange(2, 1, hoja.getLastRow() - 1, hoja.getLastColumn()).getValues();
const esquemaArchivo = (drive, id) => drive.archivoPorNombre(id, 'esquema.json');

test('CA7: crear la raíz genera esquema.json, Empiria_Instancia y Ciclos/ vacía, sin ciclo ni datos de prueba', () => {
  const { s, drive, r, id } = creada('Mi grupo');
  assert.equal(r.estado, 'sin_ciclo');
  assert.equal(r.ciclo, null);
  assert.equal(r.url, undefined);
  assert.equal(drive.carpeta(id).nombre, 'Empiria · Mi grupo');
  assert.equal(drive.carpeta(id).padre, drive.DriveApp.getRootFolder().getId());
  assert.deepEqual([...drive.carpetas.values()].filter(c => c.padre === id).map(c => c.nombre), ['Ciclos']);
  assert.deepEqual([...drive.carpetas.values()].filter(c => c.padre === drive.hija(id, 'Ciclos').id), []);
  const esquema = esquemaArchivo(drive, id);
  assert.equal(esquema.mime, 'application/json');
  assert.deepEqual(JSON.parse(esquema.contenido), plano(s.ESQUEMA_PREDETERMINADO_));
  const libro = raizDe(drive, id);
  assert.deepEqual(nombresHojas(libro), ['CFG - Parámetros', 'CFG - Catálogos', 'SYS - Instancia', 'SYS - Usuarios', 'SYS - Ciclos']);
  assert.ok(![...drive.archivos.values()].some(a => a.nombre === 'Empiria_Base_de_Datos'));
  const hoja = n => libro.hojas.find(h => h.nombre === n);
  assert.equal(hoja('CFG - Parámetros').api.getLastRow(), 4);
  const catalogos = filas(hoja('CFG - Catálogos').api).map(f => f[0]);
  assert.equal(catalogos.length, 5 + 10 + 11 + 21 + 3 + 3 + 8 + 4);
  assert.deepEqual([...new Set(catalogos)], ['facultades', 'carreras', 'planesEstudio', 'lineasInvestigacion', 'categoriasDocente', 'dedicaciones', 'nivelesRenacyt', 'tiposActividad']);
  const sys = claveValor(hoja('SYS - Instancia'));
  assert.deepEqual(Object.keys(sys), ['VERSION_ESTRUCTURA', 'ID_CARPETA', 'ID_ESQUEMA', 'ID_CARPETA_CICLOS', 'FECHA_CREACION']);
  assert.deepEqual([sys.VERSION_ESTRUCTURA, sys.ID_CARPETA, sys.ID_ESQUEMA, sys.ID_CARPETA_CICLOS], ['2', id, esquema.id, drive.hija(id, 'Ciclos').id]);
  assert.deepEqual(filas(hoja('SYS - Usuarios').api), [['u@example.com', 'director', '', 'Sí']]);
  assert.deepEqual(encabezados(hoja('SYS - Ciclos').api), plano(s.COLUMNAS_SYS_CICLOS_));
  assert.equal(hoja('SYS - Ciclos').api.getLastRow(), 1);
  // En una raíz recién creada el esquema predeterminado valida sin errores.
  const ids = [...new Set(catalogos)];
  assert.deepEqual(plano(s.validarTextoEsquema_(esquema.contenido, ids, null).errores), []);
  assert.deepEqual(plano(s.validarInstancia_(id).errores), []);
});

test('CA7: el nombre vacío o de más de 80 caracteres se rechaza sin crear nada', () => {
  const { s, drive } = entorno();
  const antes = drive.carpetas.size;
  ['', '   ', null, 'x'.repeat(81)].forEach(n => assert.match(mensaje(() => s.crearInstancia(n)), /^INSTANCIA: el nombre/));
  assert.equal(drive.carpetas.size, antes);
  assert.equal(drive.archivos.size, 0);
  assert.equal(s.crearInstancia('x'.repeat(80)).estado, 'sin_ciclo');
});

test('CA8/CA21: crear raíz → abrir ciclo → ok, con BD y Registro del ciclo según el esquema', () => {
  const { s, drive, id, ciclo } = conCiclo();
  assert.equal(ciclo.estado, 'ok');
  assert.equal(ciclo.ciclo, '2026-II');
  assert.equal(ciclo.url, 'https://script.google.com/macros/s/X/exec?instancia=' + id);
  const carpeta = carpetaCicloDe(drive, id);
  assert.deepEqual([...drive.carpetas.values()].filter(c => c.padre === carpeta.id).map(c => c.nombre).sort(), ['Consolidados', 'Plantillas']);
  const def = s.pestanasCicloInstancia_();
  const bd = bdDe(drive, id), reg = registroDe(drive, id);
  assert.deepEqual(nombresHojas(bd), plano(def.bd.map(d => d.nombre)));
  assert.ok(!nombresHojas(bd).includes('SYS - Esquema'));
  assert.ok(nombresHojas(bd).includes('SYS - Tareas'));
  assert.deepEqual(nombresHojas(reg), plano(def.registro.map(d => d.nombre)));
  assert.deepEqual(claveValor(bd.hojas.find(h => h.nombre === 'SYS - Ciclo')), { ID_CARPETA_INSTANCIA: id, ID_CICLO: '2026-II', VERSION_ESQUEMA: '4' });
  assert.equal(reg.hojas.find(h => h.nombre === 'SYS - Contexto').oculta, true);
  assert.deepEqual(reg.hojas.find(h => h.nombre === 'R - Journal').ocultas, [[1, 3]]);
  const fila = filas(raizDe(drive, id).api.getSheetByName('SYS - Ciclos'))[0];
  assert.deepEqual(fila.slice(0, 11), ['2026-II', 'Ciclo 2026-II', 'ACTIVO', '2026-08-17', '2026-12-31', carpeta.id, bd.id, reg.id,
    drive.hija(carpeta.id, 'Plantillas').id, drive.hija(carpeta.id, 'Consolidados').id, '4']);
  assert.ok(fila[11]);
  // CA6: la lista de una R - … sale de CFG - Catálogos de la instancia, no de las semillas.
  const catalogos = raizDe(drive, id).api.getSheetByName('CFG - Catálogos');
  catalogos.getRange(catalogos.getLastRow() + 1, 1, 1, 3).setValues([['carreras', 'CAR-NUE', 'Carrera nueva']]);
  s.repararInstancia(id);
  const carrera = registroDe(drive, id).hojas.find(h => h.nombre === 'R - Reg. Investigador');
  const columna = s.esquemaPredeterminadoExpandido_().captura.find(x => x.hoja === 'R - Reg. Investigador').columnas.indexOf('Carrera profesional') + 1;
  assert.ok(carrera.validaciones.find(v => v.columna === columna).lista.includes('Carrera nueva'));
});

test('CA8: abrirCiclo valida id y fechas, rechaza repetidos, un segundo activo y a los lectores', () => {
  const { s, drive, id } = creada();
  for (const datos of [{ ...CICLO, id: '2026-III' }, { ...CICLO, id: '26-II' }, { ...CICLO, fechaInicio: '2026-02-30' }, { ...CICLO, fechaFin: '31/12/2026' }, { ...CICLO, fechaFin: CICLO.fechaInicio }, null])
    assert.match(mensaje(() => s.abrirCiclo(id, datos)), /^VALIDACION: /, JSON.stringify(datos));
  assert.match(mensaje(() => s.abrirCiclo('corto', CICLO)), /^INSTANCIA: /);
  drive.estado.acceso = 'VIEW';
  assert.equal(mensaje(() => s.abrirCiclo(id, CICLO)), 'PERMISO: solo lectura');
  drive.estado.acceso = 'OWNER';
  assert.equal(s.abrirCiclo(id, CICLO).estado, 'ok');
  assert.equal(mensaje(() => s.abrirCiclo(id, CICLO)), 'INSTANCIA: el ciclo 2026-II ya existe');
  assert.equal(mensaje(() => s.abrirCiclo(id, { id: '2027-I', fechaInicio: '2027-03-01', fechaFin: '2027-07-01' })), 'INSTANCIA: ya hay un ciclo activo; ciérralo en la fase de ciclos');
  assert.equal([...drive.carpetas.values()].filter(c => c.padre === drive.hija(id, 'Ciclos').id).length, 1);
});

test('CA9/CA21: sin_ciclo; reparar en sin_ciclo repara solo la raíz y devuelve ciclo null', () => {
  const { s, drive, id, servida } = creada();
  const v = s.validarInstancia_(id);
  assert.equal(v.estado, 'sin_ciclo');
  assert.equal(v.cicloActivo, null);
  raizDe(drive, id).api.deleteSheet(raizDe(drive, id).api.getSheetByName('SYS - Usuarios'));
  assert.equal(s.validarInstancia_(id).estado, 'incompleta');
  const r = s.repararInstancia(id);
  assert.deepEqual([r.estado, r.ciclo, plano(r.creadas)], ['sin_ciclo', null, ['SYS - Usuarios']]);
  s.doGet({ parameter: { instancia: id, vista: 'tareas' } });
  assert.equal(servida[0].plantilla.nombre, 'vistas/Config');
  assert.equal(JSON.parse(servida[0].plantilla.datos).motivo.estado, 'sin_ciclo');
  assert.match(mensaje(() => s.obtenerParametrosSistema(id)), /^INSTANCIA: la instancia no tiene un ciclo activo/);
});

test('CA9/CA21: antigua (BD en la raíz o VERSION_ESTRUCTURA ≠ 2) se rechaza sin tocar nada', () => {
  const v1 = entorno();
  v1.drive.agregarArchivoHojas(ID, 'Empiria_Base_de_Datos');
  assert.equal(v1.s.validarInstancia_(ID).estado, 'antigua');
  const antes = v1.drive.estado.escrituras;
  assert.match(mensaje(() => v1.s.repararInstancia(ID)), /^INSTANCIA: la carpeta es de la versión 1; crea una raíz nueva$/);
  assert.match(mensaje(() => v1.s.abrirCiclo(ID, CICLO)), /^INSTANCIA: .*versión 1/);
  assert.equal(v1.drive.estado.escrituras, antes);
  const { s, drive, id } = creada();
  raizDe(drive, id).api.getSheetByName('SYS - Instancia').getRange(2, 2).setValue('1');
  assert.equal(s.validarInstancia_(id).estado, 'antigua');
});

test('CA9: esquema_invalido con su lista de errores; reparar y abrirCiclo lo rechazan', () => {
  const { s, drive, id } = creada();
  esquemaArchivo(drive, id).contenido = '{"version": 3, "tablas": []}';
  const v = s.validarInstancia_(id);
  assert.equal(v.estado, 'esquema_invalido');
  assert.ok(v.errores.length >= 2);
  assert.equal(mensaje(() => s.repararInstancia(id)), 'INSTANCIA: el esquema no es válido; corrígelo en Config');
  assert.equal(mensaje(() => s.abrirCiclo(id, CICLO)), 'INSTANCIA: el esquema no es válido; corrígelo en Config');
  // Sin esquema.json, reparar lo recrea desde el predeterminado.
  esquemaArchivo(drive, id).papelera = true;
  assert.equal(s.validarInstancia_(id).estado, 'incompleta');
  assert.equal(s.repararInstancia(id).estado, 'sin_ciclo');
  assert.deepEqual(JSON.parse(esquemaArchivo(drive, id).contenido), plano(s.ESQUEMA_PREDETERMINADO_));
});

test('CA11/CA21: una columna añadida al esquema llega a DB y R-; una quitada queda huérfana sin perder filas', () => {
  const { s, drive, id } = conCiclo();
  const bd = bdDe(drive, id).api;
  const journal = bd.getSheetByName('DB - Journal');
  const cols = encabezados(journal);
  journal.getRange(2, 1, 1, cols.length).setValues([cols.map(c => c === 'ID' ? 'J-1' : c === 'CUARTIL' ? 'Q1' : '')]);
  const esquema = JSON.parse(esquemaArchivo(drive, id).contenido);
  const tabla = esquema.tablas.find(t => t.destino === 'DB - Journal');
  tabla.columnas = tabla.columnas.filter(c => c.nombre !== 'CUARTIL').concat([{ nombre: 'DOI', tipo: 'url' }]);
  esquema.version = 5;
  esquemaArchivo(drive, id).contenido = JSON.stringify(esquema);
  const antes = s.validarInstancia_(id);
  assert.equal(antes.estado, 'incompleta');
  assert.ok(antes.faltantes.some(f => /DB - Journal.*DOI/.test(f)));
  const r = s.repararInstancia(id);
  assert.equal(r.estado, 'ok');
  assert.ok(r.columnasAnadidas.includes('DB - Journal: DOI'));
  assert.ok(r.avisos.some(a => /DB - Journal.*huérfana «CUARTIL»/.test(a)));
  const despues = encabezados(journal);
  assert.deepEqual(despues, cols.concat(['DOI']));
  const fila = journal.getRange(2, 1, 1, despues.length).getValues()[0];
  assert.deepEqual([fila[0], fila[despues.indexOf('CUARTIL')]], ['J-1', 'Q1']);
  const captura = registroDe(drive, id).api.getSheetByName('R - Journal');
  const columnasR = encabezados(captura);
  assert.ok(columnasR.includes('DOI'));
  assert.ok(!columnasR.includes('CUARTIL'));
  assert.deepEqual(columnasR, plano(s.expandirEsquema_(esquema).captura.find(x => x.hoja === 'R - Journal').columnas));
  assert.equal(claveValor(bdDe(drive, id).hojas.find(h => h.nombre === 'SYS - Ciclo')).VERSION_ESQUEMA, '5');
  assert.equal(filas(raizDe(drive, id).api.getSheetByName('SYS - Ciclos'))[0][10], '5');
});

test('CA11: una tabla quitada del esquema deja DB - y ACT - huérfanas y borra su R -', () => {
  const { s, drive, id } = conCiclo();
  const esquema = JSON.parse(esquemaArchivo(drive, id).contenido);
  esquema.tablas = esquema.tablas.filter(t => t.captura !== 'R - Semilleros');
  esquemaArchivo(drive, id).contenido = JSON.stringify(esquema);
  const r = s.repararInstancia(id);
  assert.equal(r.estado, 'ok');
  assert.ok(nombresHojas(bdDe(drive, id)).includes('DB - Semilleros'));
  assert.ok(nombresHojas(bdDe(drive, id)).includes('ACT - Semilleros'));
  assert.ok(!nombresHojas(registroDe(drive, id)).includes('R - Semilleros'));
  assert.ok(r.avisos.some(a => /DB - Semilleros.*huérfana/.test(a)));
  assert.ok(r.avisos.some(a => /ACT - Semilleros.*huérfana/.test(a)));
});

test('CA8/CA21: abrirCiclo interrumpido tras escribir la fila → reparar → ok, sin carpetas duplicadas', () => {
  const { s, drive, id } = creada();
  const completar = s.completarCicloInstancia_;
  s.completarCicloInstancia_ = () => { throw new Error('tiempo agotado'); };
  assert.match(mensaje(() => s.abrirCiclo(id, CICLO)), /tiempo agotado/);
  s.completarCicloInstancia_ = completar;
  const v = s.validarInstancia_(id);
  assert.equal(v.estado, 'incompleta');
  assert.equal(v.cicloActivo.id, '2026-II');
  assert.equal(mensaje(() => s.abrirCiclo(id, CICLO)), 'INSTANCIA: el ciclo 2026-II ya existe');
  assert.equal(s.repararInstancia(id).estado, 'ok');
  const ciclos = drive.hija(id, 'Ciclos').id;
  assert.equal([...drive.carpetas.values()].filter(c => c.padre === ciclos && !c.papelera).length, 1);
  assert.equal(drive.librosDe(carpetaCicloDe(drive, id).id).length, 2);
});

test('CA9: la carpeta del ciclo activo borrada da incompleta y reparar la recrea', () => {
  const { s, drive, id } = conCiclo();
  carpetaCicloDe(drive, id).papelera = true;
  const v = s.validarInstancia_(id);
  assert.equal(v.estado, 'incompleta');
  assert.deepEqual(plano(v.faltantes), ['Carpeta Ciclos/2026-II']);
  assert.equal(s.repararInstancia(id).estado, 'ok');
  assert.equal(s.validarInstancia_(id).estado, 'ok');
});

test('CA11: reparar recrea solo la pestaña borrada y conserva las filas; repetirlo no toca la BD', () => {
  const { s, drive, id } = conCiclo();
  const bd = bdDe(drive, id);
  bd.api.getSheetByName('SYS - Personas').getRange(2, 1, 1, 1).setValues([['P-1']]);
  bd.api.deleteSheet(bd.api.getSheetByName('SYS - Errores'));
  const v = s.validarInstancia_(id);
  assert.equal(v.estado, 'incompleta');
  assert.deepEqual(plano(v.faltantes), ['Pestaña SYS - Errores (Empiria_Base_de_Datos (ciclo 2026-II))']);
  const antes = bd.hojas.map(h => h.api);
  const r = s.repararInstancia(id);
  assert.equal(r.estado, 'ok');
  assert.deepEqual(plano(r.creadas), ['SYS - Errores']);
  assert.equal(bd.hojas.length, antes.length + 1);
  assert.equal(bd.api.getSheetByName('SYS - Personas').getRange(2, 1).getValues()[0][0], 'P-1');
  const escrituras = [bd.escrituras, raizDe(drive, id).escrituras], libros = drive.libros.size, carpetas = drive.carpetas.size;
  assert.equal(s.repararInstancia(id).estado, 'ok');
  assert.deepEqual([bd.escrituras, raizDe(drive, id).escrituras, drive.libros.size, drive.carpetas.size], [...escrituras, libros, carpetas]);
});

test('CA10: encabezados en otro orden valen; repetidos son inválidos; R - desordenada se repara', () => {
  const { s, drive, id } = conCiclo();
  const journal = bdDe(drive, id).api.getSheetByName('DB - Journal');
  const cols = encabezados(journal);
  journal.getRange(1, 1, 1, cols.length).setValues([[cols[1], cols[0], ...cols.slice(2)]]);
  journal.insertColumnsAfter(journal.getMaxColumns(), 2);
  journal.getRange(1, cols.length + 1).setValue('Notas propias');
  let v = s.validarInstancia_(id);
  assert.equal(v.estado, 'ok');
  assert.ok(v.avisos.some(a => /DB - Journal.*huérfana «Notas propias»/.test(a)));
  const captura = registroDe(drive, id).api.getSheetByName('R - Journal');
  const r = encabezados(captura);
  captura.getRange(1, 4, 1, 2).setValues([[r[4], r[3]]]);
  assert.equal(s.validarInstancia_(id).estado, 'incompleta');
  assert.equal(s.repararInstancia(id).estado, 'ok');
  journal.getRange(1, cols.length + 2).setValue(cols[0]);
  v = s.validarInstancia_(id);
  assert.equal(v.estado, 'incompleta');
  assert.match(v.invalidos[0], /DB - Journal.*repetida/);
  assert.equal(s.repararInstancia(id).estado, 'incompleta');
});

test('CA9: ambigua (dos Empiria_Instancia) y ajena (raíz o ciclo de otra instancia) se rechazan sin tocar nada', () => {
  const a = creada();
  a.drive.agregarArchivoHojas(a.id, 'Empiria_Instancia');
  assert.equal(a.s.validarInstancia_(a.id).estado, 'ambigua');
  let antes = a.drive.estado.escrituras;
  assert.match(mensaje(() => a.s.repararInstancia(a.id)), /^INSTANCIA: .*ambigua/);
  assert.equal(a.drive.estado.escrituras, antes);

  const b = creada();
  const otra = b.s.crearInstancia('Otra');
  raizDe(b.drive, b.id).api.getSheetByName('SYS - Instancia').getRange(3, 2).setValue(otra.id);
  assert.equal(b.s.validarInstancia_(b.id).estado, 'ajena');
  antes = b.drive.estado.escrituras;
  assert.match(mensaje(() => b.s.repararInstancia(b.id)), /^INSTANCIA: .*ajena/);
  assert.equal(b.drive.estado.escrituras, antes);

  const c = conCiclo();
  bdDe(c.drive, c.id).api.getSheetByName('SYS - Ciclo').getRange(2, 2).setValue(otra.id);
  assert.equal(c.s.validarInstancia_(c.id).estado, 'ajena');
});

test('CA11: con acceso de lector validar marca editable=false y reparar da PERMISO', () => {
  const { s, drive, id } = conCiclo();
  bdDe(drive, id).api.deleteSheet(bdDe(drive, id).api.getSheetByName('SYS - Errores'));
  drive.estado.acceso = 'VIEW';
  const v = s.validarInstancia_(id);
  assert.equal(v.editable, false);
  assert.equal(v.estado, 'incompleta');
  const antes = drive.estado.escrituras;
  assert.equal(mensaje(() => s.repararInstancia(id)), 'PERMISO: solo lectura');
  assert.equal(drive.estado.escrituras, antes);
});

test('CA12: doGet con la instancia lista inyecta datos del ciclo; vista=config sirve Config', () => {
  const { s, servida, id, drive } = conCiclo('Grupo A');
  s.doGet({ parameter: { instancia: id } });
  assert.equal(servida[0].plantilla.nombre, 'vistas/Inicio');
  const datos = JSON.parse(servida[0].plantilla.datos);
  assert.deepEqual(datos.instancia, { id, nombre: 'Empiria · Grupo A', editable: true, urlPlantillas: 'https://drive.google.com/drive/folders/' + drive.hija(carpetaCicloDe(drive, id).id, 'Plantillas').id });
  assert.equal(datos.urlApp, 'https://script.google.com/macros/s/X/exec');
  assert.deepEqual(datos.usuario, { correo: 'u@example.com', rol: 'director' });
  assert.deepEqual(datos.ciclos, { lista: [{ nombre: 'Ciclo 2026-II', estado: 'ACTIVO' }], vigente: 'Ciclo 2026-II' });
  assert.equal(datos.ciclo, 'Ciclo 2026-II');
  assert.equal(datos.configuracionInicial.disponible, true);
  assert.deepEqual(plano(datos.configuracionInicial.datos.parametros).map(p => p.codigo), ['HORA_ENTREGA', 'INSTRUCCIONES_TAREA', 'MAX_PLANTILLAS']);
  s.doGet({ parameter: { instancia: id, vista: 'config' } });
  assert.equal(servida[1].plantilla.nombre, 'vistas/Config');
  const motivo = JSON.parse(servida[1].plantilla.datos).motivo;
  assert.equal(motivo.estado, 'ok');
  assert.equal(motivo.url, 'https://script.google.com/macros/s/X/exec?instancia=' + id);
});

test('CA9: doGet con instancia incompleta o esquema inválido sirve Config con su lista', () => {
  const { s, servida, id, drive } = conCiclo();
  bdDe(drive, id).api.deleteSheet(bdDe(drive, id).api.getSheetByName('SYS - Errores'));
  s.doGet({ parameter: { instancia: id } });
  const m = JSON.parse(servida[0].plantilla.datos).motivo;
  assert.equal(servida[0].plantilla.nombre, 'vistas/Config');
  assert.deepEqual([m.estado, m.editable, m.faltantes.length], ['incompleta', true, 1]);
  esquemaArchivo(drive, id).contenido = '{';
  s.doGet({ parameter: { instancia: id } });
  const e = JSON.parse(servida[1].plantilla.datos).motivo;
  assert.equal(e.estado, 'esquema_invalido');
  assert.match(e.errores[0], /^JSON ilegible/);
});

test('crear, abrir ciclo y reparar se serializan con LockService.getUserLock', () => {
  const e = entorno();
  const original = e.s.LockService.getUserLock;
  let activo = 0, usos = 0;
  e.s.LockService = { getUserLock: () => ({ waitLock() { activo++; usos++; if (activo > 1) throw new Error('timeout'); }, releaseLock() { activo--; } }) };
  const id = e.s.crearInstancia('X').id;
  e.s.abrirCiclo(id, CICLO);
  e.s.repararInstancia(id);
  assert.equal(usos, 3);
  assert.equal(activo, 0);
  e.s.LockService = { getUserLock: () => ({ waitLock() { throw new Error('timeout'); }, releaseLock() { throw new Error('no debe liberarse'); } }) };
  assert.equal(mensaje(() => e.s.crearInstancia('Y')), 'INSTANCIA: operación en curso');
  assert.equal(mensaje(() => e.s.repararInstancia('Z'.repeat(25))), 'INSTANCIA: operación en curso');
  assert.equal(mensaje(() => e.s.abrirCiclo(id, { ...CICLO, id: '2027-I' })), 'INSTANCIA: operación en curso');
  assert.ok(original);
});

test('las tablas DB - / ACT - generadas superan el preflight de RegistroRecoleccion', () => {
  const { s } = entorno();
  const { bd } = s.pestanasCicloInstancia_();
  const porNombre = Object.fromEntries(bd.map(d => [d.nombre, d.columnas]));
  bd.forEach(d => assert.ok(d.columnas.every((n, i) => n && d.columnas.indexOf(n) === i), 'encabezados únicos y no vacíos en ' + d.nombre));
  const contexto = { idClase: 'c', idTarea: 't', idEntrega: 'e', idArchivo: 'a' };
  const preflight = r => {
    const destino = s.destinoCapturaRegistro_(r, { filas: [{ 'ID clase Classroom': 'c', 'ID tarea Classroom': 't', 'ID entrega Classroom': 'e', 'ID archivo copia': 'a', 'Sección origen': r.valores[1], 'ID registro origen': r.valores[2], 'ID registro destino': 'BD-1', 'ID contribución canónica': 'CON-1' }] }, contexto);
    const nombre = r.contrato.destino || (r.seccion === 'R - Participantes' ? 'SYS - Participantes' : String(r.valores[1]).replace(/^R - /, 'ACT - '));
    assert.equal(destino.tabla, nombre);
    const cols = porNombre[nombre];
    assert.ok(cols, 'existe la tabla ' + nombre);
    assert.ok(cols.indexOf(destino.clave) !== -1, 'DESTINO_SIN_ID_ESTABLE en ' + nombre);
    if (r.contrato.destino) assert.ok(r.contrato.columnas.slice(3, -3).every(n => cols.indexOf(n) !== -1), 'DESTINO_INCOMPATIBLE en ' + nombre);
    // Las columnas de metadatos que escribe el recolector existen en toda tabla de datos.
    if (nombre !== 'SYS - Participantes') ['ID investigador (registrante)', 'Ciclo académico', 'Fecha última actualización', 'Fuente', 'Estado de validación', 'ID origen'].forEach(n => assert.ok(cols.indexOf(n) !== -1, n + ' en ' + nombre));
  };
  const esq = s.esquemaPredeterminadoExpandido_();
  esq.captura.forEach(sec => {
    const contrato = s.contratoSeccionRegistro_(sec.hoja, esq);
    preflight({ seccion: sec.hoja, contrato, valores: contrato.columnas.map(() => 'x') });
  });
  ['R - Proyectos internos', 'R - Semilleros', 'R - Grupo Investigación'].forEach(padre => {
    const contrato = s.contratoSeccionRegistro_('R - Actividades', esq);
    const valores = contrato.columnas.map(() => 'x'); valores[1] = padre; valores[2] = 'ID-P';
    preflight({ seccion: 'R - Actividades', contrato, valores });
  });
  const part = s.contratoSeccionRegistro_('R - Participantes', esq);
  const valores = part.columnas.map(() => 'x'); valores[1] = 'R - Journal'; valores[2] = 'ID-P';
  preflight({ seccion: 'R - Participantes', contrato: part, valores });
});

test('Config: crear, reparar y «Abrir el primer ciclo»', () => {
  const html = fs.readFileSync(path.join(raiz, 'src/vistas/Config.html'), 'utf8');
  assert.match(html, /crearInstancia/);
  assert.match(html, /repararInstancia/);
  assert.match(html, /Generar lo que falta/);
  assert.match(html, /abrirCiclo/);
  assert.match(html, /Abrir el primer ciclo/);
  assert.doesNotMatch(html, /innerHTML/);
});

// ---- Fase 2, corte 4: editor del esquema (CA18, CA21) ----
const esquemaTexto = (drive, id) => JSON.parse(esquemaArchivo(drive, id).contenido);
const conColumna = (esquema, columna) => {
  const copia = JSON.parse(JSON.stringify(esquema));
  copia.tablas.find(t => t.destino === 'DB - Journal').columnas.push(columna);
  return copia;
};

test('CA18/CA21: esquema guardado inválido → guardar uno válido → ok, escribiendo antes de reparar', () => {
  const { s, drive, id } = conCiclo();
  const bueno = esquemaTexto(drive, id);
  esquemaArchivo(drive, id).contenido = '{"version": 3, "tablas": []}';
  assert.equal(s.validarInstancia_(id).estado, 'esquema_invalido');
  const o = s.obtenerEsquema(id);
  assert.ok(o.errores.length >= 2);
  assert.deepEqual([o.puedeEditar, o.tareasPublicadas], [true, 0]);
  assert.equal(o.texto, '{"version": 3, "tablas": []}');
  // Un texto inválido no escribe ni repara.
  const antes = drive.estado.escrituras;
  const malo = s.guardarEsquema(id, '{"version": 4}');
  assert.ok(malo.errores.length);
  assert.equal(malo.reparacion, null);
  assert.equal(drive.estado.escrituras, antes);
  assert.deepEqual(plano(s.validarEsquema(id, '{"version": 4}').errores), plano(malo.errores));
  assert.equal(drive.estado.escrituras, antes);
  // Uno válido sale de esquema_invalido y el ciclo queda ok.
  const r = s.guardarEsquema(id, JSON.stringify(conColumna(bueno, { nombre: 'DOI', tipo: 'url' })));
  assert.deepEqual(plano(r.errores), []);
  // El ciclo se abrió con la versión 4 (SYS - Ciclos): la nueva no puede repetirla.
  assert.equal(r.version, 5);
  assert.equal(r.instancia.estado, 'ok');
  assert.ok(r.reparacion.columnasAnadidas.some(c => /DB - Journal.*DOI/.test(c)), JSON.stringify(r.reparacion));
  assert.equal(esquemaTexto(drive, id).version, 5);
  assert.ok(encabezados(bdDe(drive, id).api.getSheetByName('DB - Journal')).includes('DOI'));
  assert.equal(s.validarInstancia_(id).estado, 'ok');
});

test('CA18: version = guardada + 1 solo con diferencias; sin ellas no escribe pero sí repara; avisos de huérfanas', () => {
  const { s, drive, id } = conCiclo();
  const base = esquemaTexto(drive, id);
  assert.equal(base.version, 4);
  // Reformatear (otro orden de claves y espacios) no sube la versión ni escribe.
  const reformateado = JSON.stringify({ tablas: base.tablas, version: 4 });
  bdDe(drive, id).api.deleteSheet(bdDe(drive, id).api.getSheetByName('SYS - Errores'));
  assert.equal(s.validarInstancia_(id).estado, 'incompleta');
  const contenido = esquemaArchivo(drive, id).contenido;
  const iguales = s.guardarEsquema(id, reformateado);
  assert.equal(iguales.version, 4);
  assert.equal(iguales.instancia.estado, 'ok');
  assert.equal(esquemaArchivo(drive, id).contenido, contenido);
  // Con diferencias sube la versión y avisa de las columnas quitadas.
  const quitada = JSON.parse(JSON.stringify(base));
  const tabla = quitada.tablas.find(t => t.destino === 'DB - Journal');
  const nombre = tabla.columnas[0].nombre;
  tabla.columnas = tabla.columnas.slice(1);
  const avisos = s.validarEsquema(id, JSON.stringify(quitada)).avisos;
  assert.ok(avisos.some(a => a.includes('«' + nombre + '»')), JSON.stringify(avisos));
  const r = s.guardarEsquema(id, JSON.stringify(quitada));
  assert.equal(r.version, 5);
  assert.equal(esquemaTexto(drive, id).version, 5);
  assert.deepEqual(plano(r.avisos), plano(avisos));
  assert.equal(s.restaurarEsquema(id).version, 6);
  assert.equal(s.obtenerEsquema(id).version, 6);
});

test('CA18/CA21: guardar en sin_ciclo repara solo la raíz; restaurar devuelve el predeterminado', () => {
  const { s, drive, id } = creada();
  const nuevo = conColumna(esquemaTexto(drive, id), { nombre: 'DOI' });
  const r = s.guardarEsquema(id, JSON.stringify(nuevo));
  assert.deepEqual([r.version, r.reparacion.ciclo, r.instancia.estado], [5, null, 'sin_ciclo']);
  assert.equal(s.obtenerEsquema(id).tareasPublicadas, 0);
  const restaurado = s.restaurarEsquema(id);
  assert.equal(restaurado.version, 6);
  assert.deepEqual(plano(esquemaTexto(drive, id).tablas), plano(s.ESQUEMA_PREDETERMINADO_.tablas));
});

test('CA18: tareasPublicadas cuenta solo las filas Completado del ciclo activo', () => {
  const { s, drive, id } = conCiclo();
  const hoja = bdDe(drive, id).api.getSheetByName('SYS - Tareas');
  const cols = encabezados(hoja);
  const fila = estado => cols.map(c => c === 'Estado' ? estado : c === 'ID tarea' ? 'T-' + estado : '');
  hoja.getRange(2, 1, 2, cols.length).setValues([fila('Completado'), fila('Cancelado')]);
  assert.equal(s.obtenerEsquema(id).tareasPublicadas, 1);
});

test('CA18: lectores leen y validan pero no escriben; formato, acceso y estados no editables se rechazan; guardar se serializa', () => {
  const { s, drive, id } = conCiclo();
  drive.estado.acceso = 'VIEW';
  const o = s.obtenerEsquema(id);
  assert.equal(o.puedeEditar, false);
  assert.deepEqual(plano(s.validarEsquema(id, o.texto).errores), []);
  const antes = drive.estado.escrituras;
  assert.equal(mensaje(() => s.guardarEsquema(id, o.texto)), 'PERMISO: solo lectura');
  assert.equal(mensaje(() => s.restaurarEsquema(id)), 'PERMISO: solo lectura');
  assert.equal(drive.estado.escrituras, antes);
  ['obtenerEsquema', 'validarEsquema', 'guardarEsquema', 'restaurarEsquema'].forEach(f =>
    assert.match(mensaje(() => s[f]('corto', '{}')), /^INSTANCIA: identificador no válido$/, f));
  assert.match(mensaje(() => s.obtenerEsquema('Z'.repeat(25))), /^INSTANCIA: no encontrada o sin acceso$/);
  const v1 = entorno();
  v1.drive.agregarArchivoHojas(ID, 'Empiria_Base_de_Datos');
  assert.match(mensaje(() => v1.s.obtenerEsquema(ID)), /^INSTANCIA: .*versión 1/);
  v1.s.LockService = { getUserLock: () => ({ waitLock() { throw new Error('timeout'); }, releaseLock() { throw new Error('no debe liberarse'); } }) };
  assert.equal(mensaje(() => v1.s.guardarEsquema(ID, '{}')), 'INSTANCIA: operación en curso');
});

test('CA20: guardar y aplicar con una R - … como primera pestaña del registro (orden real de Apps Script)', () => {
  const { s, drive, id } = conCiclo();
  const registro = registroDe(drive, id);
  const i = registro.hojas.findIndex(h => /^R - /.test(h.nombre));
  registro.hojas.unshift(...registro.hojas.splice(i, 1));
  const r = s.guardarEsquema(id, JSON.stringify(conColumna(esquemaTexto(drive, id), { nombre: 'DOI', tipo: 'url' })));
  assert.equal(r.instancia.estado, 'ok');
  assert.ok(encabezados(registro.api.getSheetByName('R - Journal')).includes('DOI'));
  assert.ok(encabezados(bdDe(drive, id).api.getSheetByName('DB - Journal')).includes('DOI'));
});
