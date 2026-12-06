const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { servidorConInstancia, paginaCompuesta, agregarFilas } = require('./soporte.cjs');
const filasTareas = (drive, id) => { const h = drive.libroPorNombre(id, 'Empiria_Base_de_Datos').api.getSheetByName('SYS - Tareas'); return h.getRange(2, 1, h.getLastRow() - 1, 13).getValues(); };
const opciones = { comportamiento: 'correcto' };
function actividad(id = 'operacion-prueba-1') {
  return { idOperacion: id, titulo: 'Seguimiento de noviembre', descripcion: 'Revisar avances', ciclo: 'Ciclo 2026-II', fecha: '2026-12-10', hora: '23:59', plantillaId: 'P1', hojaInicial: 'Hoja1', hojaFinal: 'Hoja3' };
}

test('publicar y reenviar la misma operación devuelve el mismo identificador', () => {
  const { s, id } = servidorConInstancia();
  const uno = s.publicarActividadDemo(id, actividad(), opciones);
  const dos = s.publicarActividadDemo(id, actividad(), opciones);
  assert.equal(uno.estado, 'Completado');
  assert.equal(uno.simulacion, true);
  assert.equal(uno.idTarea, dos.idTarea);
  assert.throws(() => s.publicarActividadDemo(id, actividad('operacion-prueba-2'), opciones), /DUPLICADO/);
});

test('cancelar antes o después impide confirmar una publicación con ese ID', () => {
  const { s, id } = servidorConInstancia();
  const datos = actividad();
  s.cancelarActividadDemo(id, datos.idOperacion);
  assert.equal(s.publicarActividadDemo(id, datos, opciones).estado, 'Cancelado');
  const otros = actividad('operacion-prueba-2');
  s.publicarActividadDemo(id, otros, opciones);
  s.cancelarActividadDemo(id, otros.idOperacion);
  assert.equal(s.publicarActividadDemo(id, otros, opciones).estado, 'Cancelado');
});

test('valida ciclo, fecha, plantilla y rango en servidor, aunque se omita el cliente', () => {
  const { s, id } = servidorConInstancia();
  for (const cambio of [{ ciclo: 'Ciclo 2026-I' }, { fecha: '2026-10-01' }, { fecha: '2026-11-31' }, { fecha: '2027-01-01' }, { plantillaId: 'inexistente' }, { hojaInicial: 'Hoja5', hojaFinal: 'Hoja1' }, { titulo: '' }]) {
    assert.throws(() => s.publicarActividadDemo(id, { ...actividad(), ...cambio }, opciones), /VALIDACION/);
  }
  assert.throws(() => s.cancelarActividadDemo(id, 'x'), /inválido/);
  // `sesion` se ignora (CA6).
  assert.equal(s.publicarActividadDemo(id, actividad(), { ...opciones, sesion: 'x' }).estado, 'Completado');
  assert.equal(s.publicarActividadDemo(id, actividad(), opciones).estado, 'Completado');
});

test('rechaza una plantilla en uso en otro ciclo', () => {
  const { s, id } = servidorConInstancia();
  assert.throws(() => s.publicarActividadDemo(id, { ...actividad(), plantillaId: 'P2' }, opciones), /VALIDACION/);
});

test('publicar rechaza una plantilla fuera de Plantillas/, en papelera o que no es hoja de cálculo', () => {
  const { s, id, drive } = servidorConInstancia();
  const ajena = drive.agregarArchivoHojas(drive.carpetaNueva('Otra'), 'Ajena');
  drive.agregarPlantilla(drive.carpetaNueva('Otra2'), { id: 'AJENA2', nombre: 'Ajena2', hojas: ['Hoja1', 'Hoja3'], creado: '2026-03-01T00:00:00-05:00' });
  drive.archivos.get('P2').papelera = true;
  for (const plantillaId of [ajena.id, 'AJENA2', 'P2']) assert.throws(() => s.publicarActividadDemo(id, { ...actividad(), plantillaId }, opciones), /VALIDACION/);
});

test('los cuatro fallos simulados permiten reintentar la misma operación', () => {
  const { s, id } = servidorConInstancia();
  for (const [comportamiento, mensaje] of [['sinPermisos', /PERMISOS/], ['cuota', /CUOTA/], ['adjunto', /ADJUNTO/], ['sinConexion', /CONEXION/]]) {
    assert.throws(() => s.publicarActividadDemo(id, actividad(), { ...opciones, comportamiento }), mensaje);
  }
  assert.equal(s.publicarActividadDemo(id, actividad(), opciones).estado, 'Completado');
});

test('reportes: condiciones de prueba de estructura y repositorio', () => {
  const { s, id } = servidorConInstancia({ sembrar: true });
  assert.ok(s.obtenerDatosReportes(id).investigadores.length > 0);
  assert.throws(() => s.obtenerDatosReportes(id, { condicion: 'estructura' }), /ESTRUCTURA/);
  assert.throws(() => s.obtenerDatosReportes(id, { condicion: 'repositorio' }), /REPOSITORIO/);
});

test('composición Apps Script y sintaxis de todos los bloques del cliente de cada página', () => {
  const { s } = servidorConInstancia();
  const paginas = Object.keys(s.VISTAS_).map(vista => paginaCompuesta({ servidor: s, vista }));
  paginas.push(paginaCompuesta({ servidor: s, motivo: { estado: 'sin_instancia', id: '', nombre: '', editable: false, faltantes: [], invalidos: [] } }));
  for (const html of paginas) {
    assert.ok(!html.includes('<?'));
    let cuenta = 0;
    for (const bloque of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (/application\/json/.test(bloque[1])) { JSON.parse(bloque[2]); cuenta++; continue; }
      new vm.Script(bloque[2]);
      cuenta++;
    }
    assert.ok(cuenta >= 4);
  }
});

test('el ciclo publicable sigue a CICLO_VIGENTE de la instancia', () => {
  const { s, id } = servidorConInstancia();
  s.actualizarParametroSistema(id, 'CICLO_VIGENTE', '2026-I');
  assert.throws(() => s.publicarActividadDemo(id, actividad(), opciones), /VALIDACION: solo se puede publicar en el ciclo activo/);
  s.actualizarParametroSistema(id, 'CICLO_VIGENTE', '2026-II');
  assert.equal(s.publicarActividadDemo(id, actividad(), opciones).estado, 'Completado');
});

test('CA2: estado y cicloAsociado salen de SYS - Tareas; la fila Completado más antigua manda', () => {
  const { s, id, drive } = servidorConInstancia();
  const por = () => Object.fromEntries(s.obtenerPlantillasTarea(id).plantillas.map(p => [p.id, [p.estado, p.cicloAsociado]]));
  assert.deepEqual(por(), { P1: ['disponible', null], P2: ['en_uso', 'Ciclo 2026-I'] });
  agregarFilas(drive, 'SYS - Tareas', [{ 'ID operación': 'anterior-0001', 'ID plantilla': 'P2', Ciclo: 'Ciclo 2025-II', Estado: 'Completado', 'Fecha registro': '2026-01-01T00:00:00.000Z' },
    { 'ID operación': 'cancelada-0001', 'ID plantilla': 'P1', Ciclo: 'Ciclo 2026-I', Estado: 'Cancelado', 'Fecha registro': '2026-01-01T00:00:00.000Z' }]);
  assert.deepEqual(por(), { P1: ['disponible', null], P2: ['en_uso', 'Ciclo 2025-II'] });
});

test('CA6: publicar escribe una fila Completado, reenviar no duplica y una plantilla en uso en el ciclo se reutiliza', () => {
  const { s, id, drive } = servidorConInstancia();
  const uno = s.publicarActividadDemo(id, actividad(), opciones);
  assert.equal(s.publicarActividadDemo(id, actividad(), opciones).idTarea, uno.idTarea);
  const filas = filasTareas(drive, id);
  assert.equal(filas.length, 2);
  assert.equal([filas[1][0], filas[1][1], filas[1][2], filas[1][3], filas[1][6], filas[1][10], filas[1][12]].join('|'), ['operacion-prueba-1', uno.idTarea, 'Ciclo 2026-II', 'DEMO-CLS-2026-II', 'P1', 'Completado', 'Sí'].join('|'));
  assert.deepEqual(s.obtenerPlantillasTarea(id).plantillas.filter(p => p.id === 'P1').map(p => p.estado + '|' + p.cicloAsociado).join(), 'en_uso|Ciclo 2026-II');
  assert.equal(s.publicarActividadDemo(id, { ...actividad('operacion-prueba-2'), titulo: 'Otro título' }, opciones).estado, 'Completado');
});

test('CA6: solo lectura, texto protegido de fórmulas', () => {
  const { s, id, drive } = servidorConInstancia();
  s.publicarActividadDemo(id, { ...actividad(), titulo: '=HYPERLINK("x")' }, opciones);
  assert.equal(filasTareas(drive, id)[1][4], "'=HYPERLINK(\"x\")");
  drive.estado.acceso = 'VIEW';
  s.CacheService.getUserCache().remove('EMPIRIA_INSTANCIA_' + id);
  const antes = filasTareas(drive, id).length;
  assert.throws(() => s.publicarActividadDemo(id, actividad('operacion-prueba-9'), opciones), /PERMISO/);
  assert.throws(() => s.cancelarActividadDemo(id, 'operacion-prueba-9'), /PERMISO/);
  assert.equal(filasTareas(drive, id).length, antes);
});

test('CA7: cancelar pasa la fila a Cancelado o registra una fila Cancelado si no existía', () => {
  const { s, id, drive } = servidorConInstancia();
  s.publicarActividadDemo(id, actividad(), opciones);
  s.cancelarActividadDemo(id, 'operacion-prueba-1');
  s.cancelarActividadDemo(id, 'operacion-prueba-2');
  const filas = filasTareas(drive, id);
  assert.deepEqual(filas.map(f => [f[0], f[10]]), [['semilla-p2-0001', 'Completado'], ['operacion-prueba-1', 'Cancelado'], ['operacion-prueba-2', 'Cancelado']]);
  assert.equal(s.publicarActividadDemo(id, actividad('operacion-prueba-2'), opciones).estado, 'Cancelado');
  assert.equal(s.obtenerPlantillasTarea(id).plantillas.find(p => p.id === 'P1').estado, 'disponible');
});

test('CA8: un error simulado no deja fila en SYS - Tareas', () => {
  const { s, id, drive } = servidorConInstancia();
  for (const comportamiento of ['sinPermisos', 'cuota', 'adjunto', 'sinConexion']) assert.throws(() => s.publicarActividadDemo(id, actividad(), { comportamiento }));
  assert.equal(filasTareas(drive, id).length, 1);
});

test('CA6: reenviar una operación registrada la devuelve aunque cambie el ciclo vigente', () => {
  const { s, id } = servidorConInstancia();
  const uno = s.publicarActividadDemo(id, actividad(), opciones);
  s.cancelarActividadDemo(id, 'operacion-prueba-3');
  s.actualizarParametroSistema(id, 'CICLO_VIGENTE', '2026-I');
  assert.equal(s.publicarActividadDemo(id, actividad(), opciones).idTarea, uno.idTarea);
  assert.equal(s.publicarActividadDemo(id, { ...actividad('operacion-prueba-3'), fecha: '2020-01-01' }, opciones).estado, 'Cancelado');
});

const filaCatalogo = (drive, id, catalogo, ciclo) => {
  const h = drive.libroPorNombre(id, 'Empiria_Base_de_Datos').api.getSheetByName('CFG - Catálogos');
  const v = h.getRange(1, 1, h.getLastRow(), 4).getValues();
  const i = v.findIndex(f => f[0] === catalogo && String(f[3]).includes('"ciclo":"' + ciclo + '"'));
  return { h, fila: i + 1, extra: JSON.parse(v[i][3]) };
};

test('CA10: contexto con ciclos, clases y tareas; estado derivado de CICLO_VIGENTE', () => {
  const { s, id } = servidorConInstancia();
  s.publicarActividadDemo(id, actividad(), opciones);
  let c = JSON.parse(JSON.stringify(s.obtenerContextoTareas(id)));
  assert.deepEqual(c.ciclos.map(x => [x.nombre, x.estado, x.fechaFin]), [['Ciclo 2026-II', 'ACTIVO', '2026-12-31'], ['Ciclo 2026-I', 'CERRADO', '2026-06-30'], ['Ciclo 2025-II', 'CERRADO', '2025-12-31']]);
  assert.deepEqual(c.clases['Ciclo 2026-II'], { id: 'DEMO-CLS-2026-II', nombre: 'Investigadores 2026-II', estudiantes: ['Mariana Quispe', 'Jorge Ríos', 'Valeria Soto'] });
  assert.deepEqual(Object.keys(c.clases).sort(), ['Ciclo 2025-II', 'Ciclo 2026-I', 'Ciclo 2026-II']);
  assert.deepEqual(c.tareas.map(t => [t.ciclo, t.titulo, t.estado, t.idPlantilla]), [['Ciclo 2026-I', 'Informe financiero', 'Completado', 'P2'], ['Ciclo 2026-II', 'Seguimiento de noviembre', 'Completado', 'P1']]);
  s.actualizarParametroSistema(id, 'CICLO_VIGENTE', '2026-I');
  c = JSON.parse(JSON.stringify(s.obtenerContextoTareas(id)));
  assert.deepEqual(c.ciclos.map(x => x.estado), ['CERRADO', 'ACTIVO', 'CERRADO']);
  assert.throws(() => s.obtenerContextoTareas(), /INSTANCIA: /);
});

test('CA10: filas inválidas de clasesClassroom dan ESTRUCTURA con su fila', () => {
  const casos = [
    ['ciclo inexistente', (h, f, e) => h.getRange(f, 4).setValue(JSON.stringify({ ...e, ciclo: '2030-I' })), /ESTRUCTURA: .*ciclo inexistente.*fila \d+/],
    ['estudiantes no es lista de textos', (h, f, e) => h.getRange(f, 4).setValue(JSON.stringify({ ...e, estudiantes: ['Ana', 3] })), /ESTRUCTURA: .*lista de textos.*fila \d+/],
    ['ciclo repetido', (h, f, e) => h.getRange(f, 4).setValue(JSON.stringify({ ...e, ciclo: '2026-I' })), /ESTRUCTURA: .*repite el ciclo 2026-I.*fila \d+/]
  ];
  for (const [, cambiar, patron] of casos) {
    const { s, id, drive } = servidorConInstancia();
    const { h, fila, extra } = filaCatalogo(drive, id, 'clasesClassroom', '2025-II');
    cambiar(h, fila, extra);
    assert.throws(() => s.obtenerContextoTareas(id), patron);
  }
});

test('CA9: sin el catálogo clasesClassroom el contexto no tiene clases', () => {
  const { s, id, drive } = servidorConInstancia();
  const h = drive.libroPorNombre(id, 'Empiria_Base_de_Datos').api.getSheetByName('CFG - Catálogos');
  const n = h.getLastRow();
  const v = h.getRange(1, 1, n, 4).getValues();
  v.forEach((f, i) => { if (f[0] === 'clasesClassroom') h.getRange(i + 1, 1).setValue('otro'); });
  assert.deepEqual(JSON.parse(JSON.stringify(s.obtenerContextoTareas(id).clases)), {});
  assert.equal(s.publicarActividadDemo(id, actividad(), opciones).estado, 'Completado');
  assert.equal(filasTareas(drive, id)[1][3], '');
});
