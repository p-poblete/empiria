// Corte 3 de flujos reales: clases de Classroom (CA11-CA15, CA28).
const test = require('node:test');
const assert = require('node:assert/strict');
const { servidorConInstancia, agregarFilas, agregarFilasRaiz, libroCiclo, libroRaiz, ID_INSTANCIA_PRUEBA: ID } = require('./soporte.cjs');
const { estudiante } = require('./dobles-classroom.cjs');

const mensaje = f => { try { f(); } catch (e) { return e.message; } return null; };
const CICLO = 'Ciclo 2026-II';
const json = x => JSON.parse(JSON.stringify(x));
function filas(drive, nombre) {
  const h = libroCiclo(drive).api.getSheetByName(nombre);
  const [cab, ...resto] = h.getRange(1, 1, h.getLastRow(), h.getLastColumn()).getValues();
  return resto.map(f => Object.fromEntries(cab.map((c, i) => [c, f[i]])));
}

test('CA11: SYS - Clases se crea con el ciclo, oculta y con sus columnas; reparar la recrea', () => {
  const { s, drive } = servidorConInstancia();
  const h = libroCiclo(drive).api.getSheetByName('SYS - Clases');
  assert.deepEqual(h.getRange(1, 1, 1, 6).getValues()[0], ['ID clase Classroom', 'Nombre', 'Sección', 'Enlace', 'Estado', 'Fecha vínculo']);
  libroCiclo(drive).api.deleteSheet(h);
  s.olvidarInstancia_(ID);
  assert.notEqual(s.validarInstancia_(ID).estado, 'ok');
  s.repararInstancia(ID);
  assert.equal(s.validarInstancia_(ID).estado, 'ok');
  assert.ok(libroCiclo(drive).api.getSheetByName('SYS - Clases'));
});

test('CA12: lista los cursos ACTIVE donde es profesor, paginados, con los vinculados marcados', () => {
  const { s, classroom } = servidorConInstancia();
  const r = json(s.obtenerCursosClassroom(ID, CICLO));
  assert.deepEqual(r.map(c => [c.id, c.vinculada]), [['DEMO-CLS-2026-II', true], ['CLS-B', false], ['CLS-C', false]]);
  assert.equal(r[2].seccion, 'Noche');
  assert.ok(classroom.llamadas.filter(l => l[0] === 'Courses.list').length >= 2, 'recorre varias páginas');
  assert.deepEqual(json(classroom.llamadas[0][1].courseStates), ['ACTIVE']);
  classroom.cursos[1].courseState = 'ARCHIVED';
  assert.deepEqual(json(s.obtenerCursosClassroom(ID, CICLO)).map(c => c.id), ['DEMO-CLS-2026-II', 'CLS-C']);
});

test('CA12: un fallo de Classroom da CLASSROOM: legible (permiso, cuota, servicio)', () => {
  const { s, classroom } = servidorConInstancia();
  for (const [codigo, patron] of [[403, /permiso/], [429, /cuota/], [500, /no está disponible/]]) {
    classroom.fallos['Courses.list'] = codigo;
    assert.match(mensaje(() => s.obtenerCursosClassroom(ID, CICLO)), new RegExp('^CLASSROOM: .*' + patron.source));
  }
});

test('CA13: vincular escribe la fila, reactivar conserva una sola y repetir no duplica', () => {
  const { s, drive } = servidorConInstancia();
  const c = json(s.vincularClase(ID, CICLO, 'CLS-B'));
  assert.deepEqual([c.id, c.nombre], ['CLS-B', 'Seminario B']);
  let f = filas(drive, 'SYS - Clases');
  assert.deepEqual(f.map(x => [x['ID clase Classroom'], x.Estado]), [['DEMO-CLS-2026-II', 'Vinculada'], ['CLS-B', 'Vinculada']]);
  assert.match(String(f[1]['Fecha vínculo']), /^\d{4}-\d{2}-\d{2}T/);
  s.vincularClase(ID, CICLO, 'CLS-B');
  assert.equal(filas(drive, 'SYS - Clases').length, 2);
  assert.equal(s.desvincularClase(ID, CICLO, 'CLS-B').estado, 'Desvinculada');
  assert.equal(filas(drive, 'SYS - Clases')[1].Estado, 'Desvinculada');
  assert.deepEqual(json(s.obtenerClasesCiclo(ID, CICLO)).map(x => x.id), ['DEMO-CLS-2026-II']);
  s.vincularClase(ID, CICLO, 'CLS-B');
  f = filas(drive, 'SYS - Clases');
  assert.deepEqual(f.map(x => x.Estado), ['Vinculada', 'Vinculada']);
  assert.equal(f.length, 2);
});

test('CA13: desvincular se bloquea con tareas publicadas no canceladas y se permite con canceladas', () => {
  const { s, drive } = servidorConInstancia();
  agregarFilas(drive, 'SYS - Tareas', [{ 'ID operación': 'op-1', 'ID clase Classroom': 'DEMO-CLS-2026-II', Estado: 'Completado' }]);
  assert.match(mensaje(() => s.desvincularClase(ID, CICLO, 'DEMO-CLS-2026-II')), /^VALIDACION: .*tareas publicadas/);
  const h = libroCiclo(drive).api.getSheetByName('SYS - Tareas');
  const cab = h.getRange(1, 1, 1, h.getLastColumn()).getValues()[0];
  h.getRange(h.getLastRow(), cab.indexOf('Estado') + 1).setValue('Cancelado');
  assert.equal(s.desvincularClase(ID, CICLO, 'DEMO-CLS-2026-II').estado, 'Desvinculada');
  assert.match(mensaje(() => s.desvincularClase(ID, CICLO, 'DEMO-CLS-2026-II')), /^VALIDACION: la clase no está vinculada/);
});

test('CA11b: sin ser profesor (403) o con la clase inexistente (404) da PERMISO en vincular, desvincular y estudiantes', () => {
  const { s, classroom } = servidorConInstancia();
  const permiso = 'PERMISO: no eres profesor de esta clase en Classroom';
  assert.equal(mensaje(() => s.vincularClase(ID, CICLO, 'CLS-AJENA')), permiso);
  assert.equal(mensaje(() => s.vincularClase(ID, CICLO, 'NO-EXISTE')), permiso);
  assert.equal(mensaje(() => s.desvincularClase(ID, CICLO, 'CLS-AJENA')), permiso);
  assert.equal(mensaje(() => s.obtenerEstudiantesClase(ID, CICLO, 'CLS-AJENA')), permiso);
  classroom.fallos['Teachers.get'] = 404;
  assert.equal(mensaje(() => s.obtenerEstudiantesClase(ID, CICLO, 'DEMO-CLS-2026-II')), permiso);
  classroom.fallos['Teachers.get'] = 429;
  assert.match(mensaje(() => s.vincularClase(ID, CICLO, 'CLS-B')), /^CLASSROOM: /);
  assert.match(mensaje(() => s.vincularClase(ID, CICLO, '../x')), /^VALIDACION: /);
});

test('CA14: estudiantes en vivo, paginados, con nombre, correo y userId; solo de clases vinculadas', () => {
  const { s, classroom } = servidorConInstancia();
  classroom.estudiantes['DEMO-CLS-2026-II'].push(estudiante('u4', 'Luis Peña', 'luis@example.com'));
  const r = json(s.obtenerEstudiantesClase(ID, CICLO, 'DEMO-CLS-2026-II'));
  assert.equal(r.length, 4);
  assert.deepEqual(r[0], { userId: 'u1', nombre: 'Mariana Quispe', correo: 'mariana@example.com' });
  assert.ok(classroom.llamadas.filter(l => l[0] === 'Students.list').length >= 2);
  assert.match(mensaje(() => s.obtenerEstudiantesClase(ID, CICLO, 'CLS-B')), /^VALIDACION: la clase no está vinculada/);
  classroom.fallos['Students.list'] = 500;
  assert.match(mensaje(() => s.obtenerEstudiantesClase(ID, CICLO, 'DEMO-CLS-2026-II')), /^CLASSROOM: /);
});

test('CA13/CA28: un ciclo cerrado no permite vincular ni desvincular, pero sí leer', () => {
  const { s } = servidorConInstancia();
  assert.equal(mensaje(() => s.vincularClase(ID, 'Ciclo 2026-I', 'CLS-B')), 'PERMISO: ciclo cerrado');
  assert.equal(mensaje(() => s.desvincularClase(ID, 'Ciclo 2026-I', 'CLS-B')), 'PERMISO: ciclo cerrado');
  assert.deepEqual(json(s.obtenerClasesCiclo(ID, 'Ciclo 2026-I')), []);
});

test('CA11/CA28: todos los endpoints exigen director', () => {
  const { s, drive } = servidorConInstancia();
  drive.estado.correo = 'otro@example.com';
  s.olvidarInstancia_(ID);
  agregarFilasRaiz(drive, 'SYS - Usuarios', [{ Correo: 'otro@example.com', Rol: 'lector', Nombre: '', Activo: 'Sí' }]);
  s.olvidarInstancia_(ID);
  for (const f of [() => s.obtenerClasesCiclo(ID, CICLO), () => s.obtenerCursosClassroom(ID, CICLO), () => s.vincularClase(ID, CICLO, 'CLS-B'), () => s.desvincularClase(ID, CICLO, 'DEMO-CLS-2026-II'), () => s.obtenerEstudiantesClase(ID, CICLO, 'DEMO-CLS-2026-II')]) {
    assert.match(mensaje(f), /^PERMISO: /);
  }
});

test('CA15: sin clasesClassroom; Tareas solo recibe las Vinculada de SYS - Clases', () => {
  const { s, drive } = servidorConInstancia();
  s.vincularClase(ID, CICLO, 'CLS-B');
  s.vincularClase(ID, CICLO, 'CLS-C');
  s.desvincularClase(ID, CICLO, 'CLS-C');
  assert.deepEqual(json(s.obtenerContextoTareas(ID, CICLO).clases).map(c => c.id), ['DEMO-CLS-2026-II', 'CLS-B']);
  assert.equal(libroRaiz(drive).api.getSheetByName('CFG - Catálogos').getRange(1, 1, 200, 1).getValues().some(f => f[0] === 'clasesClassroom'), false);
  assert.equal(require('node:child_process').spawnSync('grep', ['-rl', 'clasesClassroom', 'src', 'tests/soporte.cjs']).stdout.toString().trim(), '');
});
