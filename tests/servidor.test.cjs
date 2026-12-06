const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { servidorConInstancia, paginaCompuesta, agregarFilas, libroCiclo, libroRaiz } = require('./soporte.cjs');
const filasTareas = (drive, id) => { const h = libroCiclo(drive, id).api.getSheetByName('SYS - Tareas'); return h.getRange(2, 1, h.getLastRow() - 1, 13).getValues(); };
const opciones = { comportamiento: 'correcto' };
function actividad(id = 'operacion-prueba-1') {
  return { idOperacion: id, titulo: 'Seguimiento de noviembre', descripcion: 'Revisar avances', ciclo: 'Ciclo 2026-II', fecha: '2026-12-10', hora: '23:59', plantillaId: 'P1', hojaInicial: 'Hoja1', hojaFinal: 'Hoja3' };
}

test('publicar y reenviar la misma operación devuelve el mismo identificador', () => {
  const { s, id } = servidorConInstancia();
  const uno = s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), opciones);
  const dos = s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), opciones);
  assert.equal(uno.estado, 'Completado');
  assert.equal(uno.simulacion, true);
  assert.equal(uno.idTarea, dos.idTarea);
  assert.throws(() => s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad('operacion-prueba-2'), opciones), /DUPLICADO/);
});

test('cancelar antes o después impide confirmar una publicación con ese ID', () => {
  const { s, id } = servidorConInstancia();
  const datos = actividad();
  s.cancelarActividadDemo(id, 'Ciclo 2026-II', datos.idOperacion);
  assert.equal(s.publicarActividadDemo(id, 'Ciclo 2026-II', datos, opciones).estado, 'Cancelado');
  const otros = actividad('operacion-prueba-2');
  s.publicarActividadDemo(id, 'Ciclo 2026-II', otros, opciones);
  s.cancelarActividadDemo(id, 'Ciclo 2026-II', otros.idOperacion);
  assert.equal(s.publicarActividadDemo(id, 'Ciclo 2026-II', otros, opciones).estado, 'Cancelado');
});

test('valida ciclo, fecha, plantilla y rango en servidor, aunque se omita el cliente', () => {
  const { s, id } = servidorConInstancia();
  for (const cambio of [{ ciclo: 'Ciclo 2026-I' }, { fecha: '2026-10-01' }, { fecha: '2026-11-31' }, { fecha: '2027-01-01' }, { plantillaId: 'inexistente' }, { hojaInicial: 'Hoja5', hojaFinal: 'Hoja1' }, { titulo: '' }]) {
    assert.throws(() => s.publicarActividadDemo(id, 'Ciclo 2026-II', { ...actividad(), ...cambio }, opciones), /VALIDACION/);
  }
  assert.throws(() => s.cancelarActividadDemo(id, 'Ciclo 2026-II', 'x'), /inválido/);
  // `sesion` se ignora (CA6).
  assert.equal(s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), { ...opciones, sesion: 'x' }).estado, 'Completado');
  assert.equal(s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), opciones).estado, 'Completado');
});

test('rechaza una plantilla en uso en otro ciclo', () => {
  const { s, id } = servidorConInstancia();
  assert.throws(() => s.publicarActividadDemo(id, 'Ciclo 2026-II', { ...actividad(), plantillaId: 'P2' }, opciones), /VALIDACION/);
});

test('publicar rechaza una plantilla fuera de Plantillas/, en papelera o que no es hoja de cálculo', () => {
  const { s, id, drive } = servidorConInstancia();
  const ajena = drive.agregarArchivoHojas(drive.carpetaNueva('Otra'), 'Ajena');
  drive.agregarPlantilla(drive.carpetaNueva('Otra2'), { id: 'AJENA2', nombre: 'Ajena2', hojas: ['Hoja1', 'Hoja3'], creado: '2026-03-01T00:00:00-05:00' });
  drive.archivos.get('P2').papelera = true;
  for (const plantillaId of [ajena.id, 'AJENA2', 'P2']) assert.throws(() => s.publicarActividadDemo(id, 'Ciclo 2026-II', { ...actividad(), plantillaId }, opciones), /VALIDACION/);
});

test('los cuatro fallos simulados permiten reintentar la misma operación', () => {
  const { s, id } = servidorConInstancia();
  for (const [comportamiento, mensaje] of [['sinPermisos', /PERMISOS/], ['cuota', /CUOTA/], ['adjunto', /ADJUNTO/], ['sinConexion', /CONEXION/]]) {
    assert.throws(() => s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), { ...opciones, comportamiento }), mensaje);
  }
  assert.equal(s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), opciones).estado, 'Completado');
});

test('reportes: condiciones de prueba de estructura y repositorio', () => {
  const { s, id } = servidorConInstancia({ sembrar: true });
  assert.ok(s.obtenerDatosReportes(id, 'Ciclo 2026-II').investigadores.length > 0);
  assert.throws(() => s.obtenerDatosReportes(id, 'Ciclo 2026-II', { condicion: 'estructura' }), /ESTRUCTURA/);
  assert.throws(() => s.obtenerDatosReportes(id, 'Ciclo 2026-II', { condicion: 'repositorio' }), /REPOSITORIO/);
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

// Estado y fechas del ciclo en SYS - Ciclos de la raíz (cerrar ciclos es de la fase 3: se edita el doble).
const cambiarCiclo = (drive, id, ciclo, columna, valor) => {
  const h = libroRaiz(drive, id).api.getSheetByName('SYS - Ciclos');
  const v = h.getRange(1, 1, h.getLastRow(), h.getLastColumn()).getValues();
  h.getRange(v.findIndex(f => f[0] === ciclo) + 1, v[0].indexOf(columna) + 1).setValue(valor);
};

test('el ciclo publicable es el ACTIVO de SYS - Ciclos', () => {
  const { s, id } = servidorConInstancia();
  assert.throws(() => s.publicarActividadDemo(id, 'Ciclo 2026-II', { ...actividad(), ciclo: 'Ciclo 2026-I' }, opciones), /VALIDACION: solo se puede publicar en el ciclo activo/);
  assert.equal(s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), opciones).estado, 'Completado');
});

test('CA13/CA21: PERMISO: ciclo cerrado al escribir en un ciclo CERRADO; leerlo sí se puede', () => {
  const { s, id, drive } = servidorConInstancia();
  const abierta = s.abrirInstancia_(id);
  assert.equal(s.abrirCicloInstancia_(abierta, 'Ciclo 2026-I').estado, 'CERRADO');
  assert.equal(s.abrirCicloInstancia_(abierta, '2026-I').nombre, 'Ciclo 2026-I');
  assert.throws(() => s.abrirCicloInstancia_(abierta, 'Ciclo 2026-I', true), /^Error: PERMISO: ciclo cerrado$/);
  assert.throws(() => s.abrirCicloInstancia_(abierta, '2030-I'), /^Error: INSTANCIA: ciclo desconocido$/);
  assert.equal(s.abrirCicloInstancia_(abierta, '2026-II', true).ids.bd, libroCiclo(drive, id).id);
  // Estado = CERRADO puesto a mano en el ciclo activo: con la instancia en caché, publicar se rechaza.
  s.obtenerContextoTareas(id, 'Ciclo 2026-II');
  cambiarCiclo(drive, id, '2026-II', 'Estado', 'CERRADO');
  const antes = filasTareas(drive, id).length;
  assert.throws(() => s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), opciones), /^Error: PERMISO: ciclo cerrado$/);
  assert.equal(filasTareas(drive, id).length, antes);
  assert.equal(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II').plantillas.length, 2);
});

test('CA2: estado y cicloAsociado salen de SYS - Tareas; la fila Completado más antigua manda', () => {
  const { s, id, drive } = servidorConInstancia();
  const por = () => Object.fromEntries(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II').plantillas.map(p => [p.id, [p.estado, p.cicloAsociado]]));
  assert.deepEqual(por(), { P1: ['disponible', null], P2: ['en_uso', 'Ciclo 2026-I'] });
  agregarFilas(drive, 'SYS - Tareas', [{ 'ID operación': 'anterior-0001', 'ID plantilla': 'P2', Ciclo: 'Ciclo 2025-II', Estado: 'Completado', 'Fecha registro': '2026-01-01T00:00:00.000Z' },
    { 'ID operación': 'cancelada-0001', 'ID plantilla': 'P1', Ciclo: 'Ciclo 2026-I', Estado: 'Cancelado', 'Fecha registro': '2026-01-01T00:00:00.000Z' }]);
  assert.deepEqual(por(), { P1: ['disponible', null], P2: ['en_uso', 'Ciclo 2025-II'] });
});

test('CA6: publicar escribe una fila Completado, reenviar no duplica y una plantilla en uso en el ciclo se reutiliza', () => {
  const { s, id, drive } = servidorConInstancia();
  const uno = s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), opciones);
  assert.equal(s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), opciones).idTarea, uno.idTarea);
  const filas = filasTareas(drive, id);
  assert.equal(filas.length, 2);
  assert.equal([filas[1][0], filas[1][1], filas[1][2], filas[1][3], filas[1][6], filas[1][10], filas[1][12]].join('|'), ['operacion-prueba-1', uno.idTarea, 'Ciclo 2026-II', 'DEMO-CLS-2026-II', 'P1', 'Completado', 'Sí'].join('|'));
  assert.deepEqual(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II').plantillas.filter(p => p.id === 'P1').map(p => p.estado + '|' + p.cicloAsociado).join(), 'en_uso|Ciclo 2026-II');
  assert.equal(s.publicarActividadDemo(id, 'Ciclo 2026-II', { ...actividad('operacion-prueba-2'), titulo: 'Otro título' }, opciones).estado, 'Completado');
});

test('CA6: solo lectura, texto protegido de fórmulas', () => {
  const { s, id, drive } = servidorConInstancia();
  s.publicarActividadDemo(id, 'Ciclo 2026-II', { ...actividad(), titulo: '=HYPERLINK("x")' }, opciones);
  assert.equal(filasTareas(drive, id)[1][4], "'=HYPERLINK(\"x\")");
  drive.estado.acceso = 'VIEW';
  s.CacheService.getUserCache().remove('EMPIRIA_INSTANCIA_' + id);
  const antes = filasTareas(drive, id).length;
  assert.throws(() => s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad('operacion-prueba-9'), opciones), /PERMISO/);
  assert.throws(() => s.cancelarActividadDemo(id, 'Ciclo 2026-II', 'operacion-prueba-9'), /PERMISO/);
  assert.equal(filasTareas(drive, id).length, antes);
});

test('CA7: cancelar pasa la fila a Cancelado o registra una fila Cancelado si no existía', () => {
  const { s, id, drive } = servidorConInstancia();
  s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), opciones);
  s.cancelarActividadDemo(id, 'Ciclo 2026-II', 'operacion-prueba-1');
  s.cancelarActividadDemo(id, 'Ciclo 2026-II', 'operacion-prueba-2');
  const filas = filasTareas(drive, id);
  assert.deepEqual(filas.map(f => [f[0], f[10]]), [['semilla-p2-0001', 'Completado'], ['operacion-prueba-1', 'Cancelado'], ['operacion-prueba-2', 'Cancelado']]);
  assert.equal(s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad('operacion-prueba-2'), opciones).estado, 'Cancelado');
  assert.equal(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II').plantillas.find(p => p.id === 'P1').estado, 'disponible');
});

test('CA8: un error simulado no deja fila en SYS - Tareas', () => {
  const { s, id, drive } = servidorConInstancia();
  for (const comportamiento of ['sinPermisos', 'cuota', 'adjunto', 'sinConexion']) assert.throws(() => s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), { comportamiento }));
  assert.equal(filasTareas(drive, id).length, 1);
});

test('CA6: reenviar una operación registrada la devuelve aunque cambie la fecha de fin del ciclo', () => {
  const { s, id, drive } = servidorConInstancia();
  const uno = s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), opciones);
  s.cancelarActividadDemo(id, 'Ciclo 2026-II', 'operacion-prueba-3');
  cambiarCiclo(drive, id, '2026-II', 'Fecha fin', '2026-11-01');
  assert.throws(() => s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad('operacion-prueba-4'), opciones), /VALIDACION: fecha/);
  assert.equal(s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), opciones).idTarea, uno.idTarea);
  assert.equal(s.publicarActividadDemo(id, 'Ciclo 2026-II', { ...actividad('operacion-prueba-3'), fecha: '2020-01-01' }, opciones).estado, 'Cancelado');
});

const filaCatalogo = (drive, id, catalogo, ciclo) => {
  const h = libroRaiz(drive, id).api.getSheetByName('CFG - Catálogos');
  const v = h.getRange(1, 1, h.getLastRow(), 4).getValues();
  const i = v.findIndex(f => f[0] === catalogo && String(f[3]).includes('"ciclo":"' + ciclo + '"'));
  return { h, fila: i + 1, extra: JSON.parse(v[i][3]) };
};

test('CA10: contexto con ciclos (SYS - Ciclos), clases y tareas', () => {
  const { s, id } = servidorConInstancia();
  s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), opciones);
  const c = JSON.parse(JSON.stringify(s.obtenerContextoTareas(id, 'Ciclo 2026-II')));
  assert.deepEqual(c.ciclos.map(x => [x.nombre, x.estado, x.fechaFin]), [['Ciclo 2026-II', 'ACTIVO', '2026-12-31'], ['Ciclo 2026-I', 'CERRADO', '2026-06-30'], ['Ciclo 2025-II', 'CERRADO', '2025-12-31']]);
  assert.deepEqual(c.clases['Ciclo 2026-II'], { id: 'DEMO-CLS-2026-II', nombre: 'Investigadores 2026-II', estudiantes: ['Mariana Quispe', 'Jorge Ríos', 'Valeria Soto'] });
  assert.deepEqual(Object.keys(c.clases).sort(), ['Ciclo 2025-II', 'Ciclo 2026-I', 'Ciclo 2026-II']);
  assert.deepEqual(c.tareas.map(t => [t.ciclo, t.titulo, t.estado, t.idPlantilla]), [['Ciclo 2026-I', 'Informe financiero', 'Completado', 'P2'], ['Ciclo 2026-II', 'Seguimiento de noviembre', 'Completado', 'P1']]);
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
    assert.throws(() => s.obtenerContextoTareas(id, 'Ciclo 2026-II'), patron);
  }
});

test('CA9: sin el catálogo clasesClassroom el contexto no tiene clases', () => {
  const { s, id, drive } = servidorConInstancia();
  const h = libroRaiz(drive, id).api.getSheetByName('CFG - Catálogos');
  const n = h.getLastRow();
  const v = h.getRange(1, 1, n, 4).getValues();
  v.forEach((f, i) => { if (f[0] === 'clasesClassroom') h.getRange(i + 1, 1).setValue('otro'); });
  assert.deepEqual(JSON.parse(JSON.stringify(s.obtenerContextoTareas(id, 'Ciclo 2026-II').clases)), {});
  assert.equal(s.publicarActividadDemo(id, 'Ciclo 2026-II', actividad(), opciones).estado, 'Completado');
  assert.equal(filasTareas(drive, id)[1][3], '');
});

test('CA14/CA16: los endpoints usan el ciclo recibido; un ciclo CERRADO se lee de su BD y no admite escrituras', () => {
  const { s, id, drive } = servidorConInstancia();
  assert.deepEqual(JSON.parse(JSON.stringify(s.obtenerDatosReportes(id, 'Ciclo 2026-I'))), { investigadores: [] });
  assert.equal(s.obtenerPlantillasTarea(id, 'Ciclo 2026-I').plantillas.length, 0);
  assert.equal(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II').plantillas.length, 2);
  assert.throws(() => s.publicarActividadDemo(id, 'Ciclo 2026-I', { ...actividad(), ciclo: 'Ciclo 2026-I' }, opciones), /^Error: PERMISO: ciclo cerrado$/);
  assert.throws(() => s.crearPlantillaInstancia(id, 'Ciclo 2026-I', 'Otra', ''), /^Error: PERMISO: ciclo cerrado$/);
  assert.throws(() => s.cancelarActividadDemo(id, 'Ciclo 2026-I', 'operacion-prueba-9'), /^Error: PERMISO: ciclo cerrado$/);
  assert.equal(filasTareas(drive, id).length, 1);
  assert.throws(() => s.obtenerContextoTareas(id, 'Ciclo 2030-I'), /^Error: INSTANCIA: ciclo desconocido$/);
});
