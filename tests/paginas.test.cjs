// Corte 3 de calidad: una página por vista (CA7, CA7b, CA12, CA13).
const test = require('node:test');
const assert = require('node:assert/strict');
const { servidorConInstancia, paginaCompuesta, datosPagina, ID_INSTANCIA_PRUEBA } = require('./soporte.cjs');

// doGet con el HtmlService doblado: registra la plantilla servida, sus datos y el título.
function conDoGet() {
  const servidas = [];
  const { s } = servidorConInstancia({ servicios: { HtmlService: {
    XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
    createTemplateFromFile: archivo => {
      const plantilla = { archivo };
      plantilla.evaluate = () => ({ setTitle(titulo) { servidas.push({ archivo, titulo, datos: plantilla.datos }); return this; }, setXFrameOptionsMode() { return this; } });
      return plantilla;
    }
  } } });
  return { s, servir: parametros => { s.doGet({ parameter: Object.assign({ instancia: ID_INSTANCIA_PRUEBA }, parametros) }); return servidas[servidas.length - 1]; } };
}

test('jsonParaHtml_ escapa <, >, &, U+2028 y U+2029 y conserva el valor', () => {
  const { s } = servidorConInstancia();
  const valor = { texto: '</script><b>&amp;</b>\u2028\u2029' };
  const json = s.jsonParaHtml_(valor);
  assert.doesNotMatch(json, /[<>&\u2028\u2029]/);
  assert.match(json, /\\u003c\/script\\u003e/);
  assert.match(json, /\\u0026/);
  assert.match(json, /\\u2028\\u2029/);
  assert.deepEqual(JSON.parse(json), valor);
});

test('CA7/CA13a: doGet sirve cada vista válida con su título; vacía o desconocida, inicio', () => {
  const { s, servir } = conDoGet();
  for (const [vista, { archivo, titulo }] of Object.entries(s.VISTAS_)) {
    const r = servir({ vista });
    assert.equal(r.archivo, 'vistas/' + archivo);
    assert.equal(r.titulo, titulo + ' · Empiria');
    assert.equal(JSON.parse(r.datos).vista, vista);
  }
  for (const vista of [undefined, '', 'desconocida', 'constructor', '__proto__']) {
    const r = servir({ vista });
    assert.equal(r.archivo, 'vistas/Inicio');
    assert.equal(r.titulo, 'Inicio · Empiria');
  }
  assert.equal(servir({ instancia: '' }).archivo, 'vistas/Config');
});

test('doGet reutiliza la validación en caché; Config y la caché vacía auditan la instancia', () => {
  const { s, servir } = conDoGet();
  const original = s.validarInstancia_;
  let auditorias = 0;
  s.validarInstancia_ = id => { auditorias++; return original(id); };
  s.olvidarInstancia_(ID_INSTANCIA_PRUEBA);
  const primera = JSON.parse(servir({ vista: 'tareas' }).datos);
  assert.equal(auditorias, 1);
  const segunda = JSON.parse(servir({ vista: 'tareas' }).datos);
  assert.equal(auditorias, 1);
  assert.deepEqual(segunda.instancia, primera.instancia);
  assert.deepEqual(segunda.ciclos, primera.ciclos);
  assert.equal(servir({ vista: 'config' }).archivo, 'vistas/Config');
  assert.equal(auditorias, 2);
});

test('CA7/CA7b: ciclo conocido se respeta; vacío, desconocido o inyectado usa el vigente', () => {
  const { servir } = conDoGet();
  const datos = r => JSON.parse(r.datos);
  assert.equal(datos(servir({ ciclo: 'Ciclo 2026-I' })).ciclo, 'Ciclo 2026-I');
  for (const ciclo of ['', 'Ciclo 1999-I', '2026-I']) assert.equal(datos(servir({ ciclo })).ciclo, 'Ciclo 2026-II');
  const hostil = servir({ ciclo: '</script><script>x()</script>', vista: '</script><script>x()</script>' });
  assert.doesNotMatch(hostil.datos, /<\/script>|<script>|x\(\)<\/script>/);
  assert.equal(datos(hostil).ciclo, 'Ciclo 2026-II');
  const d = datos(servir({}));
  assert.deepEqual(d.ciclos, { lista: [{ nombre: 'Ciclo 2026-II', estado: 'ACTIVO' }, { nombre: 'Ciclo 2026-I', estado: 'CERRADO' }, { nombre: 'Ciclo 2025-II', estado: 'CERRADO' }], vigente: 'Ciclo 2026-II' });
  assert.deepEqual(Object.keys(d).sort(), ['ciclo', 'ciclos', 'configuracionInicial', 'instancia', 'urlApp', 'usuario', 'vista']);
});

test('CA7b: sin SYS - Ciclos legible, la lista de ciclos contiene solo el vigente', () => {
  const { s } = servidorConInstancia();
  s.leerCiclosInstancia_ = () => { throw new Error('ESTRUCTURA: prueba'); };
  const d = datosPagina(s, { vista: 'tareas', ciclo: 'Ciclo 2026-I' });
  assert.deepEqual(d.ciclos, { lista: [{ nombre: 'Ciclo 2026-II', estado: 'ACTIVO' }], vigente: 'Ciclo 2026-II' });
  assert.equal(d.ciclo, 'Ciclo 2026-II');
});

test('CA12/CA13a: la página compuesta no contiene el ciclo hostil de la URL', () => {
  const { s } = servidorConInstancia();
  const html = paginaCompuesta({ servidor: s, vista: 'tareas', ciclo: '</script><script>x()</script>' });
  assert.ok(!html.includes('</script><script>x()'));
  assert.match(html, /<script type="application\/json" id="datos-servidor">\{"vista":"tareas"/);
});

test('CA8/CA13c: cada página tiene solo su marcado y sus stores', () => {
  const { s } = servidorConInstancia();
  const vistas = Object.keys(s.VISTAS_);
  // Marcado exclusivo de cada vista y stores que solo deben cargar ciertas páginas (CA10).
  const marcado = { tareas: ['form-asignar-tarea', 'modal-exito'], plantillas: ['modal-crear-plantilla', 'lista-plantillas'], reportes: ['reporte-carrera', 'reporte-investigador'], configuracion: ['titulo-parametros'] };
  const stores = { tareas: ['tareas'], plantillas: ['tareas'], reportes: ['reportes', 'sistema'], configuracion: ['sistema'] };
  for (const vista of vistas) {
    const html = paginaCompuesta({ servidor: s, vista });
    assert.ok(html.includes('id="view-' + vista + '"'), vista);
    for (const otra of vistas.filter(v => v !== vista)) {
      assert.ok(!html.includes('id="view-' + otra + '"'), vista + ' contiene view-' + otra);
      for (const id of (marcado[otra] || []).filter(i => !(marcado[vista] || []).includes(i))) assert.ok(!html.includes('id="' + id + '"'), vista + ' contiene ' + id);
    }
    for (const store of ['tareas', 'reportes', 'sistema']) assert.equal(html.includes("Alpine.store('" + store + "', {"), (stores[vista] || []).includes(store), vista + ' y store ' + store);
    assert.ok(html.includes("Alpine.store('ciclo', {"), vista);
    assert.ok(!html.includes("Alpine.store('navegacion'"), vista);
  }
});
