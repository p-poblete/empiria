const test = require('node:test');
const assert = require('node:assert/strict');
const { servidorConInstancia, agregarFilas, libroCiclo, BASE_DATOS } = require('./soporte.cjs');

const ficha = (id, extra = {}) => ({ ID: id, Nombres: 'Ana', Apellidos: 'Quispe', 'Carrera profesional': 'Sistemas', DNI: '12345678', Celular: '999', 'Disponibilidad lunes': 'Sí', 'Disponibilidad martes': 'No', 'Disponibilidad viernes': 'Sí', ...extra });
const origen = (idOrigen, tabla, idDestino, persona = 'P-1') => ({ 'ID origen': idOrigen, 'Tabla destino': tabla, 'ID registro destino': idDestino, 'ID investigador Empiria': persona });
const lector = () => servidorConInstancia();
const plano = x => JSON.parse(JSON.stringify(x));

test('CA17: una BD recién creada devuelve una lista vacía', () => {
  const { s, id } = lector();
  assert.deepEqual(plano(s.obtenerDatosReportes(id, 'Ciclo 2026-II')), { investigadores: [] });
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
  const { investigadores } = plano(s.obtenerDatosReportes(id, 'Ciclo 2026-II'));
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
  const pubs = plano(s.obtenerDatosReportes(id, 'Ciclo 2026-II')).investigadores[0].publicaciones;
  assert.deepEqual(pubs.map(p => p.titulo), ['Pendiente', 'Sin datos']);
  assert.equal(pubs[1].hIndex, null);
  assert.equal(pubs[1].cuartil, '');
  assert.equal(pubs[1].fecha, '');
  // La baja aprobada de la propia ficha excluye al investigador.
  agregarFilas(drive, 'SYS - Bajas', [{ 'ID solicitud': 'B-3', 'ID origen': 'O-1', Estado: 'Aprobada' }]);
  assert.equal(s.obtenerDatosReportes(id, 'Ciclo 2026-II').investigadores.length, 0);
});

test('CA18: pestaña ausente o encabezados alterados dan ESTRUCTURA; fallo del libro da REPOSITORIO', () => {
  let t = lector();
  t.s.obtenerDatosReportes(t.id, 'Ciclo 2026-II'); // la validación completa queda en la caché de la instancia
  const bd = () => libroCiclo(t.drive, t.id).api;
  bd().getSheetByName('SYS - Personas').getRange(1, 2, 1, 1).setValues([['Otro encabezado']]);
  assert.throws(() => t.s.obtenerDatosReportes(t.id, 'Ciclo 2026-II'), /^Error: ESTRUCTURA: /);
  t = lector();
  t.s.obtenerDatosReportes(t.id, 'Ciclo 2026-II');
  bd().deleteSheet(bd().getSheetByName('SYS - Bajas'));
  assert.throws(() => t.s.obtenerDatosReportes(t.id, 'Ciclo 2026-II'), /^Error: ESTRUCTURA: /);
  t = lector();
  t.s.obtenerDatosReportes(t.id, 'Ciclo 2026-II');
  const original = t.s.SpreadsheetApp, idBd = libroCiclo(t.drive, t.id).id;
  t.s.SpreadsheetApp = { openById(x) { if (x === idBd) throw new Error('sin acceso'); return original.openById(x); } };
  assert.throws(() => t.s.obtenerDatosReportes(t.id, 'Ciclo 2026-II'), /^Error: REPOSITORIO: /);
});

test('CA5: el fixture sembrado produce, a través del lector, los investigadores con IDs DEMO-', () => {
  const { s, id } = servidorConInstancia({ sembrar: true });
  const esperados = plano(BASE_DATOS.investigadores);
  const { investigadores } = plano(s.obtenerDatosReportes(id, 'Ciclo 2026-II'));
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
});

test('CA4: crearInstancia y abrirCiclo crean la BD vacía, sin filas DEMO-', () => {
  const { s } = servidorConInstancia();
  const nueva = s.crearInstancia('Nueva').id;
  s.abrirCiclo(nueva, { id: '2026-II', fechaInicio: '2026-08-17', fechaFin: '2026-12-31' });
  assert.equal(s.obtenerDatosReportes(nueva, 'Ciclo 2026-II').investigadores.length, 0);
  assert.equal(s.crearInstancia.length, 1);
});

test('CA14: DB - Revistas (editor) se lee como publicación tipo Editor con la normalización de Journal', () => {
  const { s, id, drive } = lector();
  agregarFilas(drive, 'DB - Reg. Investigador', [ficha('F-1')]);
  agregarFilas(drive, 'DB - Revistas (editor)', [{ ID: 'R-1', 'NOMBRE DE LA REVISTA': 'Revista X', 'INDEXACIÓN': 'Scopus', CUARTIL: 'Q1', 'H-INDEX': '7,5', 'JIF - Journal Impact Factor': 2.1, 'PAÍS': 'Perú', CIUDAD: 'Lima', ESTADO: 'Activa', 'LINK EVIDENCIA IMAGEN': 'http://img' }]);
  agregarFilas(drive, 'SYS - Orígenes', [origen('O-1', 'DB - Reg. Investigador', 'F-1'), { ...origen('O-2', 'DB - Revistas (editor)', 'R-1'), 'Ciclo de contribución': '2026-II', 'Fecha académica': '2026-09-01' }]);
  const p = plano(s.obtenerDatosReportes(id, 'Ciclo 2026-II')).investigadores[0].publicaciones[0];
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
  const inv = plano(s.obtenerDatosReportes(id, 'Ciclo 2026-II')).investigadores[0];
  assert.deepEqual(inv.grupos, ['Grupo A']);
  assert.deepEqual(inv.semilleros, ['Semillero B']);
});

test('quien aportó registros sin entregar su ficha aparece con su nombre; sin persona conocida, no', () => {
  const { s, id, drive } = lector();
  agregarFilas(drive, 'SYS - Personas', [{ 'ID investigador Empiria': 'P-9', 'Nombre de presentación': 'Sin Ficha' }]);
  agregarFilas(drive, 'DB - Semilleros', [{ ID: 'S-1', 'Nombre del semillero': 'Semillero B' }]);
  agregarFilas(drive, 'SYS - Orígenes', [origen('O-1', 'DB - Semilleros', 'S-1', 'P-9'), origen('O-2', 'DB - Semilleros', 'S-1', 'P-8')].reverse());
  const lista = plano(s.obtenerDatosReportes(id, 'Ciclo 2026-II')).investigadores;
  assert.deepEqual(lista.map(i => [i.nombre, i.carrera, i.semilleros]), [['Sin Ficha', '', ['Semillero B']]]);
});

test('CA16: entregas desde asignaciones no canceladas; Completada si Classroom la entregó', () => {
  const { s, id, drive } = lector();
  agregarFilas(drive, 'DB - Reg. Investigador', [ficha('F-1')]);
  agregarFilas(drive, 'SYS - Orígenes', [origen('O-1', 'DB - Reg. Investigador', 'F-1')]);
  const asig = (a, t, u, estado, persona = 'P-1') => ({ 'ID asignación': a, 'ID tarea Classroom': t, 'ID usuario Classroom': u, 'ID investigador Empiria': persona, 'Ciclo de asignación': '2026-II', 'Fecha límite': '2026-12-01', 'Estado asignación': estado });
  agregarFilas(drive, 'SYS - Asignaciones', [asig('A-1', 'T1', 'U1', 'Asignada'), asig('A-2', 'T2', 'U1', 'Asignada'), asig('A-3', 'T3', 'U1', 'Cancelada'), asig('A-4', 'T4', 'U1', 'Cerrada'), asig('A-5', 'T1', 'U9', 'Asignada', 'P-2')]);
  agregarFilas(drive, 'SYS - Entregas', [{ 'ID tarea Classroom': 'T1', 'ID usuario Classroom': 'U1', 'Estado Classroom': 'TURNED_IN' }, { 'ID tarea Classroom': 'T2', 'ID usuario Classroom': 'U1', 'Estado Classroom': 'CREATED' }, { 'ID tarea Classroom': 'T4', 'ID usuario Classroom': 'U1', 'Estado Classroom': 'RETURNED' }]);
  assert.deepEqual(plano(s.obtenerDatosReportes(id, 'Ciclo 2026-II')).investigadores[0].entregas, [
    { id: 'A-1', ciclo: 'Ciclo 2026-II', fechaLimite: '2026-12-01', estado: 'Completada' },
    { id: 'A-2', ciclo: 'Ciclo 2026-II', fechaLimite: '2026-12-01', estado: 'Pendiente' },
    { id: 'A-4', ciclo: 'Ciclo 2026-II', fechaLimite: '2026-12-01', estado: 'Completada' }]);
});

test('CA15: SYS - … ausentes o alteradas dan ESTRUCTURA; DB - … ausentes o con columnas de negocio alteradas se omiten o quedan vacías', () => {
  const preparar = (nombre, modo) => {
    const t = lector();
    t.s.obtenerDatosReportes(t.id, 'Ciclo 2026-II');
    const bd = libroCiclo(t.drive, t.id).api;
    if (modo === 'borrar') bd.deleteSheet(bd.getSheetByName(nombre));
    else bd.getSheetByName(nombre).getRange(1, 2, 1, 1).setValues([['Otro encabezado']]);
    return t;
  };
  ['SYS - Asignaciones', 'SYS - Entregas'].forEach(nombre => ['borrar', 'encabezado'].forEach(modo => {
    const t = preparar(nombre, modo);
    assert.throws(() => t.s.obtenerDatosReportes(t.id, 'Ciclo 2026-II'), /^Error: ESTRUCTURA: /, nombre + ' ' + modo);
  }));
  ['DB - Revistas (editor)', 'DB - Grupo Investigación', 'DB - Semilleros'].forEach(nombre => ['borrar', 'encabezado'].forEach(modo => {
    const t = preparar(nombre, modo);
    assert.deepEqual(plano(t.s.obtenerDatosReportes(t.id, 'Ciclo 2026-II')), { investigadores: [] }, nombre + ' ' + modo);
  }));
  // DB - Reg. Investigador sí es obligatoria, y su columna técnica ID también.
  let t = preparar('DB - Reg. Investigador', 'borrar');
  assert.throws(() => t.s.obtenerDatosReportes(t.id, 'Ciclo 2026-II'), /^Error: ESTRUCTURA: /);
  t = lector();
  t.s.obtenerDatosReportes(t.id, 'Ciclo 2026-II');
  libroCiclo(t.drive, t.id).api.getSheetByName('DB - Journal').getRange(1, 1, 1, 1).setValues([['Otro']]);
  assert.throws(() => t.s.obtenerDatosReportes(t.id, 'Ciclo 2026-II'), /^Error: ESTRUCTURA: /);
});

test('CA18: el cliente ya no contiene catálogos fijos de registros', () => {
  const fs = require('node:fs'), path = require('node:path');
  const cliente = fs.readFileSync(path.join(__dirname, '..', 'src', 'scripts', 'Reportes.html'), 'utf8');
  assert.equal(cliente.includes('catalogosRegistrosInv'), false);
  assert.equal(cliente.includes('pub-cuartil'), false);
});

test('CA15/CA21: lee por nombre con columnas desordenadas y una columna esperada ausente da vacío', () => {
  const { s, id, drive } = lector();
  s.obtenerDatosReportes(id, 'Ciclo 2026-II'); // la validación completa queda en caché; después se altera la pestaña
  const hoja = libroCiclo(drive, id).api.getSheetByName('DB - Revistas (editor)');
  const n = hoja.getLastColumn();
  const encabezados = hoja.getRange(1, 1, 1, n).getValues()[0];
  const i = encabezados.indexOf('NOMBRE DE LA REVISTA'), j = encabezados.indexOf('CUARTIL'), k = encabezados.indexOf('CIUDAD');
  [encabezados[i], encabezados[j]] = [encabezados[j], encabezados[i]];
  encabezados[k] = 'Columna renombrada';
  hoja.getRange(1, 1, 1, n).setValues([encabezados]);
  agregarFilas(drive, 'DB - Reg. Investigador', [ficha('F-1')]);
  agregarFilas(drive, 'DB - Revistas (editor)', [{ ID: 'R-1', 'NOMBRE DE LA REVISTA': 'Revista X', CUARTIL: 'Q1', 'PAÍS': 'Perú', CIUDAD: 'Lima' }]);
  agregarFilas(drive, 'SYS - Orígenes', [origen('O-1', 'DB - Reg. Investigador', 'F-1'), origen('O-2', 'DB - Revistas (editor)', 'R-1')]);
  const p = plano(s.obtenerDatosReportes(id, 'Ciclo 2026-II')).investigadores[0].publicaciones[0];
  assert.deepEqual([p.titulo, p.cuartil, p.pais, p.ciudad, p.lugar], ['Revista X', 'Q1', 'Perú', '', 'Perú']);
});

// Corte 6 de flujos reales: comparativo entre ciclos (CA26).
test('CA26: el comparativo cuenta filas por tabla y investigadores Verificada distintos de cada ciclo', () => {
  const { s, id, drive } = lector();
  agregarFilas(drive, 'DB - Journal', [{ ID: 'J-1' }, { ID: 'J-2' }]);
  agregarFilas(drive, 'SYS - Personas', [
    { 'ID investigador Empiria': 'P-1', 'Estado identidad': 'Verificada' }, { 'ID investigador Empiria': 'P-1', 'Estado identidad': 'Verificada' },
    { 'ID investigador Empiria': 'P-2', 'Estado identidad': 'Pendiente' }
  ]);
  s.cerrarCiclo(id, '2026-II');
  s.abrirCiclo(id, { id: '2027-I', fechaInicio: '2027-03-01', fechaFin: '2027-07-01' });
  const r = plano(s.obtenerComparativoCiclos(id));
  assert.ok(r.tablas.includes('DB - Journal') && r.tablas.every(t => /^DB - /.test(t)));
  assert.deepEqual(r.ciclos.map(c => [c.id, c.estado]).slice(0, 2), [['2027-I', 'ACTIVO'], ['2026-II', 'CERRADO']]);
  const [nuevo, viejo] = r.ciclos;
  assert.equal(viejo.filas['DB - Journal'], 2);
  assert.equal(viejo.investigadores, 1);
  assert.equal(viejo.error, '');
  assert.equal(nuevo.filas['DB - Journal'], 0);
  assert.equal(nuevo.investigadores, 0);
});

test('CA26: un ciclo cuya BD no abre sale con error y no rompe el resto; el lector también lo ve', () => {
  const { s, id, drive } = lector();
  agregarFilas(drive, 'DB - Journal', [{ ID: 'J-1' }]);
  s.cerrarCiclo(id, '2026-II');
  s.abrirCiclo(id, { id: '2027-I', fechaInicio: '2027-03-01', fechaFin: '2027-07-01' });
  const idBd = libroCiclo(drive, id).id;
  const original = s.SpreadsheetApp;
  s.SpreadsheetApp = { openById(x) { if (x === idBd) throw new Error('sin acceso'); return original.openById(x); } };
  const [nuevo, viejo] = plano(s.obtenerComparativoCiclos(id)).ciclos;
  assert.match(viejo.error, /^No se pudo abrir/);
  assert.equal(viejo.investigadores, null);
  assert.ok(Object.values(viejo.filas).every(v => v === null));
  assert.equal(nuevo.error, '');
  assert.equal(nuevo.filas['DB - Journal'], 0);
});

test('CA26: una tabla DB - … inexistente es null y no 0', () => {
  const { s, id, drive } = lector();
  s.cerrarCiclo(id, '2026-II');
  s.abrirCiclo(id, { id: '2027-I', fechaInicio: '2027-03-01', fechaFin: '2027-07-01' });
  const bd = libroCiclo(drive, id).api; // ciclo cerrado: la validación solo exige el activo
  bd.deleteSheet(bd.getSheetByName('DB - Journal'));
  const [nuevo, viejo] = plano(s.obtenerComparativoCiclos(id)).ciclos;
  assert.equal(viejo.filas['DB - Journal'], null);
  assert.equal(viejo.filas['DB - Conferencia'], 0);
  assert.equal(nuevo.filas['DB - Journal'], 0);
});
