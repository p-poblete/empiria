// Corte 4 de flujos reales: CU-002 real (CA16-CA21, CA28-CA30).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { servidorConInstancia, agregarFilas, libroCiclo, carpetaCiclo, raiz, ID_INSTANCIA_PRUEBA: ID } = require('./soporte.cjs');

const CICLO = 'Ciclo 2026-II';
const CLASE = 'DEMO-CLS-2026-II';
const mensaje = f => { try { f(); } catch (e) { return e.message; } return null; };
function filas(drive, nombre) {
  const h = libroCiclo(drive).api.getSheetByName(nombre);
  if (h.getLastRow() < 2) return [];
  const [cab, ...resto] = h.getRange(1, 1, h.getLastRow(), h.getLastColumn()).getValues();
  return resto.map(f => Object.fromEntries(cab.map((c, i) => [c, f[i]])));
}
const actividad = (id = 'operacion-real-001', extra = {}) => ({ idOperacion: id, titulo: 'Seguimiento de noviembre', descripcion: 'Revisar avances', fecha: '2026-12-10', hora: '23:59', plantillaId: 'P1', idClase: CLASE, hojaInicial: 'R - Reg. Investigador', hojaFinal: 'R - Semilleros', ...extra });
// Copias de tarea generadas por la publicación (no las plantillas P1/P2 ni Empiria_Registro).
const copias = drive => [...drive.archivos.values()].filter(a => a.libro && a.nombre.startsWith('Empiria — '));

test('CA17-CA19: publica en Classroom, copia la plantilla en Plantillas/Tareas y registra la BD del ciclo', () => {
  const { s, drive, classroom } = servidorConInstancia();
  const r = s.publicarTarea(ID, CICLO, actividad());
  assert.deepEqual([r.estado, r.idTarea, r.titulo, r.ciclo], ['Completado', 'CW1', 'Seguimiento de noviembre', CICLO]);
  assert.match(r.enlace, /^https:\/\/classroom\.google\.com\//);
  // Paso 2: fechas en UTC (Lima 23:59 del 10/12 = 04:59 del 11/12) y copia por estudiante.
  const [, recurso, idCurso] = JSON.parse(JSON.stringify(classroom.llamadas.find(l => l[0] === 'CourseWork.create')));
  const [copia] = copias(drive);
  assert.equal(idCurso, CLASE);
  assert.deepEqual([recurso.workType, recurso.state, recurso.dueDate, recurso.dueTime], ['ASSIGNMENT', 'PUBLISHED', { year: 2026, month: 12, day: 11 }, { hours: 4, minutes: 59 }]);
  assert.deepEqual(recurso.materials, [{ driveFile: { driveFile: { id: copia.id }, shareMode: 'STUDENT_COPY' } }]);
  // Paso 1: la copia vive en Plantillas/Tareas/ y solo conserva las secciones del rango y las auxiliares.
  const tareasCarpeta = drive.hija(drive.hija(carpetaCiclo(drive).id, 'Plantillas').id, 'Tareas');
  assert.equal(copia.padre, tareasCarpeta.id);
  assert.deepEqual(copia.libro.hojas.map(h => h.nombre).sort(), ['LEER PRIMERO', 'R - Actividades', 'R - Participantes', 'R - Proyectos internos', 'R - Reg. Investigador', 'R - Semilleros', 'SYS - Contexto', 'SYS - Listas']);
  // Paso 4.
  const personas = filas(drive, 'SYS - Personas');
  assert.deepEqual(personas.map(p => [p['ID usuario Classroom'], p['Correo institucional'], p['Nombre de presentación'], p['Estado identidad']]),
    [['u1', 'mariana@example.com', 'Mariana Quispe', 'Verificada'], ['u2', 'jorge@example.com', 'Jorge Ríos', 'Verificada'], ['u3', 'valeria@example.com', 'Valeria Soto', 'Verificada']]);
  assert.ok(personas.every(p => /^INV-/.test(p['ID investigador Empiria'])));
  const asignaciones = filas(drive, 'SYS - Asignaciones');
  assert.equal(asignaciones.length, 3);
  assert.ok(asignaciones.every(a => a['ID tarea Classroom'] === 'CW1' && a['ID clase Classroom'] === CLASE && a['Estado asignación'] === 'Asignada' && a['ID plantilla'] === copia.id && a['Ciclo de asignación'] === CICLO));
  assert.deepEqual(filas(drive, 'SYS - Secciones asignadas').map(x => [x['ID plantilla de tarea'], x['Sección captura'], x['Tipo de sección']]).sort((a, b) => a[1].localeCompare(b[1])), [
    [copia.id, 'LEER PRIMERO', 'Auxiliar'], [copia.id, 'R - Actividades', 'Auxiliar'], [copia.id, 'R - Participantes', 'Auxiliar'], [copia.id, 'R - Proyectos internos', 'Principal'],
    [copia.id, 'R - Reg. Investigador', 'Principal'], [copia.id, 'R - Semilleros', 'Principal'], [copia.id, 'SYS - Contexto', 'Auxiliar']]);
  const tarea = filas(drive, 'SYS - Tareas').find(f => f['ID operación'] === 'operacion-real-001');
  assert.deepEqual([tarea['ID tarea'], tarea['Estado'], tarea['ID clase Classroom'], tarea['ID plantilla'], tarea['Fecha límite'], tarea['Enlace Classroom']], ['CW1', 'Completado', CLASE, 'P1', '2026-12-11T04:59:00.000Z', r.enlace]);
  assert.ok(!('Simulación' in tarea));
  // Una segunda tarea reutiliza el ID investigador de quien ya está en SYS - Personas.
  const ids = personas.map(p => p['ID investigador Empiria']);
  s.publicarTarea(ID, CICLO, actividad('operacion-real-002', { titulo: 'Otra tarea' }));
  assert.deepEqual(filas(drive, 'SYS - Personas').map(p => p['ID investigador Empiria']), ids);
  assert.equal(filas(drive, 'SYS - Asignaciones').length, 6);
});

test('CA19: la misma idOperacion devuelve la tarea registrada sin crear otra en Classroom', () => {
  const { s, drive, classroom } = servidorConInstancia();
  const uno = s.publicarTarea(ID, CICLO, actividad());
  const dos = s.publicarTarea(ID, CICLO, actividad());
  assert.equal(dos.idTarea, uno.idTarea);
  assert.equal(classroom.llamadas.filter(l => l[0] === 'CourseWork.create').length, 1);
  assert.equal(copias(drive).length, 1);
});

test('CA19: una clase sin estudiantes no crea nada', () => {
  const { s, drive, classroom } = servidorConInstancia();
  classroom.estudiantes[CLASE] = [];
  assert.equal(mensaje(() => s.publicarTarea(ID, CICLO, actividad())), 'VALIDACION: la clase no tiene estudiantes');
  assert.equal(classroom.llamadas.filter(l => l[0] === 'CourseWork.create').length, 0);
  assert.equal(copias(drive).length, 0);
  assert.equal(filas(drive, 'SYS - Tareas').filter(f => f['ID operación'] === 'operacion-real-001').length, 0);
});

test('CA19: si falla Classroom al crear la tarea, la copia va a la papelera y no queda registro', () => {
  const { s, drive, classroom } = servidorConInstancia();
  classroom.fallos['CourseWork.create'] = 429;
  assert.match(mensaje(() => s.publicarTarea(ID, CICLO, actividad())), /^CLASSROOM: .*cuota/);
  assert.deepEqual(copias(drive).map(c => !!c.papelera), [true]);
  assert.equal(filas(drive, 'SYS - Tareas').filter(f => f['ID operación'] === 'operacion-real-001').length, 0);
  assert.equal(filas(drive, 'SYS - Personas').length, 0);
  // La misma operación se puede reintentar.
  delete classroom.fallos['CourseWork.create'];
  assert.equal(s.publicarTarea(ID, CICLO, actividad()).estado, 'Completado');
});

// Hace fallar la tercera escritura por lotes (SYS - Secciones asignadas), con Personas y Asignaciones ya escritas.
function fallarEscrituraFinal(s) {
  const original = s.agregarFilasTablaInstancia_;
  let n = 0;
  s.agregarFilasTablaInstancia_ = (tabla, objetos) => { if (++n === 3) throw new Error('fallo de escritura'); return original(tabla, objetos); };
}

test('CA19: si falla la escritura en la BD, se borra la tarea, la copia va a la papelera y la operación queda en Error', () => {
  const { s, drive, classroom } = servidorConInstancia();
  fallarEscrituraFinal(s);
  assert.equal(mensaje(() => s.publicarTarea(ID, CICLO, actividad())), 'ADJUNTO: se revirtió la tarea parcial');
  assert.ok(classroom.llamadas.some(l => l[0] === 'CourseWork.remove' && l[2] === 'CW1'));
  assert.deepEqual(classroom.tareas[CLASE], []);
  assert.deepEqual(copias(drive).map(c => !!c.papelera), [true]);
  assert.equal(filas(drive, 'SYS - Personas').length, 3);
  assert.deepEqual(filas(drive, 'SYS - Asignaciones').map(a => a['Estado asignación']), ['Cancelada', 'Cancelada', 'Cancelada']);
  assert.deepEqual(filas(drive, 'SYS - Tareas').filter(f => f['ID operación'] === 'operacion-real-001').map(f => f['Estado']), ['Error']);
});

test('CA19: tras un Error, la misma operación se reintenta sobre su fila', () => {
  const { s, drive } = servidorConInstancia();
  const original = s.agregarFilasTablaInstancia_;
  fallarEscrituraFinal(s);
  assert.match(mensaje(() => s.publicarTarea(ID, CICLO, actividad())), /^ADJUNTO: /);
  s.agregarFilasTablaInstancia_ = original;
  const r = s.publicarTarea(ID, CICLO, actividad());
  assert.equal(r.estado, 'Completado');
  const propias = filas(drive, 'SYS - Tareas').filter(f => f['ID operación'] === 'operacion-real-001');
  assert.deepEqual(propias.map(f => f['Estado']), ['Completado']);
  assert.equal(filas(drive, 'SYS - Personas').length, 3);
});

test('CA19: si también falla la reversión, el mensaje lleva el ID de la tarea', () => {
  const { s, drive, classroom } = servidorConInstancia();
  fallarEscrituraFinal(s);
  classroom.fallos['CourseWork.remove'] = 500;
  assert.equal(mensaje(() => s.publicarTarea(ID, CICLO, actividad())), 'CLASSROOM: tarea creada sin registrar; bórrala en Classroom (ID CW1)');
  assert.deepEqual(copias(drive).map(c => !!c.papelera), [true]);
  assert.deepEqual(filas(drive, 'SYS - Tareas').filter(f => f['ID operación'] === 'operacion-real-001').map(f => f['Estado']), ['Error']);
});

test('CA17/CA18: rango sin secciones de captura, plantilla no publicable y título repetido por clase', () => {
  const { s, drive } = servidorConInstancia();
  assert.equal(mensaje(() => s.publicarTarea(ID, CICLO, actividad('operacion-real-009', { hojaInicial: 'LEER PRIMERO', hojaFinal: 'LEER PRIMERO' }))), 'VALIDACION: el rango no contiene secciones de captura');
  // Principales = pestañas R - … del rango, en el orden de la plantilla.
  assert.equal(s.publicarTarea(ID, CICLO, actividad('operacion-real-010', { hojaInicial: 'LEER PRIMERO', hojaFinal: 'R - Reg. Investigador', titulo: 'Solo investigador' })).estado, 'Completado');
  assert.deepEqual(filas(drive, 'SYS - Secciones asignadas').filter(x => x['Tipo de sección'] === 'Principal').map(x => x['Sección captura']), ['R - Reg. Investigador']);
  assert.match(mensaje(() => s.publicarTarea(ID, CICLO, actividad('operacion-real-011', { titulo: 'Solo investigador' }))), /^DUPLICADO: /);
  drive.agregarPlantilla(drive.hija(carpetaCiclo(drive).id, 'Plantillas').id, { id: 'SINR', nombre: 'Sin captura', hojas: ['Datos'], creado: '2026-03-10T12:00:00-05:00' });
  assert.equal(s.obtenerPlantillasTarea(ID, CICLO).plantillas.find(p => p.id === 'SINR').estado, 'no_publicable');
  assert.match(mensaje(() => s.publicarTarea(ID, CICLO, actividad('operacion-real-012', { plantillaId: 'SINR', hojaInicial: 'Datos', hojaFinal: 'Datos' }))), /^VALIDACION: el rango no contiene/);
});

test('CA11b: publicar y cancelar exigen ser profesor de la clase', () => {
  const { s, drive, classroom } = servidorConInstancia();
  s.publicarTarea(ID, CICLO, actividad());
  classroom.profesores[CLASE] = false;
  const permiso = 'PERMISO: no eres profesor de esta clase en Classroom';
  assert.equal(mensaje(() => s.publicarTarea(ID, CICLO, actividad('operacion-real-002', { titulo: 'Otra' }))), permiso);
  assert.equal(mensaje(() => s.cancelarTarea(ID, CICLO, 'operacion-real-001')), permiso);
  assert.equal(copias(drive).length, 1);
  classroom.fallos['Teachers.get'] = 404;
  classroom.profesores[CLASE] = true;
  assert.equal(mensaje(() => s.cancelarTarea(ID, CICLO, 'operacion-real-001')), permiso);
});

test('CA20: cancelar una tarea publicada la borra de Classroom y cancela sus asignaciones', () => {
  const { s, drive, classroom } = servidorConInstancia();
  s.publicarTarea(ID, CICLO, actividad());
  assert.deepEqual(JSON.parse(JSON.stringify(s.cancelarTarea(ID, CICLO, 'operacion-real-001'))), { idOperacion: 'operacion-real-001', estado: 'Cancelado' });
  assert.deepEqual(classroom.tareas[CLASE], []);
  assert.deepEqual(filas(drive, 'SYS - Tareas').filter(f => f['ID operación'] === 'operacion-real-001').map(f => f['Estado']), ['Cancelado']);
  assert.deepEqual(filas(drive, 'SYS - Asignaciones').map(a => a['Estado asignación']), ['Cancelada', 'Cancelada', 'Cancelada']);
  // Publicar con esa operación ya no crea nada.
  assert.equal(s.publicarTarea(ID, CICLO, actividad()).estado, 'Cancelado');
  assert.equal(classroom.llamadas.filter(l => l[0] === 'CourseWork.create').length, 1);
});

test('CA20: si Classroom responde 404 al borrar, la tarea se da por borrada', () => {
  const { s, drive, classroom } = servidorConInstancia();
  s.publicarTarea(ID, CICLO, actividad());
  classroom.tareas[CLASE] = [];
  assert.equal(s.cancelarTarea(ID, CICLO, 'operacion-real-001').estado, 'Cancelado');
  assert.deepEqual(filas(drive, 'SYS - Tareas').filter(f => f['ID operación'] === 'operacion-real-001').map(f => f['Estado']), ['Cancelado']);
  // Otro fallo de Classroom sí se informa y no cancela.
  s.publicarTarea(ID, CICLO, actividad('operacion-real-002', { titulo: 'Otra' }));
  classroom.fallos['CourseWork.remove'] = 500;
  assert.match(mensaje(() => s.cancelarTarea(ID, CICLO, 'operacion-real-002')), /^CLASSROOM: /);
  assert.deepEqual(filas(drive, 'SYS - Tareas').filter(f => f['ID operación'] === 'operacion-real-002').map(f => f['Estado']), ['Completado']);
});

test('CA20: con entregas sin recolectar exige confirmar; las ya recolectadas no cuentan', () => {
  const { s, drive, classroom } = servidorConInstancia();
  s.publicarTarea(ID, CICLO, actividad());
  classroom.entregas.CW1 = [{ id: 'E1', userId: 'u1', state: 'TURNED_IN' }, { id: 'E2', userId: 'u2', state: 'TURNED_IN' }, { id: 'E3', userId: 'u3', state: 'TURNED_IN' }, { id: 'E4', userId: 'u3', state: 'CREATED' }];
  agregarFilas(drive, 'SYS - Entregas', [{ 'ID clase Classroom': CLASE, 'ID tarea Classroom': 'CW1', 'ID entrega Classroom': 'E1', 'Última recolección': '2026-11-05T12:00:00.000Z' }]);
  assert.equal(mensaje(() => s.cancelarTarea(ID, CICLO, 'operacion-real-001')), 'VALIDACION: hay entregas sin recolectar (2)');
  assert.equal(mensaje(() => s.cancelarTarea(ID, CICLO, 'operacion-real-001', { confirmar: false })), 'VALIDACION: hay entregas sin recolectar (2)');
  assert.equal(classroom.tareas[CLASE].length, 1);
  assert.deepEqual(classroom.llamadas.filter(l => l[0] === 'StudentSubmissions.list').at(-1).slice(1, 3), [CLASE, 'CW1']);
  assert.equal(s.cancelarTarea(ID, CICLO, 'operacion-real-001', { confirmar: true }).estado, 'Cancelado');
  assert.deepEqual(classroom.tareas[CLASE], []);
});

test('CA20: cancelar antes de publicar conserva el registro preventivo y no toca Classroom', () => {
  const { s, drive, classroom } = servidorConInstancia();
  assert.equal(s.cancelarTarea(ID, CICLO, 'operacion-real-777').estado, 'Cancelado');
  assert.equal(classroom.llamadas.filter(l => /^CourseWork|Teachers/.test(l[0])).length, 0);
  assert.deepEqual(filas(drive, 'SYS - Tareas').filter(f => f['ID operación'] === 'operacion-real-777').map(f => f['Estado']), ['Cancelado']);
});

test('CA16: crearPlantillaInstancia copia Empiria_Registro del ciclo en Plantillas/', () => {
  const { s, drive } = servidorConInstancia();
  const registro = drive.libroPorNombre(carpetaCiclo(drive).id, 'Empiria_Registro');
  const r = JSON.parse(JSON.stringify(s.crearPlantillaInstancia(ID, CICLO, 'Mi plantilla', 'Descripción')));
  const archivo = drive.archivos.get(r.id);
  assert.equal(archivo.padre, drive.hija(carpetaCiclo(drive).id, 'Plantillas').id);
  assert.deepEqual(r.hojas, registro.hojas.map(h => h.nombre));
  assert.deepEqual([r.estado, r.nombre, archivo.descripcion], ['disponible', 'Mi plantilla', 'Descripción']);
  assert.ok(r.hojas.includes('R - Reg. Investigador'));
  assert.notEqual(r.id, registro.id);
});

test('CA30: src/ no contiene referencias a demostración, simulación ni CondicionesPrueba', () => {
  const hallazgos = [];
  const recorrer = dir => fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) return recorrer(ruta);
    if (/^CondicionesPrueba/i.test(e.name)) hallazgos.push(ruta + ' (archivo)');
    fs.readFileSync(ruta, 'utf8').split('\n').forEach((linea, i) => { if (/demo(?!crát)|simulaci|condicionesprueba/i.test(linea)) hallazgos.push(path.relative(raiz, ruta) + ':' + (i + 1)); });
  });
  recorrer(path.join(raiz, 'src'));
  assert.deepEqual(hallazgos, []);
});

test('CA29: appsscript.json declara los scopes explícitos', () => {
  const manifiesto = JSON.parse(fs.readFileSync(path.join(raiz, 'src', 'appsscript.json'), 'utf8'));
  const esperados = ['classroom.courses.readonly', 'classroom.rosters.readonly', 'classroom.profile.emails', 'classroom.coursework.students', 'drive', 'spreadsheets', 'userinfo.email'].map(x => 'https://www.googleapis.com/auth/' + x);
  assert.deepEqual(manifiesto.oauthScopes, esperados);
  const readme = fs.readFileSync(path.join(raiz, 'README.md'), 'utf8');
  esperados.forEach(scope => assert.ok(readme.includes('`' + scope.replace('https://www.googleapis.com/auth/', '') + '`'), scope));
});
