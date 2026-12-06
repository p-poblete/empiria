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
  s.validarInstancia_ = () => ({ estado: 'ok', nombre: 'Mi instancia', editable: true, faltantes: [], invalidos: [], ids: {} });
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

// ---- Corte 2: creación, validación completa y reparación ----
function creada(nombre = 'Prueba') {
  const e = entorno();
  const r = e.s.crearInstancia(nombre);
  return Object.assign(e, { r, id: r.id });
}
const nombresHojas = libro => libro.hojas.map(h => h.nombre);
const plano = x => JSON.parse(JSON.stringify(x));
const mensaje = f => { try { f(); } catch (e) { return e.message; } return null; };

test('CA6: crear genera la estructura completa y validar da ok con enlace', () => {
  const { s, drive, r, id } = creada('Mi grupo');
  assert.equal(r.estado, 'ok');
  assert.deepEqual(plano([r.faltantes, r.invalidos]), [[], []]);
  assert.equal(r.url, 'https://script.google.com/macros/s/X/exec?instancia=' + id);
  assert.equal(drive.carpeta(id).nombre, 'Empiria · Mi grupo');
  assert.equal(drive.carpeta(id).padre, drive.DriveApp.getRootFolder().getId());
  const subs = [...drive.carpetas.values()].filter(c => c.padre === id).map(c => c.nombre).sort();
  assert.deepEqual(subs, ['Consolidados', 'Plantillas']);
  const def = s.pestanasRequeridasInstancia_();
  const bd = drive.libroPorNombre(id, 'Empiria_Base_de_Datos'), reg = drive.libroPorNombre(id, 'Empiria_Registro');
  assert.deepEqual(nombresHojas(bd), plano(def.bd.map(d => d.nombre)));
  assert.deepEqual(nombresHojas(reg), plano(def.registro.map(d => d.nombre)));
  const sys = bd.hojas.find(h => h.nombre === 'SYS - Instancia');
  assert.equal(sys.oculta, true);
  const valores = Object.fromEntries(sys.api.getRange(2, 1, 6, 2).getValues());
  assert.deepEqual(Object.keys(valores), ['VERSION_ESTRUCTURA', 'ID_CARPETA', 'ID_REGISTRO', 'ID_CARPETA_PLANTILLAS', 'ID_CARPETA_CONSOLIDADOS', 'FECHA_CREACION']);
  assert.equal(valores.ID_CARPETA, id);
  assert.equal(valores.ID_REGISTRO, reg.id);
  assert.deepEqual(bd.hojas.find(h => h.nombre === 'CFG - Parámetros').api.getRange(2, 1, 1, 7).getValues()[0].slice(0, 2), ['CICLO_VIGENTE', '2026-II']);
  assert.equal(bd.hojas.find(h => h.nombre === 'CFG - Catálogos').api.getLastRow(), 1 + 5 + 10 + 11 + 21 + 3 + 3 + 3 + 8 + 4 + 3);
  assert.equal(reg.hojas.find(h => h.nombre === 'SYS - Contexto').oculta, true);
  assert.deepEqual(reg.hojas.find(h => h.nombre === 'R - Journal').ocultas, [[1, 3]]);
  assert.equal(s.validarInstancia_(id).editable, true);
});

test('CA6: el nombre vacío o de más de 80 caracteres se rechaza sin crear nada', () => {
  const { s, drive } = entorno();
  const antes = drive.carpetas.size;
  ['', '   ', null, 'x'.repeat(81)].forEach(n => assert.match(mensaje(() => s.crearInstancia(n)), /^INSTANCIA: el nombre/));
  assert.equal(drive.carpetas.size, antes);
  assert.equal(drive.archivos.size, 0);
  assert.equal(s.crearInstancia('x'.repeat(80)).estado, 'ok');
});

test('CA3: carpeta incompleta lista faltantes; CA7: reparar recrea solo la pestaña borrada', () => {
  const { s, drive, id } = creada();
  const bd = drive.libroPorNombre(id, 'Empiria_Base_de_Datos');
  bd.api.getSheetByName('SYS - Personas').getRange(2, 1, 1, 1).setValues([['P-1']]);
  bd.api.deleteSheet(bd.api.getSheetByName('CFG - Catálogos'));
  const v = s.validarInstancia_(id);
  assert.equal(v.estado, 'incompleta');
  assert.deepEqual(plano(v.faltantes), ['Pestaña CFG - Catálogos (Empiria_Base_de_Datos)']);
  const antes = bd.hojas.map(h => h.api);
  const r = s.repararInstancia(id);
  assert.equal(r.estado, 'ok');
  assert.equal(bd.hojas.length, antes.length + 1);
  assert.deepEqual(antes.filter(a => !bd.hojas.some(h => h.api === a)), []);
  assert.equal(bd.api.getSheetByName('SYS - Personas').getRange(2, 1).getValues()[0][0], 'P-1');
});

test('CA7: la segunda reparación seguida no escribe nada', () => {
  const { s, drive, id } = creada();
  const bd = drive.libroPorNombre(id, 'Empiria_Base_de_Datos');
  bd.api.deleteSheet(bd.api.getSheetByName('SYS - Errores'));
  s.repararInstancia(id);
  const escrituras = drive.estado.escrituras, hojas = drive.libros.size, carpetas = drive.carpetas.size;
  assert.equal(s.repararInstancia(id).estado, 'ok');
  assert.deepEqual([drive.estado.escrituras, drive.libros.size, drive.carpetas.size], [escrituras, hojas, carpetas]);
});

test('CA7: reparar recrea carpeta y archivo ausentes y reescribe sus IDs en SYS - Instancia', () => {
  const { s, drive, id } = creada();
  const reg = drive.libroPorNombre(id, 'Empiria_Registro');
  drive.archivos.get(reg.id).papelera = true;
  [...drive.carpetas.values()].find(c => c.nombre === 'Plantillas').papelera = true;
  assert.deepEqual(plano(s.validarInstancia_(id).faltantes.filter(f => /Archivo|Carpeta/.test(f))), ['Archivo Empiria_Registro', 'Carpeta Plantillas']);
  const r = s.repararInstancia(id);
  assert.equal(r.estado, 'ok');
  assert.notEqual(r.ids.registro, reg.id);
  const sys = drive.libroPorNombre(id, 'Empiria_Base_de_Datos').api.getSheetByName('SYS - Instancia').getRange(2, 1, 6, 2).getValues();
  assert.equal(Object.fromEntries(sys).ID_REGISTRO, r.ids.registro);
});

test('CA8: encabezados alterados dan inválido y la reparación no los sobrescribe', () => {
  const { s, drive, id } = creada();
  const bd = drive.libroPorNombre(id, 'Empiria_Base_de_Datos');
  bd.api.getSheetByName('DB - Journal').getRange(1, 2, 1, 1).setValues([['otro']]);
  bd.api.deleteSheet(bd.api.getSheetByName('SYS - Errores'));
  const v = s.validarInstancia_(id);
  assert.equal(v.estado, 'incompleta');
  assert.equal(v.invalidos.length, 1);
  assert.match(v.invalidos[0], /DB - Journal/);
  const r = s.repararInstancia(id);
  assert.equal(r.estado, 'incompleta');
  assert.deepEqual(plano(r.faltantes), []);
  assert.equal(bd.api.getSheetByName('DB - Journal').getRange(1, 2).getValues()[0][0], 'otro');
  assert.ok(bd.api.getSheetByName('SYS - Errores'));
});

test('CA7b: ambigua (dos bases de datos) y ajena se rechazan sin tocar nada', () => {
  const a = creada();
  a.drive.agregarArchivoHojas(a.id, 'Empiria_Base_de_Datos');
  assert.equal(a.s.validarInstancia_(a.id).estado, 'ambigua');
  let antes = a.drive.estado.escrituras;
  assert.match(mensaje(() => a.s.repararInstancia(a.id)), /^INSTANCIA: .*ambigua/);
  assert.equal(a.drive.estado.escrituras, antes);

  const b = creada();
  const otra = b.s.crearInstancia('Otra');
  const sys = b.drive.libroPorNombre(b.id, 'Empiria_Base_de_Datos').api.getSheetByName('SYS - Instancia');
  sys.getRange(3, 2).setValue(otra.id);
  assert.equal(b.s.validarInstancia_(b.id).estado, 'ajena');
  antes = b.drive.estado.escrituras;
  assert.match(mensaje(() => b.s.repararInstancia(b.id)), /^INSTANCIA: .*ajena/);
  assert.equal(b.drive.estado.escrituras, antes);
});

test('CA10b: con acceso de lector validar marca editable=false y reparar da PERMISO', () => {
  const { s, drive, id } = creada();
  drive.libroPorNombre(id, 'Empiria_Base_de_Datos').api.deleteSheet(drive.libroPorNombre(id, 'Empiria_Base_de_Datos').api.getSheetByName('SYS - Errores'));
  drive.estado.acceso = 'VIEW';
  const v = s.validarInstancia_(id);
  assert.equal(v.editable, false);
  assert.equal(v.estado, 'incompleta');
  const antes = drive.estado.escrituras;
  assert.equal(mensaje(() => s.repararInstancia(id)), 'PERMISO: solo lectura');
  assert.equal(drive.estado.escrituras, antes);
});

test('CA4: doGet con instancia creada inyecta id, nombre, editable, correo y urlApp reales', () => {
  const { s, servida, id, drive } = creada('Grupo A');
  s.doGet({ parameter: { instancia: id } });
  assert.equal(servida[0].plantilla.nombre, 'vistas/Inicio');
  const plantillas = [...drive.carpetas.values()].find(c => c.padre === id && c.nombre === 'Plantillas').id;
  const datos = JSON.parse(servida[0].plantilla.datos);
  assert.deepEqual(datos.instancia, { id, nombre: 'Empiria · Grupo A', editable: true, urlPlantillas: 'https://drive.google.com/drive/folders/' + plantillas });
  assert.equal(datos.urlApp, 'https://script.google.com/macros/s/X/exec');
  assert.deepEqual(datos.usuario, { correo: 'u@example.com' });
  const inicial = datos.configuracionInicial;
  assert.equal(inicial.disponible, true);
  assert.deepEqual(inicial.datos.parametros.map(p => [p.codigo, p.valor, p.editable]), [['CICLO_VIGENTE', '2026-II', true]]);
});

test('CA3: doGet con instancia incompleta sirve Config con faltantes, invalidos y editable', () => {
  const { s, servida, id, drive } = creada();
  drive.libroPorNombre(id, 'Empiria_Base_de_Datos').api.deleteSheet(drive.libroPorNombre(id, 'Empiria_Base_de_Datos').api.getSheetByName('SYS - Errores'));
  s.doGet({ parameter: { instancia: id } });
  const m = JSON.parse(servida[0].plantilla.datos).motivo;
  assert.equal(servida[0].plantilla.nombre, 'vistas/Config');
  assert.equal(m.estado, 'incompleta');
  assert.equal(m.editable, true);
  assert.equal(m.faltantes.length, 1);
});

test('crear y reparar se serializan con LockService.getUserLock', () => {
  const e = entorno();
  const original = e.s.LockService.getUserLock;
  let activo = 0, usos = 0;
  e.s.LockService = { getUserLock: () => ({ waitLock() { activo++; usos++; if (activo > 1) throw new Error('timeout'); }, releaseLock() { activo--; } }) };
  e.s.crearInstancia('X');
  assert.equal(usos, 1);
  assert.equal(activo, 0);
  e.s.LockService = { getUserLock: () => ({ waitLock() { throw new Error('timeout'); }, releaseLock() { throw new Error('no debe liberarse'); } }) };
  assert.equal(mensaje(() => e.s.crearInstancia('Y')), 'INSTANCIA: operación en curso');
  assert.equal(mensaje(() => e.s.repararInstancia('Z'.repeat(25))), 'INSTANCIA: operación en curso');
  assert.ok(original);
});

test('las tablas DB - / ACT - generadas superan el preflight de RegistroRecoleccion', () => {
  const { s } = entorno();
  const { bd } = s.pestanasRequeridasInstancia_();
  const encabezados = Object.fromEntries(bd.map(d => [d.nombre, d.columnas]));
  bd.forEach(d => assert.ok(d.columnas.every((n, i) => n && d.columnas.indexOf(n) === i), 'encabezados únicos y no vacíos en ' + d.nombre));
  const contexto = { idClase: 'c', idTarea: 't', idEntrega: 'e', idArchivo: 'a' };
  const preflight = r => {
    const destino = s.destinoCapturaRegistro_(r, { filas: [{ 'ID clase Classroom': 'c', 'ID tarea Classroom': 't', 'ID entrega Classroom': 'e', 'ID archivo copia': 'a', 'Sección origen': r.valores[1], 'ID registro origen': r.valores[2], 'ID registro destino': 'BD-1', 'ID contribución canónica': 'CON-1' }] }, contexto);
    const nombre = r.contrato.destino || (r.seccion === 'R - Participantes' ? 'SYS - Participantes' : String(r.valores[1]).replace(/^R - /, 'ACT - '));
    assert.equal(destino.tabla, nombre);
    const cols = encabezados[nombre];
    assert.ok(cols, 'existe la tabla ' + nombre);
    assert.ok(cols.indexOf(destino.clave) !== -1, 'DESTINO_SIN_ID_ESTABLE en ' + nombre);
    if (r.contrato.destino) assert.ok(r.contrato.columnas.slice(3, -3).every(n => cols.indexOf(n) !== -1), 'DESTINO_INCOMPATIBLE en ' + nombre);
    // Las columnas de metadatos que escribe el recolector existen en toda tabla de datos.
    if (nombre !== 'SYS - Participantes') ['ID investigador (registrante)', 'Ciclo académico', 'Fecha última actualización', 'Fuente', 'Estado de validación', 'ID origen'].forEach(n => assert.ok(cols.indexOf(n) !== -1, n + ' en ' + nombre));
  };
  s.ESQUEMA_REGISTRO.captura.forEach(sec => {
    const contrato = s.contratoSeccionRegistro_(sec.hoja);
    preflight({ seccion: sec.hoja, contrato, valores: contrato.columnas.map(() => 'x') });
  });
  ['R - Proyectos internos', 'R - Semilleros', 'R - Grupo Investigación'].forEach(padre => {
    const contrato = s.contratoSeccionRegistro_('R - Actividades');
    const valores = contrato.columnas.map(() => 'x'); valores[1] = padre; valores[2] = 'ID-P';
    preflight({ seccion: 'R - Actividades', contrato, valores });
  });
  const part = s.contratoSeccionRegistro_('R - Participantes');
  const valores = part.columnas.map(() => 'x'); valores[1] = 'R - Journal'; valores[2] = 'ID-P';
  preflight({ seccion: 'R - Participantes', contrato: part, valores });
});

test('Config: «Crear instancia» habilitado y «Generar lo que falta» condicionado', () => {
  const html = fs.readFileSync(path.join(raiz, 'src/vistas/Config.html'), 'utf8');
  assert.match(html, /crearInstancia/);
  assert.match(html, /repararInstancia/);
  assert.match(html, /Generar lo que falta/);
});
