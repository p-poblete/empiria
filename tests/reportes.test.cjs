const test = require('node:test');
const assert = require('node:assert/strict');
const { servidorConInstancia, agregarFilas } = require('./soporte.cjs');

const ficha = (id, extra = {}) => ({ ID: id, Nombres: 'Ana', Apellidos: 'Quispe', 'Carrera profesional': 'Sistemas', DNI: '12345678', Celular: '999', 'Disponibilidad lunes': 'Sí', 'Disponibilidad martes': 'No', 'Disponibilidad viernes': 'Sí', ...extra });
const origen = (idOrigen, tabla, idDestino, persona = 'P-1') => ({ 'ID origen': idOrigen, 'Tabla destino': tabla, 'ID registro destino': idDestino, 'ID investigador Empiria': persona });
const lector = () => servidorConInstancia();
const plano = x => JSON.parse(JSON.stringify(x));

test('CA17: una BD recién creada devuelve una lista vacía', () => {
  const { s, id } = lector();
  assert.deepEqual(plano(s.obtenerDatosReportes(id)), { investigadores: [] });
});

test('CA15: une ficha y contribuciones por SYS - Orígenes, sin DNI ni celular ni valores inventados', () => {
  const { s, id, drive } = lector();
  agregarFilas(drive, 'DB - Reg. Investigador', [ficha('F-1')]);
  agregarFilas(drive, 'DB - Journal', [
    { ID: 'J-1', 'TÍTULO DEL ARTÍCULO': 'Uno', 'H-INDEX': 12, CUARTIL: 'Q2', 'FECHA DE PUBLICACIÓN': '2026-05-10' },
    { ID: 'J-2', 'TÍTULO DEL ARTÍCULO': 'Ajeno' }
  ]);
  agregarFilas(drive, 'DB - Proyectos internos', [{ ID: 'PI-1', 'Título del proyecto': 'Proy', 'Fecha inicio': '2026-08-01', 'Presupuesto total': 20000 }]);
  agregarFilas(drive, 'DB - Eventos académicos', [{ ID: 'E-1', 'NOMBRE DEL EVENTO': 'Taller', FECHA: '2026-11-20' }]);
  agregarFilas(drive, 'SYS - Orígenes', [
    origen('O-1', 'DB - Reg. Investigador', 'F-1'), { ...origen('O-2', 'DB - Journal', 'J-1'), 'Ciclo de contribución': '2026-I' },
    origen('O-3', 'DB - Journal', 'J-2', 'P-2'), origen('O-4', 'DB - Proyectos internos', 'PI-1'), origen('O-5', 'DB - Eventos académicos', 'E-1')
  ]);
  const { investigadores } = plano(s.obtenerDatosReportes(id));
  assert.equal(investigadores.length, 1);
  const inv = investigadores[0];
  assert.equal(inv.id, 'P-1');
  assert.equal(inv.nombre, 'Ana Quispe');
  assert.deepEqual(inv.dias, ['L', 'V']);
  assert.equal(inv.dni, undefined);
  assert.equal(inv.celular, undefined);
  assert.equal(inv.publicaciones.length, 1);
  assert.equal(inv.publicaciones[0].titulo, 'Uno');
  assert.equal(inv.publicaciones[0].hIndex, 12);
  assert.equal(inv.publicaciones[0].ciclo, 'Ciclo 2026-I');
  assert.equal(inv.proyectos[0].presupuesto, 20000);
  assert.equal(inv.proyectos[0].ejecutado, null);
  assert.equal(inv.proyectos[0].avance, undefined);
  assert.equal(inv.eventos[0].fecha, '2026-11-20');
  assert.deepEqual(inv.entregas, []);
});

test('CA16: una baja Aprobada excluye el registro; Pendiente no; faltantes son vacíos o null', () => {
  const { s, id, drive } = lector();
  agregarFilas(drive, 'DB - Reg. Investigador', [ficha('F-1')]);
  agregarFilas(drive, 'DB - Journal', [{ ID: 'J-1', 'TÍTULO DEL ARTÍCULO': 'Baja' }, { ID: 'J-2', 'TÍTULO DEL ARTÍCULO': 'Pendiente' }, { ID: 'J-3', 'TÍTULO DEL ARTÍCULO': 'Sin datos', 'H-INDEX': 'n/d' }]);
  agregarFilas(drive, 'SYS - Orígenes', [
    origen('O-1', 'DB - Reg. Investigador', 'F-1'), origen('O-2', 'DB - Journal', 'J-1'), origen('O-3', 'DB - Journal', 'J-2'), origen('O-4', 'DB - Journal', 'J-3')
  ]);
  agregarFilas(drive, 'SYS - Bajas', [{ 'ID solicitud': 'B-1', 'ID origen': 'O-2', Estado: 'Aprobada' }, { 'ID solicitud': 'B-2', 'ID origen': 'O-3', Estado: 'Pendiente' }]);
  const pubs = plano(s.obtenerDatosReportes(id)).investigadores[0].publicaciones;
  assert.deepEqual(pubs.map(p => p.titulo), ['Pendiente', 'Sin datos']);
  assert.equal(pubs[1].hIndex, null);
  assert.equal(pubs[1].cuartil, '');
  assert.equal(pubs[1].fecha, '');
  // La baja aprobada de la propia ficha excluye al investigador.
  agregarFilas(drive, 'SYS - Bajas', [{ 'ID solicitud': 'B-3', 'ID origen': 'O-1', Estado: 'Aprobada' }]);
  assert.equal(s.obtenerDatosReportes(id).investigadores.length, 0);
});

test('CA18: pestaña ausente o encabezados alterados dan ESTRUCTURA; fallo del libro da REPOSITORIO', () => {
  let t = lector();
  t.s.obtenerDatosReportes(t.id); // la validación completa queda en la caché de la instancia
  const bd = () => t.drive.libroPorNombre(t.id, 'Empiria_Base_de_Datos').api;
  bd().getSheetByName('DB - Journal').getRange(1, 2, 1, 1).setValues([['Otro encabezado']]);
  assert.throws(() => t.s.obtenerDatosReportes(t.id), /^Error: ESTRUCTURA: /);
  t = lector();
  t.s.obtenerDatosReportes(t.id);
  bd().deleteSheet(bd().getSheetByName('SYS - Bajas'));
  assert.throws(() => t.s.obtenerDatosReportes(t.id), /^Error: ESTRUCTURA: /);
  t = lector();
  t.s.obtenerDatosReportes(t.id);
  t.s.SpreadsheetApp = { openById() { throw new Error('sin acceso'); } };
  assert.throws(() => t.s.obtenerDatosReportes(t.id), /^Error: REPOSITORIO: /);
});

test('CA20: la siembra produce, a través del lector, los investigadores de ejemplo con IDs DEMO-', () => {
  const { s, id, drive } = servidorConInstancia({ sembrar: true });
  const esperados = plano(s.BASE_DATOS_EMPIRIA.investigadores);
  const { investigadores } = plano(s.obtenerDatosReportes(id));
  assert.equal(investigadores.length, esperados.length);
  assert.ok(investigadores.every(i => i.id.startsWith('DEMO-')));
  investigadores.forEach((inv, i) => {
    assert.equal(inv.nombre, esperados[i].nombre);
    ['publicaciones', 'proyectos', 'eventos'].forEach(k => assert.deepEqual(inv[k].map(x => x.titulo).sort(), esperados[i][k].map(x => x.titulo).sort(), k));
    assert.ok([...inv.publicaciones, ...inv.proyectos, ...inv.eventos].every(x => x.id.startsWith('DEMO-')));
  });
  const titulo = t => x => x.titulo === t;
  const p0 = esperados[0].publicaciones[0];
  assert.equal(investigadores[0].publicaciones.find(titulo(p0.titulo)).hIndex, p0.hIndex);
  assert.equal(investigadores[0].proyectos[0].presupuesto, esperados[0].proyectos[0].presupuesto);
  assert.equal(investigadores[0].publicaciones.find(titulo(p0.titulo)).ciclo, p0.ciclo);
  // Una sola escritura por pestaña sembrada.
  const vacia = servidorConInstancia();
  assert.ok(drive.estado.escrituras - vacia.drive.estado.escrituras <= Object.keys(s.filasEjemploInstancia_()).length);
});

test('CA20: crearInstancia(nombre, true) siembra; con false deja la BD vacía', () => {
  const { s } = servidorConInstancia();
  const con = s.crearInstancia('Con ejemplo', true), sin = s.crearInstancia('Sin ejemplo', false);
  assert.equal(s.obtenerDatosReportes(con.id).investigadores.length, s.BASE_DATOS_EMPIRIA.investigadores.length);
  assert.equal(s.obtenerDatosReportes(sin.id).investigadores.length, 0);
});

test('CA14: DB - Revistas (editor) se lee como publicación tipo Editor con la normalización de Journal', () => {
  const { s, id, drive } = lector();
  agregarFilas(drive, 'DB - Reg. Investigador', [ficha('F-1')]);
  agregarFilas(drive, 'DB - Revistas (editor)', [{ ID: 'R-1', 'NOMBRE DE LA REVISTA': 'Revista X', 'INDEXACIÓN': 'Scopus', CUARTIL: 'Q1', 'H-INDEX': '7,5', 'JIF - Journal Impact Factor': 2.1, 'PAÍS': 'Perú', CIUDAD: 'Lima', ESTADO: 'Activa', 'LINK EVIDENCIA IMAGEN': 'http://img' }]);
  agregarFilas(drive, 'SYS - Orígenes', [origen('O-1', 'DB - Reg. Investigador', 'F-1'), { ...origen('O-2', 'DB - Revistas (editor)', 'R-1'), 'Ciclo de contribución': '2026-II', 'Fecha académica': '2026-09-01' }]);
  const p = plano(s.obtenerDatosReportes(id)).investigadores[0].publicaciones[0];
  assert.deepEqual([p.tipo, p.titulo, p.indexacion, p.cuartil, p.hIndex, p.jif, p.jci, p.lugar, p.estado, p.urlEvidencia, p.ciclo, p.fecha],
    ['Editor', 'Revista X', 'Scopus', 'Q1', 7.5, 2.1, null, 'Lima, Perú', 'Activa', 'http://img', 'Ciclo 2026-II', '2026-09-01']);
});

test('CA15: grupos y semilleros por origen, sin repetir y sin bajas aprobadas', () => {
  const { s, id, drive } = lector();
  agregarFilas(drive, 'DB - Reg. Investigador', [ficha('F-1')]);
  agregarFilas(drive, 'DB - Grupo Investigación', [{ ID: 'G-1', 'Nombre del grupo de investigación': 'Grupo A' }, { ID: 'G-2', 'Nombre del grupo de investigación': 'Grupo A' }, { ID: 'G-3', 'Nombre del grupo de investigación': 'Grupo baja' }, { ID: 'G-4', 'Nombre del grupo de investigación': 'Ajeno' }]);
  agregarFilas(drive, 'DB - Semilleros', [{ ID: 'S-1', 'Nombre del semillero': 'Semillero B' }]);
  agregarFilas(drive, 'SYS - Orígenes', [origen('O-1', 'DB - Reg. Investigador', 'F-1'), origen('O-2', 'DB - Grupo Investigación', 'G-1'), origen('O-3', 'DB - Grupo Investigación', 'G-2'),
    origen('O-4', 'DB - Grupo Investigación', 'G-3'), origen('O-5', 'DB - Grupo Investigación', 'G-4', 'P-2'), origen('O-6', 'DB - Semilleros', 'S-1')]);
  agregarFilas(drive, 'SYS - Bajas', [{ 'ID solicitud': 'B-1', 'ID origen': 'O-4', Estado: 'Aprobada' }]);
  const inv = plano(s.obtenerDatosReportes(id)).investigadores[0];
  assert.deepEqual(inv.grupos, ['Grupo A']);
  assert.deepEqual(inv.semilleros, ['Semillero B']);
});

test('CA16: entregas desde asignaciones no canceladas; Completada si Classroom la entregó', () => {
  const { s, id, drive } = lector();
  agregarFilas(drive, 'DB - Reg. Investigador', [ficha('F-1')]);
  agregarFilas(drive, 'SYS - Orígenes', [origen('O-1', 'DB - Reg. Investigador', 'F-1')]);
  const asig = (a, t, u, estado, persona = 'P-1') => ({ 'ID asignación': a, 'ID tarea Classroom': t, 'ID usuario Classroom': u, 'ID investigador Empiria': persona, 'Ciclo de asignación': '2026-II', 'Fecha límite': '2026-12-01', 'Estado asignación': estado });
  agregarFilas(drive, 'SYS - Asignaciones', [asig('A-1', 'T1', 'U1', 'Asignada'), asig('A-2', 'T2', 'U1', 'Asignada'), asig('A-3', 'T3', 'U1', 'Cancelada'), asig('A-4', 'T4', 'U1', 'Cerrada'), asig('A-5', 'T1', 'U9', 'Asignada', 'P-2')]);
  agregarFilas(drive, 'SYS - Entregas', [{ 'ID tarea Classroom': 'T1', 'ID usuario Classroom': 'U1', 'Estado Classroom': 'TURNED_IN' }, { 'ID tarea Classroom': 'T2', 'ID usuario Classroom': 'U1', 'Estado Classroom': 'CREATED' }, { 'ID tarea Classroom': 'T4', 'ID usuario Classroom': 'U1', 'Estado Classroom': 'RETURNED' }]);
  assert.deepEqual(plano(s.obtenerDatosReportes(id)).investigadores[0].entregas, [
    { id: 'A-1', ciclo: 'Ciclo 2026-II', fechaLimite: '2026-12-01', estado: 'Completada' },
    { id: 'A-2', ciclo: 'Ciclo 2026-II', fechaLimite: '2026-12-01', estado: 'Pendiente' },
    { id: 'A-4', ciclo: 'Ciclo 2026-II', fechaLimite: '2026-12-01', estado: 'Completada' }]);
});

test('CA19: pestañas de revistas, grupos, semilleros, asignaciones o entregas ausentes o alteradas dan ESTRUCTURA', () => {
  ['DB - Revistas (editor)', 'DB - Grupo Investigación', 'DB - Semilleros', 'SYS - Asignaciones', 'SYS - Entregas'].forEach(nombre => {
    ['borrar', 'encabezado'].forEach(modo => {
      const t = lector();
      t.s.obtenerDatosReportes(t.id);
      const bd = t.drive.libroPorNombre(t.id, 'Empiria_Base_de_Datos').api;
      if (modo === 'borrar') bd.deleteSheet(bd.getSheetByName(nombre));
      else bd.getSheetByName(nombre).getRange(1, 2, 1, 1).setValues([['Otro encabezado']]);
      assert.throws(() => t.s.obtenerDatosReportes(t.id), /^Error: ESTRUCTURA: /, nombre + ' ' + modo);
    });
  });
});

test('CA18: el cliente ya no contiene catálogos fijos de registros', () => {
  const fs = require('node:fs'), path = require('node:path');
  const cliente = fs.readFileSync(path.join(__dirname, '..', 'src', 'scripts', 'Scripts.html'), 'utf8');
  assert.equal(cliente.includes('catalogosRegistrosInv'), false);
  assert.equal(cliente.includes('pub-cuartil'), false);
});
