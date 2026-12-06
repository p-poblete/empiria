const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { servidorDemo, servidorConInstancia } = require('./soporte.cjs');
const { generar, destino, origen } = require('../scripts/compilar-esquema.cjs');

const clonar = v => JSON.parse(JSON.stringify(v));
const s = servidorDemo();
const predeterminado = JSON.parse(fs.readFileSync(origen, 'utf8'));
const CATALOGOS = ['carreras', 'lineasInvestigacion', 'categoriasDocente', 'dedicaciones', 'nivelesRenacyt', 'cuartiles'];
const validar = (obj, anterior = null, ids = CATALOGOS) => clonar(s.validarEsquema_(obj, ids, anterior));
// Esquema mínimo válido con las dos tablas obligatorias.
const minimo = () => ({ version: 4, tablas: [
  { captura: 'R - Reg. Investigador', destino: 'DB - Reg. Investigador', columnas: [{ nombre: 'DNI' }] },
  { captura: 'R - Base', destino: 'DB - Base', columnas: [{ nombre: 'Valor' }] }
] });
const conError = (obj, patron) => {
  const r = validar(obj);
  assert.ok(r.errores.some(e => patron.test(e)), 'se esperaba ' + patron + ' en ' + JSON.stringify(r.errores));
};

test('EsquemaPredeterminado.gs está al día con esquema/predeterminado.json (npm run build:esquema)', () => {
  assert.equal(fs.readFileSync(destino, 'utf8'), generar(), 'Ejecute npm run build:esquema y versione src/servidor/EsquemaPredeterminado.gs.');
  assert.match(fs.readFileSync(destino, 'utf8'), /^\/\/ Generado .* No editar a mano\./);
});

test('el esquema predeterminado es válido y se expande a las columnas v3 de las 12 secciones (CA3)', () => {
  assert.deepEqual(validar(predeterminado), { errores: [], avisos: [] });
  const esperado = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/captura-v3.json'), 'utf8'));
  const expandido = clonar(s.esquemaPredeterminadoExpandido_());
  assert.equal(expandido.version, 4);
  assert.equal(expandido.captura.length, 12);
  const sinAtributos = expandido.captura.map(sec => { const resto = { ...sec }; delete resto.atributos; return resto; });
  assert.deepEqual(sinAtributos, esperado);
});

test('el predeterminado asigna tipos, catálogos y obligatorias (CA5)', () => {
  const por = (hoja, nombre) => s.esquemaPredeterminadoExpandido_().captura.find(x => x.hoja === hoja).atributos.find(a => a && a.nombre === nombre);
  assert.equal(por('R - Journal', 'FECHA DE PUBLICACIÓN').tipo, 'fecha');
  assert.equal(por('R - Journal', 'H-INDEX').tipo, 'numero');
  assert.equal(por('R - Journal', 'LINK JOURNAL/REVISTA').tipo, 'url');
  assert.equal(por('R - Reg. Investigador', 'CTIVITAE').tipo, 'url');
  assert.equal(por('R - Reg. Investigador', 'Correo').tipo, 'correo');
  assert.equal(por('R - Reg. Investigador', 'Carrera profesional').catalogo, 'carreras');
  assert.equal(por('R - Semilleros', 'Línea de investigación 2').catalogo, 'lineasInvestigacion');
  assert.equal(por('R - Journal', 'TÍTULO DEL ARTÍCULO').obligatoria, true);
  assert.equal(por('R - Journal', 'CUARTIL').obligatoria, false);
  assert.equal(por('R - Reg. Investigador', 'DNI').obligatoria, true);
});

test('sin ESQUEMA_REGISTRO ni captura a mano; las tablas SYS siguen en ESTRUCTURA_FIJA_', () => {
  assert.equal(typeof s.ESQUEMA_REGISTRO, 'undefined');
  assert.deepEqual(Object.keys(clonar(s.ESTRUCTURA_FIJA_)), ['auxiliares', 'tablasSistema']);
});

test('validarEsquema_: caso válido sin errores ni avisos', () => {
  assert.deepEqual(validar(minimo()), { errores: [], avisos: [] });
});

test('validarEsquema_: cada tipo de error (CA4)', () => {
  conError(null, /objeto JSON/);
  conError({ ...minimo(), version: 3 }, /«version».*entero/);
  conError({ ...minimo(), version: 4.5 }, /«version».*entero/);
  conError({ ...minimo(), version: '4' }, /«version»/);
  conError({ version: 4, tablas: [] }, /«tablas»/);
  conError({ version: 4, tablas: 'x' }, /«tablas»/);
  conError({ ...minimo(), otra: 1 }, /clave desconocida «otra»/);
  const t = (i, cambio) => { const o = minimo(); Object.assign(o.tablas[i], cambio); return o; };
  conError(t(0, { captura: 'Reg' }), /Tabla 1.*prefijo «R - »/);
  conError(t(0, { destino: 'Reg' }), /Tabla 1.*prefijo «DB - »/);
  conError(t(0, { captura: 'R - ' + 'x'.repeat(90) }), /supera los 90/);
  conError(t(0, { destino: 'DB - ' + 'x'.repeat(90) }), /supera los 90/);
  conError({ ...minimo(), tablas: [...minimo().tablas, minimo().tablas[0]] }, /Tabla 3.*repetida/);
  conError(t(0, { destino: 'DB - Otro' }), /debe tener el destino «DB - Reg. Investigador»/);
  conError({ version: 4, tablas: [minimo().tablas[0]] }, /Falta la tabla obligatoria «R - Base»/);
  conError({ version: 4, tablas: [minimo().tablas[1]] }, /Falta la tabla obligatoria «R - Reg. Investigador»/);
  conError(t(0, { rara: 1 }), /Tabla 1.*clave desconocida «rara»/);
  conError(t(0, { columnas: [] }), /no tiene columnas/);
  conError(t(0, { columnas: undefined }), /no tiene columnas/);
  const c = (col) => t(0, { columnas: [{ nombre: 'DNI' }, col] });
  conError(c({}), /columna 2: falta el nombre/);
  conError(c({ nombre: '  ' }), /falta el nombre/);
  conError(c({ nombre: 'x'.repeat(101) }), /supera los 100/);
  conError(c({ nombre: 'DNI' }), /columna 2 \(DNI\): el nombre está repetido/);
  conError(c({ nombre: 'Moneda' }), /«Moneda» es una columna técnica/);
  conError(c({ nombre: 'ID' }), /columna técnica/);
  conError(c({ nombre: 'Fuente' }), /columna técnica/);
  conError(c({ nombre: '=SUMA(A1)' }), /no puede empezar por/);
  conError(c({ nombre: '-Notas' }), /no puede empezar por/);
  conError(c({ nombre: 'A', tipo: 'entero' }), /tipo desconocido «entero»/);
  conError(c({ nombre: 'A', obligatoria: 'sí' }), /«obligatoria» debe ser true o false/);
  conError(c({ nombre: 'A', oculta: 1 }), /«oculta» debe ser true o false/);
  conError(c({ nombre: 'A', color: 'rojo' }), /clave desconocida «color»/);
  const inexistente = validar(t(0, { columnas: [{ nombre: 'CUARTIL', catalogo: 'otro' }] }));
  assert.ok(inexistente.errores.includes('Tabla 1 (R - Reg. Investigador), columna 1 (CUARTIL): el catálogo «otro» no existe en CFG - Catálogos'), JSON.stringify(inexistente.errores));
  assert.deepEqual(validar(t(0, { columnas: [{ nombre: 'CUARTIL', catalogo: 'cuartiles' }] })).errores, []);
});

test('validarEsquema_: avisa al quitar o renombrar una columna, sin bloquear', () => {
  const anterior = minimo();
  anterior.tablas[0].columnas.push({ nombre: 'Celular' });
  const nuevo = minimo();
  nuevo.tablas[0].columnas.push({ nombre: 'Teléfono' });
  const r = validar(nuevo, anterior);
  assert.deepEqual(r.errores, []);
  assert.equal(r.avisos.length, 1);
  assert.match(r.avisos[0], /DB - Reg\. Investigador.*«Celular».*huérfana.*vacío/);
  assert.deepEqual(validar(anterior, anterior).avisos, []);
});

test('validarTextoEsquema_: JSON ilegible, texto demasiado largo y texto válido', () => {
  const t = texto => clonar(s.validarTextoEsquema_(texto, CATALOGOS, null));
  assert.match(t('{ "version": ').errores[0], /^JSON ilegible: /);
  assert.match(t('x'.repeat(200001)).errores[0], /supera los 200000 caracteres/);
  assert.match(t(5).errores[0], /debe ser un texto/);
  assert.equal(t('x'.repeat(200000)).errores[0].startsWith('JSON ilegible'), true);
  const ok = t(JSON.stringify(minimo()));
  assert.deepEqual(ok.errores, []);
  assert.deepEqual(ok.objeto, minimo());
});

test('crear una instancia aplica oculta, catálogo, fecha, número y texto a las R - … (CA6)', () => {
  const { drive, id } = servidorConInstancia({ sinPlantillas: true });
  const registro = [...drive.libros.values()].find(l => l.hojas.some(h => h.nombre === 'R - Journal'));
  const hoja = nombre => registro.hojas.find(h => h.nombre === nombre);
  const columna = (h, n) => s.esquemaPredeterminadoExpandido_().captura.find(x => x.hoja === h).columnas.indexOf(n) + 1;
  const journal = hoja('R - Journal');
  assert.deepEqual(journal.ocultas, [[1, 3]]);
  assert.ok(journal.formatosColumna.some(([c, f]) => c === columna('R - Journal', 'TÍTULO DEL ARTÍCULO') && f === '@'));
  assert.ok(journal.validaciones.some(v => v.tipo === 'fecha' && v.columna === columna('R - Journal', 'FECHA DE PUBLICACIÓN')));
  assert.ok(journal.validaciones.some(v => v.tipo === 'numero' && v.columna === columna('R - Journal', 'H-INDEX')));
  const reg = hoja('R - Reg. Investigador');
  const carrera = reg.validaciones.find(v => v.tipo === 'lista' && v.columna === columna('R - Reg. Investigador', 'Carrera profesional'));
  assert.ok(carrera.lista.includes('Ingeniería de Sistemas'));
  assert.ok(id);
});
