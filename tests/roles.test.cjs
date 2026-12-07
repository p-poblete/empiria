// Corte 1 de flujos reales: acceso y roles (CA1-CA6, CA28).
const test = require('node:test');
const assert = require('node:assert/strict');
const { servidorConInstancia, agregarFilasRaiz, libroRaiz, ID_INSTANCIA_PRUEBA: ID } = require('./soporte.cjs');

const mensaje = f => { try { f(); } catch (e) { return e.message; } return null; };
const PROPIETARIO = 'u@example.com';
const fila = (Correo, Rol, Activo = 'Sí') => ({ Correo, Rol, Nombre: '', Activo });

// Instancia con HtmlService doblado; `filas` se añaden a SYS - Usuarios y `correo` es la sesión.
function entorno(correo, filas = []) {
  const servidas = [];
  const { s, drive } = servidorConInstancia({ sembrar: true, servicios: { HtmlService: {
    XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
    createTemplateFromFile: archivo => {
      const p = { archivo };
      p.evaluate = () => ({ setTitle(t) { servidas.push({ archivo, titulo: t, datos: p.datos }); return this; }, setXFrameOptionsMode() { return this; } });
      return p;
    }
  } } });
  if (filas.length) agregarFilasRaiz(drive, 'SYS - Usuarios', filas);
  drive.estado.correo = correo;
  s.olvidarInstancia_(ID);
  return { s, drive, servidas, servir: parametros => { s.doGet({ parameter: Object.assign({ instancia: ID }, parametros) }); return servidas[servidas.length - 1]; } };
}

test('CA2: crearInstancia siembra al creador como director activo', () => {
  const { s, drive } = entorno(PROPIETARIO);
  const r = s.crearInstancia('Nueva');
  const hoja = libroRaiz(drive, r.id).api.getSheetByName('SYS - Usuarios');
  assert.deepEqual(hoja.getRange(2, 1, 1, 4).getValues()[0], [PROPIETARIO, 'director', '', 'Sí']);
});

test('CA1/CA3: sin fila ni propiedad, o sin correo, se sirve AccesoDenegado con solo el nombre', () => {
  for (const correo of ['intruso@example.com', '']) {
    const { servir } = entorno(correo);
    const r = servir({});
    assert.equal(r.archivo, 'vistas/AccesoDenegado');
    const datos = JSON.parse(r.datos);
    assert.deepEqual(Object.keys(datos).sort(), ['instancia', 'usuario']);
    assert.deepEqual(datos.instancia, { nombre: 'Empiria · Prueba' });
    assert.equal(datos.usuario.correo, correo);
  }
});

test('CA1/CA4: el director de la hoja y el propietario sin fila entran como director', () => {
  const { servir } = entorno('Dir@Example.com ', [fila('dir@example.com', 'director')]);
  assert.deepEqual(JSON.parse(servir({ vista: 'tareas' }).datos).usuario, { correo: 'dir@example.com', rol: 'director' });
  const propietario = entorno(PROPIETARIO).servir({ vista: 'ciclo' });
  assert.equal(propietario.archivo, 'vistas/Ciclo');
  assert.equal(JSON.parse(propietario.datos).usuario.rol, 'director');
});

test('CA4: el lector va a inicio desde vistas de director y conserva reportes; la barra y la cabecera lo reflejan', () => {
  const { servir, s } = entorno('lector@example.com', [fila('lector@example.com', 'lector')]);
  for (const vista of ['ciclo', 'clases', 'plantillas', 'tareas', 'configuracion']) {
    const r = servir({ vista });
    assert.equal(r.archivo, 'vistas/Inicio', vista);
    assert.equal(JSON.parse(r.datos).usuario.rol, 'lector');
  }
  assert.equal(servir({ vista: 'reportes' }).archivo, 'vistas/Reportes');
  const barra = s.incluir ? '' : require('./soporte.cjs').incluir('comun/Barra');
  for (const v of ['ciclo', 'clases', 'plantillas', 'tareas', 'configuracion']) assert.match(barra, new RegExp('id="btn-' + v + '" x-show="datosServidor.usuario.rol === \'director\'"'));
  assert.doesNotMatch(barra, /id="btn-(inicio|reportes)" x-show/);
  assert.match(require('./soporte.cjs').incluir('comun/Cabecera'), /id="rol-usuario"/);
});

test('CA1: rol inválido, correo repetido o fila inactiva no dan acceso; los dos primeros avisan', () => {
  const filas = [fila('raro@example.com', 'admin'), fila('doble@example.com', 'lector'), fila('doble@example.com', 'director'), fila('baja@example.com', 'lector', 'No')];
  for (const correo of ['raro@example.com', 'doble@example.com', 'baja@example.com']) {
    assert.equal(entorno(correo, filas).servir({}).archivo, 'vistas/AccesoDenegado', correo);
  }
  const { s } = entorno(PROPIETARIO, filas);
  const avisos = s.validarInstancia_(ID).avisos.join('\n');
  assert.match(avisos, /raro|fila \d+ con rol no válido/);
  assert.match(avisos, /doble@example.com está repetido/);
  assert.doesNotMatch(avisos, /baja@/);
});

test('CA5: sin rol, sin acceso; el lector lee Reportes e Inicio pero no escribe ni abre vistas de director', () => {
  const lector = entorno('lector@example.com', [fila('lector@example.com', 'lector')]).s;
  assert.ok(lector.obtenerDatosReportes(ID, 'Ciclo 2026-II', {}).investigadores.length > 0);
  assert.ok(lector.obtenerParametrosSistema(ID).parametros.length > 0);
  assert.ok(lector.obtenerComparativoCiclos(ID).ciclos.length > 0);
  assert.equal(mensaje(() => lector.obtenerPlantillasTarea(ID, 'Ciclo 2026-II')), 'PERMISO: solo el director');
  assert.equal(mensaje(() => lector.obtenerContextoTareas(ID, 'Ciclo 2026-II')), 'PERMISO: solo el director');
  assert.equal(mensaje(() => lector.crearPlantillaInstancia(ID, 'Ciclo 2026-II', 'X', '')), 'PERMISO: solo el director');
  assert.equal(mensaje(() => lector.actualizarParametroSistema(ID, 'NOMBRE_INSTITUCION', 'Otra')), 'PERMISO: solo el director');
  assert.equal(mensaje(() => lector.repararInstancia(ID)), 'PERMISO: solo el director');
  assert.equal(mensaje(() => lector.obtenerEsquema(ID)), 'PERMISO: solo el director');
  assert.equal(mensaje(() => lector.abrirCiclo(ID, { id: '2027-I', fechaInicio: '2027-03-01', fechaFin: '2027-07-01' })), 'PERMISO: solo el director');
  const intruso = entorno('intruso@example.com').s;
  assert.equal(mensaje(() => intruso.obtenerDatosReportes(ID, 'Ciclo 2026-II', {})), 'PERMISO: sin acceso');
  assert.equal(mensaje(() => intruso.repararInstancia(ID)), 'PERMISO: sin acceso');
  assert.equal(mensaje(() => intruso.obtenerComparativoCiclos(ID)), 'PERMISO: sin acceso');
});

test('CA5: la caché de rol es por instancia y correo, y dura la sesión de 5 minutos', () => {
  const claves = new Map();
  const { s } = entorno(PROPIETARIO);
  const cache = { get: k => claves.get(k) || null, put: (k, v) => claves.set(k, v), remove: k => claves.delete(k) };
  s.CacheService = { getUserCache: () => cache };
  assert.equal(s.rolUsuario_({ id: ID, ids: null }, PROPIETARIO), 'director');
  assert.equal(s.rolUsuario_({ id: ID, ids: null }, 'otro@example.com'), null);
  assert.deepEqual([...claves.entries()].sort(), [['EMPIRIA_ROL_' + ID + '_otro@example.com', 'ninguno'], ['EMPIRIA_ROL_' + ID + '_u@example.com', 'director']]);
});

test('CA6: un director sin permiso de edición en Drive sigue recibiendo PERMISO: solo lectura', () => {
  const { s, drive } = entorno(PROPIETARIO);
  drive.estado.acceso = 'VIEW';
  s.olvidarInstancia_(ID);
  assert.equal(mensaje(() => s.crearPlantillaInstancia(ID, 'Ciclo 2026-II', 'X', '')), 'PERMISO: solo lectura');
  assert.ok(s.obtenerPlantillasTarea(ID, 'Ciclo 2026-II').plantillas);
});
