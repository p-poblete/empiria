// Corte 2 de flujos reales: cierre y apertura de ciclos (CA7-CA10, CA28).
const test = require('node:test');
const assert = require('node:assert/strict');
const { servidorConInstancia, agregarFilas, agregarFilasRaiz, libroRaiz, libroCiclo, ID_INSTANCIA_PRUEBA: ID } = require('./soporte.cjs');

const mensaje = f => { try { f(); } catch (e) { return e.message; } return null; };
const SIGUIENTE = { id: '2027-I', fechaInicio: '2027-03-01', fechaFin: '2027-07-01' };

function filasHoja(libro, nombre) {
  const h = libro.api.getSheetByName(nombre);
  const [cab, ...filas] = h.getRange(1, 1, h.getLastRow(), h.getLastColumn()).getValues();
  return filas.map(f => Object.fromEntries(cab.map((c, i) => [c, f[i]])));
}
const ciclos = drive => Object.fromEntries(filasHoja(libroRaiz(drive), 'SYS - Ciclos').map(f => [f['ID ciclo'], f]));
const tareas = drive => filasHoja(libroCiclo(drive), 'SYS - Tareas');

test('CA8: cerrarCiclo cierra solo el activo, anota Fecha cierre, cancela lo no publicado y deja sin_ciclo', () => {
  const { s, drive } = servidorConInstancia();
  agregarFilas(drive, 'SYS - Tareas', [{ 'ID operación': 'op-pendiente', Estado: 'Pendiente', 'Fecha registro': '2026-10-01T00:00:00.000Z' }]);
  assert.equal(mensaje(() => s.cerrarCiclo(ID, '2026-I')), 'VALIDACION: solo se puede cerrar el ciclo activo');
  assert.equal(mensaje(() => s.cerrarCiclo(ID, '2031-I')), 'INSTANCIA: ciclo desconocido');
  assert.equal(s.cerrarCiclo(ID, 'Ciclo 2026-II').estado, 'sin_ciclo');
  const c = ciclos(drive)['2026-II'];
  assert.equal(c.Estado, 'CERRADO');
  assert.match(String(c['Fecha cierre']), /^\d{4}-\d{2}-\d{2}T/);
  const t = Object.fromEntries(tareas(drive).map(f => [f['ID operación'], f.Estado]));
  assert.equal(t['op-pendiente'], 'Cancelado');
  assert.equal(t['semilla-p2-0001'], 'Completado');
  assert.equal(s.validarInstancia_(ID).estado, 'sin_ciclo');
  assert.match(mensaje(() => s.cerrarCiclo(ID, '2026-II')), /^INSTANCIA: /);
});

test('CA8: la confirmación de cierre cuenta las entregas sin recolectar y las sin entregar consultando Classroom', () => {
  const { s, drive, classroom } = servidorConInstancia();
  agregarFilas(drive, 'SYS - Tareas', [
    { 'ID operación': 'op-real', 'ID tarea': 'CW123', 'ID clase Classroom': 'DEMO-CLS-2026-II', Título: 'Informe', Estado: 'Completado' },
    { 'ID operación': 'op-sin-clase', 'ID tarea': 'CW999', Título: 'Sin clase', Estado: 'Completado' }]);
  classroom.entregas.CW123 = [{ id: 'E1', userId: 'u1', state: 'TURNED_IN' }, { id: 'E2', userId: 'u2', state: 'TURNED_IN' }, { id: 'E3', userId: 'u3', state: 'TURNED_IN' }, { id: 'E4', userId: 'u3', state: 'CREATED' }];
  agregarFilas(drive, 'SYS - Entregas', [{ 'ID clase Classroom': 'DEMO-CLS-2026-II', 'ID tarea Classroom': 'CW123', 'ID entrega Classroom': 'E1', 'Última recolección': '2026-11-05T12:00:00.000Z' }]);
  const cuentas = () => JSON.parse(JSON.stringify(s.obtenerAvisoCierreCiclo(ID, '2026-II').tareas)).map(t => [t.idTarea, t.entregasSinRecolectar, t.entregasSinEntregar]);
  assert.deepEqual(cuentas(), [['TAREA-semilla-p2', null, null], ['CW123', 2, 1], ['CW999', null, null]]);
  // Si Classroom falla, el recuento queda sin consultar en lugar de romper el aviso.
  classroom.fallos['StudentSubmissions.list'] = 500;
  assert.deepEqual(cuentas(), [['TAREA-semilla-p2', null, null], ['CW123', null, null], ['CW999', null, null]]);
});

test('CA8: reparar añade Fecha cierre a un SYS - Ciclos existente sin esa columna', () => {
  const { s, drive } = servidorConInstancia();
  const h = libroRaiz(drive).api.getSheetByName('SYS - Ciclos');
  const n = h.getLastColumn();
  const celda = c => h.getRange(1, c, 1, 1).getValues()[0][0];
  assert.equal(celda(n), 'Fecha cierre');
  h.getRange(1, n).setValue('');
  s.olvidarInstancia_(ID);
  assert.notEqual(s.validarInstancia_(ID).estado, 'ok');
  s.repararInstancia(ID);
  assert.equal(s.validarInstancia_(ID).estado, 'ok');
  assert.equal(celda(h.getLastColumn()), 'Fecha cierre');
});

test('CA9/CA28: orden de ciclos al abrir (formato, año y semestre, Fecha inicio ≥ Fecha fin del más reciente)', () => {
  const { s } = servidorConInstancia();
  s.cerrarCiclo(ID, '2026-II');
  const abrir = d => mensaje(() => s.abrirCiclo(ID, { ...SIGUIENTE, ...d }));
  assert.match(abrir({ id: '27-I' }), /^VALIDACION: el ciclo debe tener la forma/);
  assert.equal(abrir({ id: '2026-II' }), 'INSTANCIA: el ciclo 2026-II ya existe');
  assert.match(abrir({ id: '2025-I', fechaInicio: '2027-01-01', fechaFin: '2027-05-01' }), /^VALIDACION: el ciclo nuevo debe ser posterior al 2026-II/);
  assert.match(abrir({ id: '2024-II' }), /^VALIDACION: el ciclo nuevo debe ser posterior/);
  assert.match(abrir({ fechaInicio: '2026-12-30', fechaFin: '2027-05-01' }), /^VALIDACION: el ciclo nuevo no puede empezar antes del fin del 2026-II \(2026-12-31\)/);
  assert.equal(abrir({ fechaInicio: '2026-12-31' }), null);
  assert.equal(s.validarInstancia_(ID).estado, 'ok');
});

test('CA9: IDs de distinto semestre se ordenan I < II y Fecha fin vacía solo aplica la regla del ID', () => {
  const { s, drive } = servidorConInstancia();
  libroRaiz(drive).api.getSheetByName('SYS - Ciclos').getRange(4, 5).setValue('');
  s.cerrarCiclo(ID, '2026-II');
  assert.match(mensaje(() => s.abrirCiclo(ID, { id: '2026-II', fechaInicio: '2020-01-01', fechaFin: '2020-02-01' })), /ya existe/);
  assert.equal(s.abrirCiclo(ID, { id: '2027-I', fechaInicio: '2020-01-01', fechaFin: '2020-02-01' }).estado, 'ok');
  s.cerrarCiclo(ID, '2027-I');
  assert.equal(s.abrirCiclo(ID, { id: '2027-II', fechaInicio: '2020-03-01', fechaFin: '2020-04-01' }).estado, 'ok');
});

test('CA9: cerrarYAbrirCiclo valida antes de cerrar; ok cierra y abre; el fallo al abrir deja sin_ciclo', () => {
  const { s, drive } = servidorConInstancia();
  for (const malo of [{ ...SIGUIENTE, id: 'x' }, { ...SIGUIENTE, id: '2026-I' }, { ...SIGUIENTE, fechaInicio: '2026-01-01' }, { ...SIGUIENTE, fechaFin: '2027-02-01' }]) {
    assert.match(mensaje(() => s.cerrarYAbrirCiclo(ID, '2026-II', malo)), /^(VALIDACION|INSTANCIA): /);
    assert.equal(ciclos(drive)['2026-II'].Estado, 'ACTIVO');
  }
  const original = s.esquemaValidadoRaiz_;
  s.esquemaValidadoRaiz_ = () => { throw new Error('INSTANCIA: fallo de prueba'); };
  assert.equal(mensaje(() => s.cerrarYAbrirCiclo(ID, '2026-II', SIGUIENTE)), 'INSTANCIA: fallo de prueba');
  s.esquemaValidadoRaiz_ = original;
  assert.equal(ciclos(drive)['2026-II'].Estado, 'CERRADO');
  assert.equal(s.validarInstancia_(ID).estado, 'sin_ciclo');
  assert.equal(s.abrirCiclo(ID, SIGUIENTE).estado, 'ok');
  assert.equal(ciclos(drive)['2027-I'].Estado, 'ACTIVO');
});

test('CA9/CA10: cerrarYAbrirCiclo termina en ok; el ciclo cerrado se lee y rechaza escrituras', () => {
  const { s, drive } = servidorConInstancia({ sembrar: true });
  assert.equal(s.cerrarYAbrirCiclo(ID, 'Ciclo 2026-II', SIGUIENTE).ciclo, '2027-I');
  assert.equal(s.obtenerCiclosInstancia(ID).map(c => c.id + ':' + c.estado).join(), '2027-I:ACTIVO,2026-II:CERRADO,2026-I:CERRADO,2025-II:CERRADO');
  assert.ok(s.obtenerCiclosInstancia(ID)[1].urlCarpeta.startsWith('https://drive.google.com/drive/folders/'));
  assert.ok(s.obtenerDatosReportes(ID, 'Ciclo 2026-II', {}).investigadores.length > 0);
  assert.equal(mensaje(() => s.publicarTarea(ID, 'Ciclo 2026-II', {})), 'PERMISO: ciclo cerrado');
  assert.equal(ciclos(drive)['2027-I'].Estado, 'ACTIVO');
});

test('CA8/CA9: los endpoints de Ciclo exigen director', () => {
  const { s, drive } = servidorConInstancia();
  agregarFilasRaiz(drive, 'SYS - Usuarios', [{ Correo: 'lector@example.com', Rol: 'lector', Nombre: '', Activo: 'Sí' }]);
  drive.estado.correo = 'lector@example.com';
  s.olvidarInstancia_(ID);
  const esperado = 'PERMISO: solo el director';
  assert.equal(mensaje(() => s.obtenerCiclosInstancia(ID)), esperado);
  assert.equal(mensaje(() => s.obtenerAvisoCierreCiclo(ID, '2026-II')), esperado);
  assert.equal(mensaje(() => s.cerrarCiclo(ID, '2026-II')), esperado);
  assert.equal(mensaje(() => s.cerrarYAbrirCiclo(ID, '2026-II', SIGUIENTE)), esperado);
});

test('La lista de ciclos se guarda en caché para lecturas; las escrituras y olvidarInstancia_ leen SYS - Ciclos', () => {
  const { s } = servidorConInstancia();
  const original = s.leerCiclosInstancia_;
  let lecturas = 0;
  s.leerCiclosInstancia_ = a => { lecturas++; return original(a); };
  s.olvidarInstancia_(ID);
  const abierta = s.abrirInstancia_(ID);
  assert.equal(s.abrirCicloInstancia_(abierta, 'Ciclo 2026-II').estado, 'ACTIVO');
  assert.equal(s.abrirCicloInstancia_(abierta, 'Ciclo 2026-I').estado, 'CERRADO');
  assert.equal(lecturas, 1);
  assert.equal(mensaje(() => s.abrirCicloInstancia_(abierta, 'Ciclo 2026-I', true)), 'PERMISO: ciclo cerrado');
  assert.equal(lecturas, 2);
  s.olvidarInstancia_(ID);
  s.abrirCicloInstancia_(s.abrirInstancia_(ID), 'Ciclo 2026-II');
  assert.equal(lecturas, 3);
});
