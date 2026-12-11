// Desplegables de la copia de la tarea y comprobación de los datos al recolectar.
const test = require('node:test');
const assert = require('node:assert/strict');
const { servidorConInstancia, servidorDemo, ID_INSTANCIA_PRUEBA: ID } = require('./soporte.cjs');

const esquemaDe = s => s.esquemaPredeterminadoExpandido_();
const S = 'R - Semilleros', P = 'R - Participantes', A = 'R - Actividades';
const LISTAS = { catalogos: { lineasInvestigacion: ['Sistemas Distribuidos'] }, personas: ['Ana Ruiz'], ciclos: ['2026-II'] };

function plan(s, { semilleros = [], participantes = [], actividades = [] }) {
  const esquema = esquemaDe(s);
  const hoja = (n, filas) => { const columnas = s.contratoSeccionRegistro_(n, esquema).columnas; return { encabezados: columnas, filas: filas.map(f => columnas.map(c => f[c] ?? '')) }; };
  return s.planificarCapturaRegistro_({ [S]: hoja(S, semilleros), [P]: hoja(P, participantes), [A]: hoja(A, actividades) }, [S], [], esquema);
}
const error = f => { try { f(); } catch (e) { return e.message; } return ''; };

test('la copia de la tarea lleva listas, validaciones, notas y la hoja oculta de referencias', () => {
  const { s, drive } = servidorConInstancia();
  s.publicarTarea(ID, 'Ciclo 2026-II', { idOperacion: 'operacion-real-001', titulo: 'T', descripcion: 'D', fecha: '2026-12-10', hora: '23:59', plantillaId: 'P1', idClase: 'DEMO-CLS-2026-II', hojaInicial: 'R - Reg. Investigador', hojaFinal: S });
  const copia = [...drive.archivos.values()].find(a => a.nombre === 'Empiria — T');
  const hoja = n => copia.libro.hojas.find(h => h.nombre === n);
  const col = (n, c) => s.contratoSeccionRegistro_(n, esquemaDe(s)).columnas.indexOf(c) + 1;
  const regla = (n, c) => hoja(n).validaciones.filter(v => v.columna === col(n, c)).at(-1);
  assert.ok(regla(S, 'Línea de investigación 1').lista.length > 5);
  assert.equal(regla(S, 'Fecha de creación').tipo, 'fecha');
  assert.ok(regla(S, 'Investigador responsable').lista.includes('Mariana Quispe'));
  assert.ok(regla(S, 'Ciclo de contribución').lista.includes('2026-II'));
  assert.equal(regla(P, 'ID registro origen').tipo, 'rango');
  assert.deepEqual([...regla(P, 'Sección origen').lista], ['R - Proyectos internos', S]);
  assert.ok(regla(P, 'ID investigador Empiria').lista.includes('Mariana Quispe'));
  assert.match(hoja(S).notas[col(S, 'Nombre del semillero')], /^Obligatorio/);
  assert.equal(hoja('SYS - Listas').oculta, true);
  assert.match(hoja('SYS - Listas').formulas[2], /'R - Semilleros'!D2:D/);
  assert.ok(!hoja('SYS - Listas').formulas[1].includes(','));
});

test('participantes y actividades se enlazan por el nombre del registro de la misma entrega', () => {
  const s = servidorDemo();
  const r = plan(s, { semilleros: [{ 'Nombre del semillero': 'Semillero IA' }], participantes: [{ 'Sección origen': S, 'ID registro origen': 'Semillero IA', 'ID investigador Empiria': 'Ana Ruiz' }], actividades: [{ 'Sección padre': S, 'ID registro padre origen': 'Semillero IA', Actividad: 'Taller' }] });
  assert.equal(r.registros[1].padre, r.registros[0]);
  assert.equal(r.registros[2].padre, r.registros[0]);
  r.registros[0].id = 'REG-1';
  r.registros[1].idPersona = 'INV-1';
  const contexto = { idClase: 'c', idTarea: 't', idEntrega: 'e', idArchivo: 'a' };
  const origenes = { filas: [{ 'ID clase Classroom': 'c', 'ID tarea Classroom': 't', 'ID entrega Classroom': 'e', 'ID archivo copia': 'a', 'Sección origen': S, 'ID registro origen': 'REG-1', 'ID registro destino': 'BD-1', 'ID contribución canónica': 'CON-1' }] };
  const p = s.destinoCapturaRegistro_(r.registros[1], origenes, contexto);
  assert.deepEqual([p.tabla, p.campos['ID contribución canónica'], p.campos['ID investigador Empiria'], p.campos['ID registro origen']], ['SYS - Participantes', 'CON-1', 'INV-1', 'REG-1']);
  const a = s.destinoCapturaRegistro_(r.registros[2], origenes, contexto);
  assert.deepEqual([a.tabla, a.campos['ID registro']], ['ACT - Semilleros', 'BD-1']);
});

test('una referencia inexistente o ambigua se rechaza con su hoja y fila', () => {
  const s = servidorDemo();
  const actividades = [{ 'Sección padre': S, 'ID registro padre origen': 'X', Actividad: 'Taller' }];
  assert.match(error(() => plan(s, { actividades })), /REFERENCIA_INVALIDA \| R - Actividades, fila 2/);
  assert.match(error(() => plan(s, { semilleros: [{ 'Nombre del semillero': 'X' }, { 'Nombre del semillero': 'X' }], actividades })), /REFERENCIA_INVALIDA/);
  const enBlanco = [{ 'Sección padre': S, Actividad: 'Taller' }];
  const uno = plan(s, { semilleros: [{ 'Nombre del semillero': 'X' }], actividades: enBlanco });
  assert.equal(uno.registros[1].padre, uno.registros[0]);
  assert.match(error(() => plan(s, { semilleros: [{ 'Nombre del semillero': 'X' }, { 'Nombre del semillero': 'Y' }], actividades: enBlanco })), /REFERENCIA_INVALIDA/);
});

test('los datos mal llenados se rechazan nombrando la celda sin repetir el dato', () => {
  const s = servidorDemo();
  const validar = fila => error(() => s.validarDatosRegistro_(plan(s, { semilleros: [fila] }), { esquema: esquemaDe(s), listas: LISTAS }));
  assert.equal(validar({ 'Nombre del semillero': 'IA', 'Fecha de creación': new Date(2024, 1, 2), 'Línea de investigación 1': 'Sistemas Distribuidos', 'Investigador responsable': 'Otra persona', Moneda: 'PEN' }), '');
  const m = validar({ 'Fecha de creación': new Date(1500, 11, 20), 'Línea de investigación 1': 'Inventada', 'Fecha académica adicional': 'No lo se papaito', 'Ciclo de contribución': 'Ninguna', Moneda: 'Euros' });
  ['Nombre del semillero', 'Fecha de creación', 'Línea de investigación 1', 'Fecha académica adicional', 'Ciclo de contribución'].forEach(c => assert.ok(m.includes('fila 2, «' + c + '»'), c));
  assert.match(m, /y 1 más$/);
  assert.ok(!/papaito|Inventada/.test(m));
  assert.match(s.errorRecoleccion_(new Error(m)).mensaje, /^Hay datos por corregir: R - Semilleros, fila 2/);
});

test('una pestaña renombrada recupera su nombre por el ID de la plantilla', () => {
  const hoja = (id, nombre) => ({ nombre, getSheetId: () => id, setName(n) { this.nombre = n; } });
  const libro = hojas => ({ hojas, getSheets: () => hojas, getSheetByName: n => hojas.find(h => h.nombre === n) || null });
  const copia = libro([hoja(1, 'R - Semillero'), hoja(2, 'particiapntes'), hoja(3, A)]);
  const s = servidorDemo({ servicios: { SpreadsheetApp: { openById: () => libro([hoja(1, S), hoja(2, P), hoja(3, A)]) } } });
  s.restaurarNombresRegistro_(copia, { seleccion: [S], esquema: esquemaDe(s), idPlantillaTarea: 'plantilla' });
  assert.deepEqual(copia.hojas.map(h => h.nombre), [S, P, A]);
});
