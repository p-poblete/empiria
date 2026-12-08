const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { servidorConInstancia, paginaCompuesta, agregarFilas, libroCiclo, libroRaiz } = require('./soporte.cjs');
// El Registro del ciclo encabeza siempre el catálogo; estas pruebas miran solo Plantillas/.
const sinBase = r => ({ ...r, plantillas: r.plantillas.filter(p => !p.base) });
const filasTareas = (drive, id) => { const h = libroCiclo(drive, id).api.getSheetByName('SYS - Tareas'); return h.getRange(2, 1, h.getLastRow() - 1, 13).getValues(); };
function actividad(id = 'operacion-prueba-1') {
  return { idOperacion: id, titulo: 'Seguimiento de noviembre', descripcion: 'Revisar avances', fecha: '2026-12-10', hora: '23:59', plantillaId: 'P1', idClase: 'DEMO-CLS-2026-II', hojaInicial: 'R - Reg. Investigador', hojaFinal: 'R - Semilleros' };
}

test('publicar y reenviar la misma operación devuelve el mismo identificador', () => {
  const { s, id } = servidorConInstancia();
  const uno = s.publicarTarea(id, 'Ciclo 2026-II', actividad());
  const dos = s.publicarTarea(id, 'Ciclo 2026-II', actividad());
  assert.equal(uno.estado, 'Completado');
    assert.equal(uno.idTarea, dos.idTarea);
  assert.throws(() => s.publicarTarea(id, 'Ciclo 2026-II', actividad('operacion-prueba-2')), /DUPLICADO/);
});

test('cancelar antes o después impide confirmar una publicación con ese ID', () => {
  const { s, id } = servidorConInstancia();
  const datos = actividad();
  s.cancelarTarea(id, 'Ciclo 2026-II', datos.idOperacion);
  assert.equal(s.publicarTarea(id, 'Ciclo 2026-II', datos).estado, 'Cancelado');
  const otros = actividad('operacion-prueba-2');
  s.publicarTarea(id, 'Ciclo 2026-II', otros);
  s.cancelarTarea(id, 'Ciclo 2026-II', otros.idOperacion);
  assert.equal(s.publicarTarea(id, 'Ciclo 2026-II', otros).estado, 'Cancelado');
});

test('valida ciclo, fecha, plantilla y rango en servidor, aunque se omita el cliente', () => {
  const { s, id } = servidorConInstancia();
  for (const cambio of [{ fecha: '2026-10-01' }, { fecha: '2026-11-31' }, { fecha: '2027-01-01' }, { plantillaId: 'inexistente' }, { hojaInicial: 'R - Semilleros', hojaFinal: 'R - Reg. Investigador' }, { hojaInicial: 'Hoja1', hojaFinal: 'Hoja1' }, { titulo: '' }]) {
    assert.throws(() => s.publicarTarea(id, 'Ciclo 2026-II', { ...actividad(), ...cambio }), /VALIDACION/);
  }
  assert.throws(() => s.cancelarTarea(id, 'Ciclo 2026-II', 'x'), /inválido/);
  // `sesion` se ignora (CA6).
  assert.equal(s.publicarTarea(id, 'Ciclo 2026-II', actividad(), ).estado, 'Completado');
  assert.equal(s.publicarTarea(id, 'Ciclo 2026-II', actividad()).estado, 'Completado');
});

test('rechaza una plantilla en uso en otro ciclo', () => {
  const { s, id } = servidorConInstancia();
  assert.throws(() => s.publicarTarea(id, 'Ciclo 2026-II', { ...actividad(), plantillaId: 'P2' }), /VALIDACION/);
});

test('publicar rechaza una plantilla fuera de Plantillas/, en papelera o que no es hoja de cálculo', () => {
  const { s, id, drive } = servidorConInstancia();
  const ajena = drive.agregarArchivoHojas(drive.carpetaNueva('Otra'), 'Ajena');
  drive.agregarPlantilla(drive.carpetaNueva('Otra2'), { id: 'AJENA2', nombre: 'Ajena2', hojas: ['LEER PRIMERO', 'R - Journal'], creado: '2026-03-01T00:00:00-05:00' });
  drive.archivos.get('P2').papelera = true;
  for (const plantillaId of [ajena.id, 'AJENA2', 'P2']) assert.throws(() => s.publicarTarea(id, 'Ciclo 2026-II', { ...actividad(), plantillaId }), /VALIDACION/);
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
  assert.throws(() => s.publicarTarea(id, 'Ciclo 2026-I', actividad()), /^Error: PERMISO: ciclo cerrado$/);
  assert.equal(s.publicarTarea(id, 'Ciclo 2026-II', actividad()).estado, 'Completado');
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
  assert.throws(() => s.publicarTarea(id, 'Ciclo 2026-II', actividad()), /^Error: PERMISO: ciclo cerrado$/);
  assert.equal(filasTareas(drive, id).length, antes);
  assert.equal(sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II')).plantillas.length, 2);
});

test('CA2: estado y cicloAsociado salen de SYS - Tareas; la fila Completado más antigua manda', () => {
  const { s, id, drive } = servidorConInstancia();
  const por = () => Object.fromEntries(sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II')).plantillas.map(p => [p.id, [p.estado, p.cicloAsociado]]));
  assert.deepEqual(por(), { P1: ['disponible', null], P2: ['en_uso', 'Ciclo 2026-I'] });
  agregarFilas(drive, 'SYS - Tareas', [{ 'ID operación': 'anterior-0001', 'ID plantilla': 'P2', Ciclo: 'Ciclo 2025-II', Estado: 'Completado', 'Fecha registro': '2026-01-01T00:00:00.000Z' },
    { 'ID operación': 'cancelada-0001', 'ID plantilla': 'P1', Ciclo: 'Ciclo 2026-I', Estado: 'Cancelado', 'Fecha registro': '2026-01-01T00:00:00.000Z' }]);
  assert.deepEqual(por(), { P1: ['disponible', null], P2: ['en_uso', 'Ciclo 2025-II'] });
});

test('el Registro del ciclo encabeza el catálogo como plantilla base y se puede publicar con él', () => {
  const { s, id } = servidorConInstancia();
  const [base, ...resto] = s.obtenerPlantillasTarea(id, 'Ciclo 2026-II').plantillas;
  assert.equal(base.base, true);
  assert.equal(base.nombre, 'Empiria_Registro');
  assert.equal(base.estado, 'disponible');
  assert.ok(resto.every(p => !p.base));
  assert.equal(s.publicarTarea(id, 'Ciclo 2026-II', { ...actividad(), plantillaId: base.id }).estado, 'Completado');
  const usada = s.obtenerPlantillasTarea(id, 'Ciclo 2026-II').plantillas[0];
  assert.deepEqual([usada.id, usada.estado, usada.cicloAsociado], [base.id, 'en_uso', 'Ciclo 2026-II']);
});

test('CA6: publicar escribe una fila Completado, reenviar no duplica y una plantilla en uso en el ciclo se reutiliza', () => {
  const { s, id, drive } = servidorConInstancia();
  const uno = s.publicarTarea(id, 'Ciclo 2026-II', actividad());
  assert.equal(s.publicarTarea(id, 'Ciclo 2026-II', actividad()).idTarea, uno.idTarea);
  const filas = filasTareas(drive, id);
  assert.equal(filas.length, 2);
  assert.equal([filas[1][0], filas[1][1], filas[1][2], filas[1][3], filas[1][6], filas[1][10], filas[1][12]].join('|'), ['operacion-prueba-1', uno.idTarea, 'Ciclo 2026-II', 'DEMO-CLS-2026-II', 'P1', 'Completado', 'https://classroom.google.com/c/DEMO-CLS-2026-II/a/CW1/details'].join('|'));
  assert.deepEqual(sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II')).plantillas.filter(p => p.id === 'P1').map(p => p.estado + '|' + p.cicloAsociado).join(), 'en_uso|Ciclo 2026-II');
  assert.equal(s.publicarTarea(id, 'Ciclo 2026-II', { ...actividad('operacion-prueba-2'), titulo: 'Otro título' }).estado, 'Completado');
});

test('CA6: solo lectura, texto protegido de fórmulas', () => {
  const { s, id, drive } = servidorConInstancia();
  s.publicarTarea(id, 'Ciclo 2026-II', { ...actividad(), titulo: '=HYPERLINK("x")' });
  assert.equal(filasTareas(drive, id)[1][4], "'=HYPERLINK(\"x\")");
  drive.estado.acceso = 'VIEW';
  s.CacheService.getUserCache().remove('EMPIRIA_INSTANCIA_' + id);
  const antes = filasTareas(drive, id).length;
  assert.throws(() => s.publicarTarea(id, 'Ciclo 2026-II', actividad('operacion-prueba-9')), /PERMISO/);
  assert.throws(() => s.cancelarTarea(id, 'Ciclo 2026-II', 'operacion-prueba-9'), /PERMISO/);
  assert.equal(filasTareas(drive, id).length, antes);
});

test('CA7: cancelar pasa la fila a Cancelado o registra una fila Cancelado si no existía', () => {
  const { s, id, drive } = servidorConInstancia();
  s.publicarTarea(id, 'Ciclo 2026-II', actividad());
  s.cancelarTarea(id, 'Ciclo 2026-II', 'operacion-prueba-1');
  s.cancelarTarea(id, 'Ciclo 2026-II', 'operacion-prueba-2');
  const filas = filasTareas(drive, id);
  assert.deepEqual(filas.map(f => [f[0], f[10]]), [['semilla-p2-0001', 'Completado'], ['operacion-prueba-1', 'Cancelado'], ['operacion-prueba-2', 'Cancelado']]);
  assert.equal(s.publicarTarea(id, 'Ciclo 2026-II', actividad('operacion-prueba-2')).estado, 'Cancelado');
  assert.equal(sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II')).plantillas.find(p => p.id === 'P1').estado, 'disponible');
});

test('CA6: reenviar una operación registrada la devuelve aunque cambie la fecha de fin del ciclo', () => {
  const { s, id, drive } = servidorConInstancia();
  const uno = s.publicarTarea(id, 'Ciclo 2026-II', actividad());
  s.cancelarTarea(id, 'Ciclo 2026-II', 'operacion-prueba-3');
  cambiarCiclo(drive, id, '2026-II', 'Fecha fin', '2026-11-01');
  assert.throws(() => s.publicarTarea(id, 'Ciclo 2026-II', actividad('operacion-prueba-4')), /VALIDACION: fecha/);
  assert.equal(s.publicarTarea(id, 'Ciclo 2026-II', actividad()).idTarea, uno.idTarea);
  assert.equal(s.publicarTarea(id, 'Ciclo 2026-II', { ...actividad('operacion-prueba-3'), fecha: '2020-01-01' }).estado, 'Cancelado');
});

test('CA10: contexto con ciclos (SYS - Ciclos), clases y tareas', () => {
  const { s, id } = servidorConInstancia();
  s.publicarTarea(id, 'Ciclo 2026-II', actividad());
  const c = JSON.parse(JSON.stringify(s.obtenerContextoTareas(id, 'Ciclo 2026-II')));
  assert.deepEqual(c.ciclos.map(x => [x.nombre, x.estado, x.fechaFin]), [['Ciclo 2026-II', 'ACTIVO', '2026-12-31'], ['Ciclo 2026-I', 'CERRADO', '2026-06-30'], ['Ciclo 2025-II', 'CERRADO', '2025-12-31']]);
  assert.deepEqual(c.clases.map(x => [x.id, x.nombre, x.seccion]), [['DEMO-CLS-2026-II', 'Investigadores 2026-II', 'Sección A']]);
  assert.deepEqual(c.tareas.map(t => [t.ciclo, t.titulo, t.estado, t.idPlantilla, t.idClase]), [['Ciclo 2026-I', 'Informe financiero', 'Completado', 'P2', ''], ['Ciclo 2026-II', 'Seguimiento de noviembre', 'Completado', 'P1', 'DEMO-CLS-2026-II']]);
  assert.throws(() => s.obtenerContextoTareas(), /INSTANCIA: /);
});

test('CA15: publicar exige una clase vinculada del ciclo y la guarda en ID clase Classroom', () => {
  const { s, id, drive } = servidorConInstancia();
  for (const idClase of [undefined, '', 'CLS-B']) assert.throws(() => s.publicarTarea(id, 'Ciclo 2026-II', { ...actividad(), idClase }), /VALIDACION: la clase elegida/);
  assert.equal(s.publicarTarea(id, 'Ciclo 2026-II', actividad()).estado, 'Completado');
  assert.equal(filasTareas(drive, id)[1][3], 'DEMO-CLS-2026-II');
});

test('CA14/CA16: los endpoints usan el ciclo recibido; un ciclo CERRADO se lee de su BD y no admite escrituras', () => {
  const { s, id, drive } = servidorConInstancia();
  assert.deepEqual(JSON.parse(JSON.stringify(s.obtenerDatosReportes(id, 'Ciclo 2026-I'))), { investigadores: [] });
  assert.equal(sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-I')).plantillas.length, 0);
  assert.equal(sinBase(s.obtenerPlantillasTarea(id, 'Ciclo 2026-II')).plantillas.length, 2);
  assert.throws(() => s.publicarTarea(id, 'Ciclo 2026-I', actividad()), /^Error: PERMISO: ciclo cerrado$/);
  assert.throws(() => s.crearPlantillaInstancia(id, 'Ciclo 2026-I', 'Otra', ''), /^Error: PERMISO: ciclo cerrado$/);
  assert.throws(() => s.cancelarTarea(id, 'Ciclo 2026-I', 'operacion-prueba-9'), /^Error: PERMISO: ciclo cerrado$/);
  assert.equal(filasTareas(drive, id).length, 1);
  assert.throws(() => s.obtenerContextoTareas(id, 'Ciclo 2030-I'), /^Error: INSTANCIA: ciclo desconocido$/);
});
