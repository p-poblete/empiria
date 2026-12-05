// Prueba el cliente real con Alpine y ejecuta los endpoints reales en un VM con
// dobles de CacheService/LockService. No accede a cuentas ni archivos de Google.
const { chromium } = require('playwright');
const { expect } = require('playwright/test');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { servidorConInstancia, instanciaInyectada, paginaCompuesta, AHORA, ID_INSTANCIA_PRUEBA } = require('./soporte.cjs');

(async function() {
  // Como doGet con ?instancia=: la instancia de prueba (ID fijo) y sus parámetros.
  const referencia = servidorConInstancia({ sembrar: true }).s;
  const html = paginaCompuesta({ instancia: instanciaInyectada(referencia), configuracionInicial: referencia.cargarConfiguracionInicial_(ID_INSTANCIA_PRUEBA) });
  const servidor = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
    res.end(html);
  });
  await new Promise(resolve => servidor.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true, ...(process.env.EMPIRIA_CHROMIUM_PATH ? { executablePath: process.env.EMPIRIA_CHROMIUM_PATH } : {}) });
  const origen = 'http://127.0.0.1:' + servidor.address().port;
  const capturas = process.env.EMPIRIA_CAPTURAS || path.join(os.tmpdir(), 'empiria-capturas');
  fs.mkdirSync(capturas, { recursive: true });
  let cuenta = 0;
  try {
    async function escenario(nombre, comprobar) {
      if (process.env.EMPIRIA_ESCENARIO && !nombre.includes(process.env.EMPIRIA_ESCENARIO)) return;
      const { s: backend, drive } = servidorConInstancia({ sembrar: true });
      const control = {};
      const llamadas = [];
      const errores = [];
      const page = await browser.newPage({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 1000 } });
      page.setDefaultTimeout(15000);
      page.on('pageerror', e => errores.push(e.message));
      page.on('console', m => { if (/Alpine Expression Error/.test(m.text())) errores.push(m.text()); });
      page.on('dialog', d => d.dismiss());
      await page.route('**/alpinejs@3.17.5/dist/cdn.min.js', route => route.fulfill({ path: require.resolve('alpinejs/dist/cdn.min.js'), contentType: 'application/javascript' }));
      await page.exposeFunction('__rpc', async (nombre, args) => {
        llamadas.push(nombre);
        const config = { ...control[nombre] };
        if (config.antes) await config.antes();
        if (config.error) throw new Error(config.error);
        const respuesta = config.respuesta || backend[nombre](...args);
        if (config.despues) await config.despues();
        return JSON.parse(JSON.stringify(respuesta));
      });
      await page.addInitScript(ahora => {
        const Fecha = Date;
        window.Date = class extends Fecha {
          constructor(...args) { super(...(args.length ? args : [ahora])); }
          static now() { return new Fecha(ahora).getTime(); }
        };
        function runner(exito, fallo) {
          return new Proxy({ withSuccessHandler: fn => runner(fn, fallo), withFailureHandler: fn => runner(exito, fn) }, {
            get: (obj, clave) => obj[clave] || ((...args) => window.__rpc(clave, args).then(exito).catch(fallo))
          });
        }
        window.google = { script: { run: runner() } };
      }, AHORA);
      try {
        await page.goto(origen, { waitUntil: 'load' });
        await page.waitForFunction(() => window.Alpine && Alpine.store('reportes') && Alpine.store('tareas'));
        await comprobar({ page, backend, drive, control, llamadas });
        assert.deepEqual(errores, [], 'Errores JS/Alpine');
        const duplicados = await page.locator('[id]').evaluateAll(els => { const ids = els.map(el => el.id); return ids.filter((id, i) => ids.indexOf(id) !== i); });
        assert.deepEqual(duplicados, [], 'IDs duplicados tras actualizar la vista');
        console.log('OK ' + (++cuenta) + ': ' + nombre);
      } finally { await page.close(); }
    }
    async function entrar(page, modulo) {
      await page.evaluate(() => iniciarSesion());
      await page.waitForFunction(() => !Alpine.store('tareas').cargandoPlantillas);
      await page.locator('#btn-' + modulo).click();
      await page.waitForFunction(modulo => Alpine.store('navegacion').vistaActual === modulo, modulo);
      await page.evaluate(() => Alpine.nextTick());
      await page.waitForFunction(() => !Alpine.store('tareas').cargandoPlantillas);
    }
    async function prepararTarea(page, titulo = 'Actividad de prueba') {
      await entrar(page, 'tareas');
      await page.locator('#btn-asignar-tarea').click();
      for (const [id, valor] of [['input-titulo', titulo], ['input-descripcion', 'Descripción de seguimiento'], ['input-fecha', '2026-12-15'], ['input-hoja-inicial', 'Hoja1'], ['input-hoja-final', 'Hoja3']]) await page.locator('#' + id).fill(valor);
      await page.locator('#input-plantilla').selectOption('P1');
    }
    async function cargarReportes(page) {
      await entrar(page, 'reportes');
      await page.waitForFunction(() => !Alpine.store('reportes').cargando);
      assert.equal(await page.evaluate(() => Alpine.store('reportes').error), '');
    }
    function pendiente() {
      let liberar;
      const promesa = new Promise(resolve => { liberar = resolve; });
      return { esperar: () => promesa, liberar: () => liberar() };
    }

    // Config servida por doGet (CA1, CA3): página real con Alpine y el backend en memoria.
    async function paginaConfig(motivo, backend, comprobar) {
      const servidorConfig = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' }); res.end(paginaCompuesta({ motivo })); });
      await new Promise(resolve => servidorConfig.listen(0, '127.0.0.1', resolve));
      const page = await browser.newPage({ ignoreHTTPSErrors: true });
      const errores = [];
      page.setDefaultTimeout(15000);
      page.on('pageerror', e => errores.push(e.message));
      page.on('console', m => { if (/Alpine Expression Error/.test(m.text())) errores.push(m.text()); });
      await page.route('**/alpinejs@3.17.5/dist/cdn.min.js', route => route.fulfill({ path: require.resolve('alpinejs/dist/cdn.min.js'), contentType: 'application/javascript' }));
      await page.exposeFunction('__rpc', async (nombre, args) => JSON.parse(JSON.stringify(backend[nombre](...args))));
      await page.addInitScript(() => {
        function runner(exito, fallo) {
          return new Proxy({ withSuccessHandler: fn => runner(fn, fallo), withFailureHandler: fn => runner(exito, fn) }, {
            get: (obj, clave) => obj[clave] || ((...args) => window.__rpc(clave, args).then(exito).catch(fallo))
          });
        }
        window.google = { script: { run: runner() } };
      });
      try {
        await page.goto('http://127.0.0.1:' + servidorConfig.address().port, { waitUntil: 'load' });
        await page.waitForFunction(() => window.Alpine && Alpine.store('config'));
        await comprobar(page);
        assert.deepEqual(errores, [], 'Errores JS/Alpine');
      } finally { await page.close(); servidorConfig.close(); }
    }
    {
      const { s: backend } = servidorConInstancia();
      await paginaConfig({ estado: 'sin_instancia', id: '', nombre: '', editable: false, faltantes: [], invalidos: [] }, backend, async page => {
        await expect(page.locator('h2')).toHaveText('Configuración de Empiria');
        await expect(page.locator('[role="alert"]')).toHaveText('Aún no hay una instancia seleccionada.');
        await expect(page.locator('#titulo-crear')).toBeVisible();
        await expect(page.locator('#nombre-instancia')).toHaveCount(0);
        await expect(page.locator('#btn-reportes')).toHaveCount(0);
      });
      console.log('OK ' + (++cuenta) + ': Config sin instancia (CA1)');
      const { s, drive, id } = servidorConInstancia();
      const libro = drive.libroPorNombre(id, 'Empiria_Base_de_Datos').api;
      libro.deleteSheet(libro.getSheetByName('SYS - Errores'));
      const v = s.validarInstancia_(id);
      await paginaConfig({ estado: v.estado, id, nombre: v.nombre, editable: v.editable, faltantes: v.faltantes, invalidos: v.invalidos }, s, async page => {
        await expect(page.locator('[role="alert"]')).toHaveText('La instancia está incompleta.');
        await expect(page.locator('li')).toHaveCount(1);
        await expect(page.getByRole('button', { name: 'Generar lo que falta' })).toBeVisible();
        await page.getByRole('button', { name: 'Generar lo que falta' }).click();
        await expect(page.getByText('Instancia válida')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Generar lo que falta' })).toBeHidden();
        await expect(page.getByRole('link', { name: 'Abrir Empiria con esta instancia' })).toHaveAttribute('target', '_top');
      });
      console.log('OK ' + (++cuenta) + ': Config con instancia incompleta y reparación (CA3)');
    }
    await escenario('Tareas: catálogo del servidor, carga, doble envío y éxito', async ({ page, control, llamadas }) => {
      await prepararTarea(page);
      await expect(page.locator('#input-plantilla option')).toHaveCount(2);
      await expect(page.locator('#ayuda-rango-hojas')).toHaveText(/Hoja5/);
      const pausa = pendiente();
      control.publicarActividadDemo = { despues: pausa.esperar };
      await page.locator('#btn-crear-tarea').click();
      await page.waitForFunction(() => Alpine.store('tareas').publicando);
      await expect(page.locator('#texto-crear-tarea')).toHaveText('Creando tarea…');
      for (const width of [1440, 768, 390]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.screenshot({ path: path.join(capturas, 'tareas-carga-' + width + '.png') });
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
      await expect(page.locator('#btn-crear-tarea')).toBeDisabled();
      await page.evaluate(() => crearTarea({ preventDefault() {} }));
      assert.equal(llamadas.filter(n => n === 'publicarActividadDemo').length, 1);
      pausa.liberar();
      await page.locator('#modal-exito').waitFor({ state: 'visible' });
      await expect(page.locator('#mensaje-exito-detalle')).toHaveText(/DEMO-/);
      assert.equal(await page.evaluate(() => Alpine.store('tareas').publicando), false);
      await page.locator('#modal-exito button').click();
      assert.equal(await page.locator('#input-titulo').inputValue(), '');
      await expect(page.locator('#form-asignar-tarea')).toBeHidden();
    });
    await escenario('Tareas: fallo y reintento del catálogo; respuesta vacía', async ({ page, control }) => {
      control.obtenerPlantillasTarea = { error: 'Sin conexión de prueba' };
      await entrar(page, 'tareas');
      assert.match(await page.evaluate(() => Alpine.store('tareas').errorPlantillas), /Sin conexión/);
      control.obtenerPlantillasTarea = {};
      await page.getByRole('button', { name: 'Reintentar plantillas' }).click();
      await page.waitForFunction(() => !Alpine.store('tareas').cargandoPlantillas && !Alpine.store('tareas').errorPlantillas);
      assert.equal(await page.evaluate(() => Alpine.store('tareas').disponibles.length), 1);
      control.obtenerPlantillasTarea = { respuesta: { plantillas: [], omitidas: 0 } };
      // No hay datos locales nuevos en esta sesión: el vacío del servidor debe verse.
      await page.evaluate(() => { return Alpine.store('tareas').cargarPlantillas(true); });
      assert.equal(await page.evaluate(() => Alpine.store('tareas').disponibles.length), 0);
    });
    await escenario('Plantillas: crear escribe en Plantillas/, abre la hoja real y recarga', async ({ page, drive, llamadas }) => {
      await entrar(page, 'plantillas');
      await expect(page.locator('#lista-plantillas .plantilla-card')).toHaveCount(2);
      await page.evaluate(() => { window.__abiertas = []; window.open = () => { const v = { opener: 1, close() { v.cerrada = true; }, location: {} }; window.__ventanas = (window.__ventanas || []).concat(v); return v; }; });
      await page.evaluate(() => abrirModalCrearPlantilla());
      await page.locator('#input-nombre-plantilla').fill('<b>Nueva</b> & co');
      await page.locator('#input-descripcion-plantilla').fill('Una descripción');
      await page.evaluate(() => crearPlantilla({ preventDefault() {} }));
      await expect(page.locator('#lista-plantillas .plantilla-card')).toHaveCount(3);
      assert.equal(await page.locator('#lista-plantillas b').count(), 0);
      await expect(page.locator('#lista-plantillas')).toContainText('<b>Nueva</b> & co.gsheet');
      const abiertas = await page.evaluate(() => window.__ventanas.filter(v => !v.cerrada && v.opener === null).map(v => v.location.href));
      assert.equal(abiertas.length, 1);
      assert.match(abiertas[0], /^https:\/\/docs\.google\.com\/spreadsheets\/d\/S\d+\/edit$/);
      assert.equal(llamadas.filter(n => n === 'crearPlantillaInstancia').length, 1);
    });
    await escenario('Tareas: publicar, recargar y ver la plantilla en uso', async ({ page, llamadas }) => {
      await prepararTarea(page);
      await page.locator('#btn-crear-tarea').click();
      await page.locator('#modal-exito').waitFor({ state: 'visible' });
      await page.locator('#modal-exito button').click();
      await page.waitForFunction(() => !Alpine.store('tareas').cargandoPlantillas && Alpine.store('tareas').plantillas.some(p => p.id === 'P1' && p.estado === 'en_uso'));
      assert.ok(llamadas.filter(n => n === 'obtenerPlantillasTarea').length >= 2);
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.Alpine && Alpine.store('tareas'));
      await entrar(page, 'plantillas');
      const estados = await page.evaluate(() => Alpine.store('tareas').plantillas.map(p => p.id + ':' + p.estado + ':' + p.cicloAsociado).join());
      assert.equal(estados, 'P1:en_uso:Ciclo 2026-II,P2:en_uso:Ciclo 2026-I');
      await expect(page.locator('#lista-plantillas')).toContainText('Ciclo 2026-II');
    });
    await escenario('Plantillas: aviso de archivos omitidos', async ({ page, control }) => {
      control.obtenerPlantillasTarea = { respuesta: { plantillas: [], omitidas: 2 } };
      await entrar(page, 'plantillas');
      await expect(page.locator('#plantillas-omitidas')).toContainText('2 archivo(s)');
      await expect(page.locator('#plantillas-vacio')).toBeVisible();
    });
    await escenario('Tareas: cuota con tres reintentos, restauración y recuperación', async ({ page, llamadas }) => {
      await prepararTarea(page);
      await page.evaluate(() => { CONDICIONES_PRUEBA.comportamiento = 'cuota'; ESPERAS_REINTENTO_CLASSROOM = [10, 10, 10]; });
      await page.locator('#btn-crear-tarea').click();
      await page.waitForFunction(() => !Alpine.store('tareas').publicando);
      assert.equal(llamadas.filter(n => n === 'publicarActividadDemo').length, 4);
      assert.match(await page.evaluate(() => Alpine.store('tareas').errorPublicacion), /no está disponible/);
      await expect(page.locator('#btn-crear-tarea')).toBeEnabled();
      await page.evaluate(() => { CONDICIONES_PRUEBA.comportamiento = 'correcto'; });
      await page.locator('#btn-crear-tarea').click();
      await page.locator('#modal-exito').waitFor({ state: 'visible' });
    });
    for (const comportamiento of ['sinPermisos', 'adjunto', 'sinConexion']) {
      await escenario('Tareas: error ' + comportamiento + ' conserva formulario y permite recuperar', async ({ page }) => {
        await prepararTarea(page);
        await page.evaluate(c => { CONDICIONES_PRUEBA.comportamiento = c; }, comportamiento);
        await page.locator('#btn-crear-tarea').click();
        await page.waitForFunction(() => !Alpine.store('tareas').publicando);
        await expect(page.locator('#form-asignar-tarea')).toBeVisible();
        assert.equal(await page.locator('#input-titulo').inputValue(), 'Actividad de prueba');
        await page.evaluate(() => { CONDICIONES_PRUEBA.comportamiento = 'correcto'; });
        if (comportamiento === 'sinConexion') await page.locator('#aviso-sistema-continuar').click();
        else await page.locator('#btn-crear-tarea').click();
        await page.locator('#modal-exito').waitFor({ state: 'visible' });
      });
    }
    for (const antes of [true, false]) {
      await escenario('Tareas: cancelación ' + (antes ? 'antes de ejecutar' : 'tras ejecutar, antes de responder'), async ({ page, control }) => {
        await prepararTarea(page);
        const pausa = pendiente();
        control.publicarActividadDemo = { [antes ? 'antes' : 'despues']: pausa.esperar };
        await page.locator('#btn-crear-tarea').click();
        await page.waitForFunction(() => Alpine.store('tareas').publicando);
        await page.locator('#btn-cancelar-publicacion').click();
        await page.waitForFunction(() => !Alpine.store('tareas').publicando && !Alpine.store('tareas').cancelando);
        pausa.liberar();
        await page.waitForFunction(() => transaccionesEmpiria[0].enVuelo === false);
        await expect(page.locator('#modal-exito')).toBeHidden();
        assert.equal(await page.evaluate(() => transaccionesEmpiria[0].estado), 'Cancelado');
      });
    }
    await escenario('Tareas: fallo de cancelación no oculta un éxito pendiente', async ({ page, control }) => {
      await prepararTarea(page);
      const pausa = pendiente();
      control.publicarActividadDemo = { despues: pausa.esperar };
      control.cancelarActividadDemo = { error: 'Fallo al cancelar' };
      await page.locator('#btn-crear-tarea').click();
      await page.waitForFunction(() => Alpine.store('tareas').publicando);
      await page.locator('#btn-cancelar-publicacion').click();
      await page.waitForFunction(() => !Alpine.store('tareas').cancelando);
      pausa.liberar();
      await page.locator('#modal-exito').waitFor({ state: 'visible' });
      assert.equal(await page.evaluate(() => transaccionesEmpiria[0].estado), 'Completado');
    });
    await escenario('Tareas: fallo de cancelación durante espera por cuota no duplica reintentos', async ({ page, control, llamadas }) => {
      await prepararTarea(page);
      control.cancelarActividadDemo = { error: 'Cancelación no disponible' };
      await page.evaluate(() => { CONDICIONES_PRUEBA.comportamiento = 'cuota'; ESPERAS_REINTENTO_CLASSROOM = [60000, 60000, 60000]; });
      await page.locator('#btn-crear-tarea').click();
      await page.waitForFunction(() => transaccionesEmpiria[0].esperandoReintento);
      await page.evaluate(() => { CONDICIONES_PRUEBA.comportamiento = 'correcto'; });
      await page.locator('#btn-cancelar-publicacion').click();
      await page.locator('#modal-exito').waitFor({ state: 'visible' });
      assert.equal(llamadas.filter(n => n === 'publicarActividadDemo').length, 2);
    });
    await escenario('Reportes: carga, x-for, búsqueda, filtros, orden, detalle y exportación', async ({ page, control }) => {
      const pausa = pendiente();
      control.obtenerDatosReportes = { antes: pausa.esperar };
      await entrar(page, 'reportes');
      await page.waitForFunction(() => Alpine.store('reportes').cargando);
      await expect(page.locator('#estado-reportes')).toHaveText(/Cargando/);
      await expect(page.locator('.reporte-tabs')).toBeHidden();
      pausa.liberar();
      await page.locator('#reporte-investigador').waitFor({ state: 'visible' });
      await expect(page.locator('#select-investigador option')).toHaveCount(11);
      assert(await page.locator('#tabla-publicaciones-body tr:visible').count() > 0);
      await page.locator('#inv-buscar-publicaciones').fill('sin coincidencias 123');
      await page.waitForFunction(() => Alpine.store('reportes').tablas.publicaciones.total === 0);
      await page.locator('#tabla-publicaciones-body .reporte-vacio').waitFor({ state: 'visible' });
      await expect(page.locator('#tabla-publicaciones-body')).toHaveText(/No hay publicaciones/);
      await page.locator('#inv-buscar-publicaciones').fill('');
      await page.locator('#tab-reporte-carrera').click();
      await page.locator('#reporte-carrera').waitFor({ state: 'visible' });
      await expect(page.locator('#carrera-publicaciones tbody tr:visible')).toHaveCount(10);
      await page.locator('#carrera-pie-publicaciones button').last().click();
      await page.waitForFunction(() => Alpine.store('reportes').tablas['carrera-publicaciones'].pagina === 2);
      await page.evaluate(() => Alpine.nextTick());
      await expect(page.locator('#carrera-publicaciones tbody tr:visible')).toHaveCount(2);
      await page.locator('#carrera-publicaciones [data-columna="titulo"]').click();
      await expect(page.locator('#carrera-publicaciones th[aria-sort="ascending"]')).toHaveCount(1);
      await page.locator('#carrera-publicaciones [data-columna="tipo"]').click();
      const opcionTipo = page.locator('#inv-columna-opciones input').first();
      const tipoElegido = await opcionTipo.getAttribute('value');
      await opcionTipo.check();
      await page.waitForFunction(tipo => Alpine.store('reportes').tablas['carrera-publicaciones'].filas.every(f => f.item.tipo === tipo), tipoElegido);
      await page.evaluate(() => { limpiarFiltroCabeceraInv(); document.getElementById('inv-dialogo-columna').close(); });
      const descarga = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Exportar publicaciones filtrados a CSV' }).last().click();
      assert.match((await descarga).suggestedFilename(), /publicaciones.*csv/);
      await page.evaluate(() => abrirFiltrosCarrera('generales'));
      await page.locator('#carrera-select').selectOption('Ingeniería de Sistemas');
      await page.waitForFunction(() => valorReporte('carrera-select') === 'Ingeniería de Sistemas');
      assert.equal(await page.evaluate(() => investigadoresCarreraReporte(true).length), 2);
      await page.evaluate(() => document.getElementById('carrera-dialogo-generales').close());
      await page.evaluate(() => abrirColeccionInv('carrera-publicaciones'));
      await expect(page.locator('#reporte-dialogo-detalle')).toBeVisible();
      await page.evaluate(() => document.getElementById('reporte-dialogo-detalle').close());
      await page.locator('#tab-reporte-carrera').focus();
      await page.keyboard.press('Home');
      await expect(page.locator('#tab-reporte-investigador')).toHaveAttribute('aria-selected', 'true');
      // Los cuatro formatos se generan a partir de los mismos datos filtrados.
      const formatos = await page.evaluate(() => {
        const reporte = datosDescargaCarrera(['estadisticas', 'comparativas', 'graficos', 'publicaciones', 'proyectos', 'eventos', 'investigadores']);
        return { json: JSON.stringify(reporte), csv: csvDescargaInvestigador(reporte), html: htmlDescargaInvestigador(reporte, 'carrera') };
      });
      assert(formatoValido(formatos));
      const impresion = await browser.newPage();
      await impresion.setContent(formatos.html);
      const pdf = await impresion.pdf({ format: 'A4' });
      assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
      fs.writeFileSync(path.join(capturas, 'reporte-carrera.pdf'), pdf);
      await impresion.close();
      for (const width of [1440, 768, 390]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.screenshot({ path: path.join(capturas, 'reportes-' + width + '.png') });
      }
    });
    function formatoValido(formatos) {
      return formatos.json.includes('secciones') && formatos.csv.length > 10 && formatos.html.includes('<html');
    }
    await escenario('Index: la instancia inyectada se muestra en la cabecera (CA4)', async ({ page }) => {
      await entrar(page, 'reportes');
      assert.equal(await page.evaluate(() => window.EMPIRIA_INSTANCIA.id), ID_INSTANCIA_PRUEBA);
      await expect(page.locator('#nombre-instancia')).toHaveText('Instancia: Empiria · Prueba');
    });
    await escenario('Reportes: errores reales del endpoint, reintento y respuesta vacía', async ({ page, control }) => {
      await cargarReportes(page);
      for (const condicion of ['estructura', 'repositorio']) {
        await page.waitForFunction(() => !Alpine.store('reportes').cargando);
        await page.evaluate(c => { CONDICIONES_PRUEBA.repositorioReportes = c; return Alpine.store('reportes').cargar(true); }, condicion);
        await page.locator('.reporte-tabs').waitFor({ state: 'hidden' });
        await expect(page.locator('#reintentar-reportes')).toBeVisible();
        await page.evaluate(() => { CONDICIONES_PRUEBA.repositorioReportes = 'disponible'; });
        await page.locator('#reintentar-reportes').click();
        await page.locator('.reporte-tabs').waitFor({ state: 'visible' });
      }
      await page.waitForFunction(() => !Alpine.store('reportes').cargando);
      control.obtenerDatosReportes = { respuesta: { investigadores: [] } };
      await page.evaluate(() => Alpine.store('reportes').cargar(true));
      await expect(page.locator('#estado-reportes')).toHaveText(/No hay investigadores/);
      await expect(page.locator('#select-investigador')).toBeDisabled();
      assert.equal(await page.evaluate(() => Alpine.store('reportes').tablas.publicaciones.total), 0);
    });
    await escenario('Tareas: precondiciones bloquean el envío y conservan el acceso al formulario', async ({ page, llamadas }) => {
      await entrar(page, 'tareas');
      for (const condicion of ['sinCicloActivo', 'sinClase', 'sinPlantilla', 'archivoDrive', 'restringida', 'sinEstudiantes']) {
        await page.evaluate(async c => {
          CONDICIONES_PRUEBA[c] = true;
          await toggleFormTarea(true);
          CONDICIONES_PRUEBA[c] = false;
          document.getElementById('aviso-sistema').close();
        }, condicion);
        await expect(page.locator('#form-asignar-tarea')).toBeHidden();
      }
      assert.equal(llamadas.filter(n => n === 'publicarActividadDemo').length, 0);
      await page.locator('#btn-asignar-tarea').click();
      await expect(page.locator('#form-asignar-tarea')).toBeVisible();
    });
    await escenario('Tareas: ciclos, clases y duplicados salen del contexto de la instancia (CA10-CA12)', async ({ page, control, llamadas }) => {
      await entrar(page, 'tareas');
      assert.deepEqual(await page.locator('#ciclo-dropdown [data-ciclo]').evaluateAll(b => b.map(x => x.dataset.ciclo)), ['Ciclo 2026-II', 'Ciclo 2026-I', 'Ciclo 2025-II']);
      assert.equal(await page.inputValue('#input-clase-context'), 'Investigadores 2026-II');
      await page.evaluate(() => selectCiclo('Ciclo 2026-I'));
      assert.equal(await page.inputValue('#input-clase-context'), 'Investigadores 2026-I');
      await expect(page.locator('#ciclo-dropdown [data-ciclo="Ciclo 2026-I"]')).toHaveAttribute('aria-pressed', 'true');
      await page.evaluate(() => selectCiclo('Ciclo 2026-II'));
      // FA-011 con la tarea de la BD; FA-005 y FA-009 con datos de la instancia.
      assert.equal(await page.evaluate(() => existeTareaMismoNombre('Ciclo 2026-I', 'Informe financiero')), true);
      assert.equal(await page.evaluate(() => existeTareaMismoNombre('Ciclo 2026-II', 'Informe financiero')), false);
      assert.equal(await page.evaluate(() => fechaFinCicloSimulada('Ciclo 2026-I')), '2026-06-30');
      await page.evaluate(() => { var c = Alpine.store('tareas').contexto; delete c.clases['Ciclo 2026-II']; });
      assert.equal(await page.evaluate(() => validarPrecondicionesTarea()), false);
      await page.evaluate(() => { var c = Alpine.store('tareas').contexto; c.clases['Ciclo 2026-II'] = { id: 'X', nombre: 'X', estudiantes: [] }; });
      assert.equal(await page.evaluate(() => validarPrecondicionesTarea()), false);
      // CA12: publicar vuelve a pedir contexto y plantillas.
      await page.evaluate(() => Alpine.store('tareas').cargarContexto());
      const antes = llamadas.filter(n => n === 'obtenerContextoTareas').length;
      await prepararTarea(page, 'Actividad CA12');
      await page.locator('#btn-crear-tarea').click();
      await expect(page.locator('#modal-exito')).toBeVisible();
      await page.waitForFunction(() => Alpine.store('tareas').contexto.tareas.some(t => t.titulo === 'Actividad CA12'));
      assert.ok(llamadas.filter(n => n === 'obtenerContextoTareas').length > antes);
      // Sin catálogo legible, el selector ofrece solo el ciclo vigente.
      control.obtenerContextoTareas = { error: 'ESTRUCTURA: prueba' };
      await page.evaluate(() => Alpine.store('tareas').cargarContexto());
      await page.waitForFunction(() => Alpine.store('tareas').errorContexto);
      assert.deepEqual(await page.locator('#ciclo-dropdown [data-ciclo]').evaluateAll(b => b.map(x => x.dataset.ciclo)), ['Ciclo 2026-II']);
    });

    await escenario('Reportes: títulos del servidor se presentan como texto y enlaces inseguros se omiten', async ({ page, drive }) => {
      // La primera publicación sembrada (DEMO-PUB-1, conferencia) pasa a ser hostil.
      const hoja = drive.libroPorNombre(ID_INSTANCIA_PRUEBA, 'Empiria_Base_de_Datos').api.getSheetByName('DB - Conferencia');
      const cabecera = hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0];
      const fila = hoja.getRange(2, 1, hoja.getLastRow() - 1, cabecera.length).getValues().findIndex(f => f[0] === 'DEMO-PUB-1') + 2;
      hoja.getRange(fila, cabecera.indexOf('TÍTULO DEL ARTÍCULO') + 1).setValue('<img src=x onerror="window.inyectado=true">');
      hoja.getRange(fila, cabecera.indexOf('LINK EVIDENCIA DOCUMENTO') + 1).setValue('javascript:alert(1)');
      await cargarReportes(page);
      await expect(page.locator('#tabla-publicaciones-body')).toHaveText(/<img/);
      await expect(page.locator('#tabla-publicaciones-body img')).toHaveCount(0);
      await expect(page.locator('#tabla-publicaciones-body a[href^="javascript:"]')).toHaveCount(0);
      assert.equal(await page.evaluate(() => window.inyectado), undefined);
    });
    await escenario('Reportes: abrir consolidado indica carga y restaura el botón ante error', async ({ page, control }) => {
      await cargarReportes(page);
      const pausa = pendiente();
      control.obtenerConsolidadoCiclo = { antes: pausa.esperar, error: 'Sin permisos de prueba' };
      const boton = page.locator('#btn-abrir-consolidado');
      await boton.click();
      await page.waitForFunction(() => Alpine.store('reportes').abriendoConsolidado);
      await expect(boton).toBeDisabled();
      await expect(boton).toHaveText(/Abriendo/);
      pausa.liberar();
      await page.waitForFunction(() => !Alpine.store('reportes').abriendoConsolidado);
      await expect(page.locator('#aviso-sistema')).toBeVisible();
      await expect(boton).toBeEnabled();
    });
    await escenario('Instancia: los endpoints reciben su ID; INSTANCIA: y PERMISO: avisan desde un único lugar', async ({ page, control }) => {
      await entrar(page, 'configuracion');
      await page.waitForFunction(() => !Alpine.store('sistema').cargandoCatalogos);
      assert.equal(await page.evaluate(() => Alpine.store('sistema').errorCatalogos), '');
      assert.equal(await page.evaluate(() => Alpine.store('sistema').valor('CICLO_VIGENTE')), '2026-II');
      await expect(page.locator('#parametros-origen')).toHaveText(/Leídos de la instancia/);
      control.obtenerParametrosSistema = { error: 'INSTANCIA: no encontrada o sin acceso' };
      await page.locator('#btn-recargar-parametros').click();
      await page.locator('#aviso-instancia').waitFor({ state: 'visible' });
      await expect(page.locator('#aviso-instancia-mensaje')).toHaveText(/no encontrada o sin acceso/);
      await expect(page.locator('#aviso-instancia-enlace')).toBeVisible();
      await expect(page.locator('#aviso-instancia-enlace')).toHaveAttribute('href', 'https://script.google.com/macros/s/PRUEBA/exec');
      await expect(page.locator('#aviso-instancia-enlace')).toHaveAttribute('target', '_top');
      await page.locator('#aviso-instancia button').click();
      control.actualizarParametroSistema = { error: 'PERMISO: solo lectura' };
      await page.locator('[data-parametro="CICLO_VIGENTE"] input').fill('2026-I');
      await page.getByRole('button', { name: 'Guardar CICLO_VIGENTE' }).click();
      await page.locator('#aviso-instancia').waitFor({ state: 'visible' });
      await expect(page.locator('#aviso-instancia-mensaje')).toHaveText('Tu acceso a esta instancia es de solo lectura.');
      await expect(page.locator('#aviso-instancia-enlace')).toBeHidden();
      await page.locator('#aviso-instancia button').click();
      delete control.actualizarParametroSistema;
      await page.getByRole('button', { name: 'Guardar CICLO_VIGENTE' }).click();
      await expect(page.locator('[data-parametro="CICLO_VIGENTE"] [role="status"]')).toHaveText('Guardado en la instancia.');
      await expect(page.locator('#enlace-carpeta-plantillas')).toHaveAttribute('href', /^https:\/\/drive\.google\.com\/drive\/folders\//);
    });
    await escenario('Navegación, ciclo cerrado, sesión expirada y recuperación de colgadas', async ({ page }) => {
      await entrar(page, 'tareas');
      for (const nombre of ['inicio', 'ciclo', 'clases', 'plantillas', 'tareas', 'reportes']) {
        await page.locator('#btn-' + nombre).click();
        await page.waitForFunction(n => document.getElementById('btn-' + n).getAttribute('aria-current') === 'page', nombre);
        await expect(page.locator('.view-panel:visible')).toHaveCount(1);
      }
      await page.evaluate(() => selectCiclo('Ciclo 2026-I', 'CERRADO'));
      await page.locator('#btn-tareas').click();
      await expect(page.locator('#btn-asignar-tarea')).toBeDisabled();
      await page.evaluate(() => { selectCiclo('Ciclo 2026-II', 'ACTIVO'); CONDICIONES_PRUEBA.sesionProceso = true; });
      await prepararTarea(page);
      await page.locator('#btn-crear-tarea').click();
      await page.locator('#view-login').waitFor({ state: 'visible' });
      assert.equal(await page.evaluate(() => transaccionesEmpiria[0].estado), 'Fallido');
      await page.locator('#aviso-sistema-continuar').click();
      await page.locator('#view-tareas').waitFor({ state: 'visible' });
      await page.evaluate(() => { const tx = iniciarTransaccion('Ciclo 2026-II', 'Colgada', 'P1'); tx.fechaInicio = new Date(Date.now() - 35 * 60 * 1000).toISOString(); rescatarTransaccionesColgadas(); });
      assert.equal(await page.evaluate(() => transaccionesEmpiria.at(-1).estado), 'Fallido');
      await page.screenshot({ path: path.join(capturas, 'tareas-1440.png') });
    });
    console.log(cuenta + ' escenarios completados. Capturas: ' + capturas);
  } finally {
    await browser.close();
    await new Promise(resolve => servidor.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
