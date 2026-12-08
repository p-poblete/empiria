// Corte 5 de flujos reales: recolección desde Tareas (CA23-CA25, CA28).
const test = require('node:test');
const assert = require('node:assert/strict');
const { servidorConInstancia, libroCiclo, ID_INSTANCIA_PRUEBA: ID } = require('./soporte.cjs');

const CICLO = 'Ciclo 2026-II';
const CLASE = 'DEMO-CLS-2026-II';
const OP = 'operacion-real-001';
const mensaje = f => { try { f(); } catch (e) { return e.message; } return null; };
function filas(drive, nombre) {
  const h = libroCiclo(drive).api.getSheetByName(nombre);
  if (h.getLastRow() < 2) return [];
  const [cab, ...resto] = h.getRange(1, 1, h.getLastRow(), h.getLastColumn()).getValues();
  return resto.map(f => Object.fromEntries(cab.map((c, i) => [c, f[i]])));
}
const actividad = () => ({ idOperacion: OP, titulo: 'Seguimiento de noviembre', descripcion: 'Revisar avances', fecha: '2026-12-10', hora: '23:59', plantillaId: 'P1', idClase: CLASE, hojaInicial: 'R - Reg. Investigador', hojaFinal: 'R - Semilleros' });
const json = x => JSON.parse(JSON.stringify(x));

// Publica la tarea y sustituye la recolección por entrega por un doble que registra las llamadas.
function entorno(entregas, comportamiento = () => ({ creados: 1, actualizados: 0, sinCambios: 0, avisos: [] })) {
  const c = servidorConInstancia();
  c.s.publicarTarea(ID, CICLO, actividad());
  c.classroom.entregas.CW1 = entregas;
  c.llamadas = [];
  c.s.recolectarEntregaRegistro_ = (abierta, idClase, idTarea, idEntrega) => { c.llamadas.push([idClase, idTarea, idEntrega]); return comportamiento(idEntrega); };
  return c;
}
const E = (id, userId, state = 'TURNED_IN') => ({ id, userId, state });

test('CA23: recolecta las enviadas (paginadas), también las devueltas tras enviarse; nombra a quien no entregó', () => {
  // E5: borrador devuelto sin haberse enviado. E6: enviada y devuelta por el profesor antes de recolectarla.
  const devuelta = { ...E('E6', 'u2', 'RETURNED'), submissionHistory: [{ stateHistory: { state: 'CREATED' } }, { stateHistory: { state: 'TURNED_IN' } }, { stateHistory: { state: 'RETURNED' } }] };
  const { s, llamadas } = entorno([E('E1', 'u1'), E('E2', 'u2'), E('E3', 'u3', 'CREATED'), E('E4', 'u3'), E('E5', 'u1', 'RETURNED'), devuelta], id => id === 'E2' ? { creados: 0, actualizados: 0, sinCambios: 1, avisos: [] } : { creados: 0, actualizados: 1, sinCambios: 0, avisos: [] });
  const r = json(s.recolectarTarea(ID, CICLO, OP));
  assert.deepEqual(r, { recolectadas: 3, sinCambios: 1, omitidas: 2, sinEntregar: ['Valeria Soto', 'Mariana Quispe'], errores: [], pendientes: [] });
  assert.deepEqual(llamadas.map(l => l[2]), ['E1', 'E2', 'E4', 'E6']);
  assert.deepEqual(llamadas[0].slice(0, 2), [CLASE, 'CW1']);
});

test('CA23/CA28: el error de una entrega no detiene las demás y se informa con mensaje legible', () => {
  const { s, llamadas } = entorno([E('E1', 'u1'), E('E2', 'u2'), E('E3', 'u3'), E('E4', 'u1')], id => {
    if (id === 'E1') throw new Error('REGISTRO: COPIA_NO_IDENTIFICADA');
    if (id === 'E3') throw new Error('boom interno con datos');
    if (id === 'E4') throw new Error('CLASSROOM: Google Classroom no está disponible.');
    return { creados: 1, actualizados: 0, sinCambios: 0, avisos: [] };
  });
  const r = json(s.recolectarTarea(ID, CICLO, OP));
  assert.equal(llamadas.length, 4);
  assert.equal(r.recolectadas, 1);
  assert.deepEqual(r.errores, [
    { estudiante: 'Mariana Quispe', codigo: 'COPIA_NO_IDENTIFICADA', mensaje: 'La entrega no tiene una única hoja adjunta' },
    { estudiante: 'Valeria Soto', codigo: 'ERROR_INESPERADO', mensaje: 'No se pudo recolectar la entrega' },
    { estudiante: 'Mariana Quispe', codigo: 'CLASSROOM', mensaje: 'Google Classroom no está disponible.' }]);
});

test('CA24: al agotar el tiempo devuelve pendientes y la siguiente llamada los procesa sin volver a listar', () => {
  const { s, classroom, llamadas } = entorno([E('E1', 'u1'), E('E2', 'u2'), E('E3', 'u3'), E('E4', 'u1')]);
  let t = 0;
  s.relojMs_ = () => t;
  s.recolectarEntregaRegistro_ = (_a, _c, _t, id) => { llamadas.push([id]); t += 100000; return { creados: 1, actualizados: 0, sinCambios: 0, avisos: [] }; };
  const primera = json(s.recolectarTarea(ID, CICLO, OP));
  assert.deepEqual([primera.recolectadas, primera.pendientes], [3, ['E4']]);
  const listados = () => classroom.llamadas.filter(l => l[0] === 'StudentSubmissions.list').length;
  const antes = listados();
  const segunda = json(s.recolectarTarea(ID, CICLO, OP, primera.pendientes));
  assert.deepEqual(segunda, { recolectadas: 1, sinCambios: 0, omitidas: 0, sinEntregar: [], errores: [], pendientes: [] });
  assert.equal(listados(), antes);
  assert.deepEqual(llamadas.map(l => l[0]), ['E1', 'E2', 'E3', 'E4']);
  // Con el reloj ya vencido avanza al menos una entrega por llamada.
  t = 0;
  s.relojMs_ = () => (t += 999999);
  assert.deepEqual(json(s.recolectarTarea(ID, CICLO, OP, ['E1', 'E2'])).pendientes, ['E2']);
});

test('CA23: una entrega pendiente que ya no está enviada sale como omitida; un ID ajeno, como error', () => {
  const { s } = entorno([E('E1', 'u1'), E('E2', 'u2', 'RECLAIMED_BY_STUDENT')]);
  const r = json(s.recolectarTarea(ID, CICLO, OP, ['E2', 'E-ajena']));
  assert.deepEqual([r.omitidas, r.sinEntregar, r.recolectadas, r.errores.length, r.errores[0].estudiante, r.errores[0].codigo], [1, ['Jorge Ríos'], 0, 1, 'E-ajena', 'CLASSROOM']);
});

test('CA23: da de alta a quien se unió a la clase tras publicar antes de recolectar', () => {
  const { s, drive, classroom, llamadas } = entorno([E('E1', 'u1'), E('E9', 'u9')]);
  classroom.estudiantes[CLASE].push({ userId: 'u9', profile: { name: { fullName: 'Nuevo Ingreso' }, emailAddress: 'nuevo@example.com' } });
  const antes = filas(drive, 'SYS - Personas').length;
  const r = json(s.recolectarTarea(ID, CICLO, OP));
  assert.equal(r.recolectadas, 2);
  const personas = filas(drive, 'SYS - Personas');
  assert.equal(personas.length, antes + 1);
  const p = personas.find(x => x['ID usuario Classroom'] === 'u9');
  assert.deepEqual([p['Nombre de presentación'], p['Correo institucional'], p['Estado identidad']], ['Nuevo Ingreso', 'nuevo@example.com', 'Verificada']);
  assert.match(p['ID investigador Empiria'], /^INV-/);
  const a = filas(drive, 'SYS - Asignaciones').filter(x => x['ID usuario Classroom'] === 'u9');
  assert.equal(a.length, 1);
  assert.deepEqual([a[0]['Estado asignación'], a[0]['ID tarea Classroom'], a[0]['ID investigador Empiria']], ['Asignada', 'CW1', p['ID investigador Empiria']]);
  assert.equal(a[0]['ID plantilla'], filas(drive, 'SYS - Asignaciones').find(x => x['ID usuario Classroom'] === 'u1')['ID plantilla']);
  assert.deepEqual(llamadas.map(l => l[2]), ['E1', 'E9']);
  // Segunda recolección: no vuelve a dar de alta.
  s.recolectarTarea(ID, CICLO, OP);
  assert.equal(filas(drive, 'SYS - Asignaciones').filter(x => x['ID usuario Classroom'] === 'u9').length, 1);
});

test('CA23: fallos de alta, de Classroom y entradas inválidas', () => {
  const { s, classroom } = entorno([E('E9', 'u9')]);
  const r = json(s.recolectarTarea(ID, CICLO, OP));
  assert.deepEqual([r.recolectadas, r.errores[0].estudiante, r.errores[0].codigo], [0, 'u9', 'CLASSROOM']);
  assert.match(mensaje(() => s.recolectarTarea(ID, CICLO, 'operacion-inexistente')), /^VALIDACION: la tarea no está publicada/);
  assert.match(mensaje(() => s.recolectarTarea(ID, CICLO, OP, 'E1')), /^VALIDACION: lista de pendientes/);
  assert.match(mensaje(() => s.recolectarTarea(ID, CICLO, OP, ['../x'])), /^VALIDACION: lista de pendientes/);
  classroom.fallos['StudentSubmissions.list'] = 500;
  assert.match(mensaje(() => s.recolectarTarea(ID, CICLO, OP)), /^CLASSROOM: /);
});

test('CA22/CA23: solo el director recolecta', () => {
  const { s } = entorno([E('E1', 'u1')]);
  const abrir = s.abrirInstanciaCiclo_;
  s.abrirInstanciaCiclo_ = (...a) => ({ ...abrir(...a), rol: 'lector' });
  assert.match(mensaje(() => s.recolectarTarea(ID, CICLO, OP)), /^PERMISO: /);
});
