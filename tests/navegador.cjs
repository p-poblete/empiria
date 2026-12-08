// Prueba el cliente real con Alpine y ejecuta los endpoints reales en un VM con
// dobles de CacheService/LockService. No accede a cuentas ni archivos de Google.
const { chromium } = require('playwright');
const { expect } = require('playwright/test');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { servidorConInstancia, servidorDemo, paginaCompuesta, agregarFilas, libroCiclo, AHORA, ID_INSTANCIA_PRUEBA } = require('./soporte.cjs');
const { crearDrive } = require('./dobles-drive.cjs');

(async function() {
  // Como doGet con ?instancia=…&vista=…&ciclo=…: la instancia de prueba (ID fijo) y el origen local como urlApp.
  const referencia = servidorConInstancia({ sembrar: true }).s;
  let origen = '';
  const servidor = http.createServer((req, res) => {
    const url = new URL(req.url, origen);
    res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
    res.end(paginaCompuesta({ servidor: referencia, vista: url.searchParams.get('vista') || '', ciclo: url.searchParams.get('ciclo') || '', urlApp: origen }));
  });
  await new Promise(resolve => servidor.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true, ...(process.env.EMPIRIA_CHROMIUM_PATH ? { executablePath: process.env.EMPIRIA_CHROMIUM_PATH } : {}) });
  origen = 'http://127.0.0.1:' + servidor.address().port;
  const capturas = process.env.EMPIRIA_CAPTURAS || path.join(os.tmpdir(), 'empiria-capturas');
  fs.mkdirSync(capturas, { recursive: true });
  let cuenta = 0;
  try {
    async function escenario(nombre, comprobar) {
      if (process.env.EMPIRIA_ESCENARIO && !nombre.includes(process.env.EMPIRIA_ESCENARIO)) return;
      const { s: backend, drive, classroom } = servidorConInstancia({ sembrar: true });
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
        // Se registra antes que los scripts de la página: marca el fin del arranque de Alpine.
        document.addEventListener('alpine:initialized', () => { window.__iniciada = true; });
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
        await comprobar({ page, backend, drive, classroom, control, llamadas });
        assert.deepEqual(errores, [], 'Errores JS/Alpine');
        const duplicados = await page.locator('[id]').evaluateAll(els => { const ids = els.map(el => el.id); return ids.filter((id, i) => ids.indexOf(id) !== i); });
        assert.deepEqual(duplicados, [], 'IDs duplicados tras actualizar la vista');
        console.log('OK ' + (++cuenta) + ': ' + nombre);
      } finally { await page.close(); }
    }
    // Abre la página de una vista por URL (CA9); en Tareas y Plantillas espera el catálogo.
    function urlDe(modulo, ciclo) {
      return origen + '/?instancia=' + ID_INSTANCIA_PRUEBA + '&vista=' + modulo + (ciclo ? '&ciclo=' + encodeURIComponent(ciclo) : '');
    }
    async function esperarPagina(page) {
      await page.waitForFunction(() => window.__iniciada);
      if (await page.evaluate(() => !!Alpine.store('tareas'))) {
        await page.waitForFunction(() => (Alpine.store('tareas').cargadas || Alpine.store('tareas').errorPlantillas) && !Alpine.store('tareas').cargandoPlantillas);
      }
    }
    async function entrar(page, modulo, ciclo) {
      await page.goto(urlDe(modulo, ciclo), { waitUntil: 'load' });
      await esperarPagina(page);
    }
    async function prepararTarea(page, titulo = 'Actividad de prueba') {
      await entrar(page, 'tareas');
      await page.locator('#btn-asignar-tarea').click();
      for (const [id, valor] of [['input-titulo', titulo], ['input-descripcion', 'Descripción de seguimiento'], ['input-fecha', '2026-12-15'], ['input-hoja-inicial', 'R - Reg. Investigador'], ['input-hoja-final', 'R - Semilleros']]) await page.locator('#' + id).fill(valor);
      await page.locator('#input-plantilla').selectOption('P1');
    }
    async function cargarReportes(page) {
      await entrar(page, 'reportes');
      await page.waitForFunction(() => (Alpine.store('reportes').datos || Alpine.store('reportes').error) && !Alpine.store('reportes').cargando);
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
        await expect(page.locator('main h2')).toHaveText('Configuración de Empiria');
        await expect(page.locator('#motivo-config')).toHaveText('Aún no hay una instancia seleccionada.');
        await expect(page.locator('#titulo-crear')).toBeVisible();
        await expect(page.locator('#nombre-instancia')).toHaveCount(0);
        await expect(page.locator('#btn-reportes')).toHaveCount(0);
      });
      console.log('OK ' + (++cuenta) + ': Config sin instancia (CA1)');
      const { s, drive, id } = servidorConInstancia();
      const libro = libroCiclo(drive, id).api;
      libro.deleteSheet(libro.getSheetByName('SYS - Errores'));
      const v = s.validarInstancia_(id);
      await paginaConfig({ estado: v.estado, id, nombre: v.nombre, editable: v.editable, faltantes: v.faltantes, invalidos: v.invalidos }, s, async page => {
        await expect(page.locator('#motivo-config')).toHaveText('La instancia está incompleta.');
        await expect(page.locator('li')).toHaveCount(1);
        await expect(page.getByRole('button', { name: 'Generar lo que falta' })).toBeVisible();
        await page.getByRole('button', { name: 'Generar lo que falta' }).click();
        await expect(page.getByText('Instancia válida')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Generar lo que falta' })).toBeHidden();
        await expect(page.getByRole('link', { name: 'Abrir Empiria con esta instancia' })).toHaveAttribute('target', '_top');
      });
      console.log('OK ' + (++cuenta) + ': Config con instancia incompleta y reparación (CA3)');
      // Fase 2 (CA7, CA8, CA12): crear la raíz → «Abrir el primer ciclo» → instancia válida.
      const dobleDrive = crearDrive();
      const nuevo = servidorDemo({ servicios: { DriveApp: dobleDrive.DriveApp, SpreadsheetApp: dobleDrive.SpreadsheetApp, MimeType: dobleDrive.MimeType, Session: dobleDrive.Session,
        ScriptApp: { getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/PRUEBA/exec' }) } } });
      await paginaConfig({ estado: 'sin_instancia', id: '', nombre: '', editable: false, faltantes: [], invalidos: [] }, nuevo, async page => {
        await expect(page.locator('#titulo-ciclo')).toBeHidden();
        await page.locator('#campo-nombre').fill('Grupo nuevo');
        await page.getByRole('button', { name: 'Crear instancia' }).click();
        await expect(page.getByText('La instancia aún no tiene un ciclo activo.')).toBeVisible();
        await expect(page.locator('#titulo-ciclo')).toHaveText('Abrir el primer ciclo');
        const abrir = page.getByRole('button', { name: 'Abrir ciclo' });
        await expect(abrir).toBeDisabled();
        await page.locator('#campo-ciclo').fill('2026-II');
        await page.locator('#campo-inicio').fill('2026-08-17');
        await page.locator('#campo-fin').fill('2026-08-01');
        await abrir.click();
        await expect(page.getByText(/fecha de fin debe ser posterior/)).toBeVisible();
        await page.locator('#campo-fin').fill('2026-12-31');
        await abrir.click();
        await expect(page.getByText('Instancia válida: Empiria · Grupo nuevo.')).toBeVisible();
        await expect(page.locator('#titulo-ciclo')).toBeHidden();
        await expect(page.getByRole('link', { name: 'Abrir Empiria con esta instancia' })).toHaveAttribute('target', '_top');
      });
      // Esquema inválido: la lista de errores se muestra como texto.
      const { s: conEsquema, drive: driveEsquema, id: idEsquema } = servidorConInstancia();
      driveEsquema.archivoPorNombre(idEsquema, 'esquema.json').contenido = '{"version": 4, "tablas": "<b>x</b>"}';
      const ve = conEsquema.validarInstancia_(idEsquema);
      await paginaConfig({ estado: ve.estado, id: idEsquema, nombre: ve.nombre, editable: ve.editable, faltantes: ve.faltantes, invalidos: ve.invalidos, errores: ve.errores, avisos: ve.avisos }, conEsquema, async page => {
        await expect(page.locator('#motivo-config')).toHaveText(/esquema\.json\) no es válido/);
        await expect(page.locator('#errores-esquema li')).toHaveCount(ve.errores.length);
        await expect(page.locator('#errores-esquema b')).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Generar lo que falta' })).toBeHidden();
      });
      console.log('OK ' + (++cuenta) + ': Config crea la raíz, abre el primer ciclo y lista errores del esquema (fase 2)');
      // Editor del esquema (CA18–CA20): esquema inválido → validar con error → guardar uno válido.
      const { s: editor, drive: driveEditor, id: idEditor } = servidorConInstancia();
      driveEditor.archivoPorNombre(idEditor, 'esquema.json').contenido = '{"version": 3, "tablas": []}';
      const vi = editor.validarInstancia_(idEditor);
      await paginaConfig({ estado: vi.estado, id: idEditor, nombre: vi.nombre, editable: vi.editable, faltantes: [], invalidos: [], errores: vi.errores, avisos: [] }, editor, async page => {
        const area = page.getByLabel('Contenido del esquema');
        await expect(page.locator('#titulo-esquema')).toHaveText('Esquema de tablas');
        await expect(area).toBeFocused();
        await expect(area).toHaveValue('{"version": 3, "tablas": []}');
        assert.ok(await area.evaluate(a => a.rows >= 20 && getComputedStyle(a).fontFamily.includes('mono')), 'área monoespaciada de al menos 20 líneas');
        await expect(page.locator('ul[role="alert"]#esquema-errores li').first()).toBeVisible();
        // Validar con un error: se lista como texto y no se guarda nada.
        await area.fill('{"version": 4, "tablas": "<b>x</b>"}');
        await page.getByRole('button', { name: 'Validar' }).click();
        await expect(page.locator('#esquema-errores li').first()).toContainText('tablas');
        await expect(page.locator('#esquema-errores b')).toHaveCount(0);
        assert.equal(JSON.parse(driveEditor.archivoPorNombre(idEditor, 'esquema.json').contenido).version, 3);
        // Guardar uno válido: sale de esquema_invalido.
        const bueno = JSON.parse(JSON.stringify(editor.ESQUEMA_PREDETERMINADO_));
        bueno.tablas.find(t => t.destino === 'DB - Journal').columnas.push({ nombre: 'DOI', tipo: 'url' });
        await area.fill(JSON.stringify(bueno, null, 2));
        await page.getByRole('button', { name: 'Guardar y aplicar' }).click();
        await expect(page.getByText('Esquema guardado y aplicado (versión 5).')).toBeVisible();
        await expect(page.locator('#esquema-errores li')).toHaveCount(0);
        await expect(page.locator('#esquema-anadidas li').first()).toBeVisible();
        await expect(page.locator('#motivo-config')).toBeHidden();
        await expect(page.getByText(/La instancia aún no tiene un ciclo activo|Instancia válida/).first()).toBeVisible();
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: 900 });
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sin desbordamiento horizontal a ' + width);
        }
      });
      // Con tareas publicadas, Guardar y Restaurar piden confirmación; un lector no ve los botones de escritura.
      const { s: conTareas, drive: driveTareas, id: idTareas } = servidorConInstancia();
      const vt = conTareas.validarInstancia_(idTareas);
      await paginaConfig({ estado: vt.estado, id: idTareas, nombre: vt.nombre, editable: vt.editable, faltantes: [], invalidos: [], errores: [], avisos: [], url: 'https://x/exec?instancia=' + idTareas }, conTareas, async page => {
        const area = page.getByLabel('Contenido del esquema');
        await expect(area).toHaveValue(/"version": 4/);
        const mensajes = [];
        page.on('dialog', d => { mensajes.push(d.message()); d.dismiss(); });
        const otro = JSON.parse(await area.inputValue());
        otro.tablas.find(t => t.destino === 'DB - Journal').columnas.push({ nombre: 'DOI' });
        await area.fill(JSON.stringify(otro));
        await page.getByRole('button', { name: 'Guardar y aplicar' }).click();
        await page.getByRole('button', { name: 'Restaurar predeterminado' }).click();
        assert.deepEqual(mensajes.map(m => m.replace(/ ¿Continuar\?$/, '')), Array(2).fill('Hay 1 tareas publicadas en este ciclo; sus entregas dejarán de recolectarse.'));
        assert.equal(JSON.parse(driveTareas.archivoPorNombre(idTareas, 'esquema.json').contenido).version, 4);
        page.removeAllListeners('dialog');
        page.on('dialog', d => d.accept());
        await page.getByRole('button', { name: 'Guardar y aplicar' }).click();
        await expect(page.getByText('Esquema guardado y aplicado (versión 5).')).toBeVisible();
      });
      const { s: lector, drive: driveLector, id: idLector } = servidorConInstancia();
      driveLector.estado.acceso = 'VIEW';
      const vl = lector.validarInstancia_(idLector);
      await paginaConfig({ estado: vl.estado, id: idLector, nombre: vl.nombre, editable: vl.editable, faltantes: [], invalidos: [], errores: [], avisos: [] }, lector, async page => {
        await expect(page.getByLabel('Contenido del esquema')).toHaveJSProperty('readOnly', true);
        await expect(page.getByRole('button', { name: 'Guardar y aplicar' })).toBeHidden();
        await expect(page.getByRole('button', { name: 'Restaurar predeterminado' })).toBeHidden();
        await expect(page.getByRole('button', { name: 'Validar' })).toBeVisible();
      });
      console.log('OK ' + (++cuenta) + ': Config edita el esquema: validar con error, guardar, confirmación y solo lectura (CA19, CA20)');
    }
    await escenario('Tareas: catálogo del servidor, carga, doble envío y éxito', async ({ page, control, llamadas }) => {
      await prepararTarea(page);
      await expect(page.locator('#input-plantilla option')).toHaveCount(3); // marcador + Empiria_Registro + P1
      await expect(page.locator('#ayuda-rango-hojas')).toHaveText(/R - Grupo Investigación/);
      const pausa = pendiente();
      control.publicarTarea = { despues: pausa.esperar };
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
      assert.equal(llamadas.filter(n => n === 'publicarTarea').length, 1);
      pausa.liberar();
      await page.locator('#modal-exito').waitFor({ state: 'visible' });
      await expect(page.locator('#mensaje-exito-detalle')).toHaveText(/publicó en Google Classroom\. ID: CW1/);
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
      assert.equal(await page.evaluate(() => Alpine.store('tareas').disponibles.length), 2); // Empiria_Registro + P1
      control.obtenerPlantillasTarea = { respuesta: { plantillas: [], omitidas: 0 } };
      // No hay datos locales nuevos en esta sesión: el vacío del servidor debe verse.
      await page.evaluate(() => { return Alpine.store('tareas').cargarPlantillas(true); });
      assert.equal(await page.evaluate(() => Alpine.store('tareas').disponibles.length), 0);
    });
    await escenario('Plantillas: crear escribe en Plantillas/, abre la hoja real y recarga', async ({ page, llamadas }) => {
      await entrar(page, 'plantillas');
      await expect(page.locator('#lista-plantillas .plantilla-card')).toHaveCount(3); // Empiria_Registro + P1 + P2
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.screenshot({ path: path.join(capturas, 'plantillas-' + width + '.png'), fullPage: true });
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.evaluate(() => { window.__abiertas = []; window.open = () => { const v = { opener: 1, close() { v.cerrada = true; }, location: {} }; window.__ventanas = (window.__ventanas || []).concat(v); return v; }; });
      await page.evaluate(() => abrirModalCrearPlantilla());
      await page.locator('#input-nombre-plantilla').fill('<b>Nueva</b> & co');
      await page.locator('#input-descripcion-plantilla').fill('Una descripción');
      await page.evaluate(() => crearPlantilla({ preventDefault() {} }));
      await expect(page.locator('#lista-plantillas .plantilla-card')).toHaveCount(4);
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
      await esperarPagina(page);
      await entrar(page, 'plantillas');
      const estados = await page.evaluate(() => Alpine.store('tareas').plantillas.filter(p => !p.base).map(p => p.id + ':' + p.estado + ':' + p.cicloAsociado).join());
      assert.equal(estados, 'P1:en_uso:Ciclo 2026-II,P2:en_uso:Ciclo 2026-I');
      await expect(page.locator('#lista-plantillas')).toContainText('Ciclo 2026-II');
    });
    await escenario('Plantillas: aviso de archivos omitidos', async ({ page, control }) => {
      control.obtenerPlantillasTarea = { respuesta: { plantillas: [], omitidas: 2 } };
      await entrar(page, 'plantillas');
      await expect(page.locator('#plantillas-omitidas')).toContainText('2 archivo(s)');
      await expect(page.locator('#plantillas-vacio')).toBeVisible();
    });
    await escenario('Tareas: cuota con tres reintentos, restauración y recuperación', async ({ page, llamadas, classroom }) => {
      await prepararTarea(page);
      classroom.fallos['CourseWork.create'] = 429;
      await page.evaluate(() => { ESPERAS_REINTENTO_CLASSROOM = [10, 10, 10]; });
      await page.locator('#btn-crear-tarea').click();
      await page.waitForFunction(() => !Alpine.store('tareas').publicando);
      assert.equal(llamadas.filter(n => n === 'publicarTarea').length, 4);
      assert.match(await page.evaluate(() => Alpine.store('tareas').errorPublicacion), /no está disponible/);
      await expect(page.locator('#btn-crear-tarea')).toBeEnabled();
      delete classroom.fallos['CourseWork.create'];
      await page.locator('#btn-crear-tarea').click();
      await page.locator('#modal-exito').waitFor({ state: 'visible' });
    });
    // Errores reales del servidor: permisos y conexión salen del doble de Classroom; el adjunto, de la reversión del paso 4.
    for (const [nombre, preparar, restaurar] of [
      ['sinPermisos', ({ classroom }) => { classroom.fallos['CourseWork.create'] = 403; }, ({ classroom }) => { delete classroom.fallos['CourseWork.create']; }],
      ['adjunto', ({ control }) => { control.publicarTarea = { error: 'ADJUNTO: se revirtió la tarea parcial' }; }, ({ control }) => { control.publicarTarea = {}; }],
      ['sinConexion', ({ classroom }) => { classroom.fallos['CourseWork.create'] = 503; }, ({ classroom }) => { delete classroom.fallos['CourseWork.create']; }]
    ]) {
      await escenario('Tareas: error ' + nombre + ' conserva formulario y permite recuperar', async contexto => {
        const { page } = contexto;
        await prepararTarea(page);
        preparar(contexto);
        await page.locator('#btn-crear-tarea').click();
        await page.waitForFunction(() => !Alpine.store('tareas').publicando);
        await expect(page.locator('#form-asignar-tarea')).toBeVisible();
        assert.equal(await page.locator('#input-titulo').inputValue(), 'Actividad de prueba');
        restaurar(contexto);
        if (nombre === 'sinConexion') await page.locator('#aviso-sistema-continuar').click();
        else await page.locator('#btn-crear-tarea').click();
        await page.locator('#modal-exito').waitFor({ state: 'visible' });
      });
    }
    for (const antes of [true, false]) {
      await escenario('Tareas: cancelación ' + (antes ? 'antes de ejecutar' : 'tras ejecutar, antes de responder'), async ({ page, control }) => {
        await prepararTarea(page);
        const pausa = pendiente();
        control.publicarTarea = { [antes ? 'antes' : 'despues']: pausa.esperar };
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
      control.publicarTarea = { despues: pausa.esperar };
      control.cancelarTarea = { error: 'Fallo al cancelar' };
      await page.locator('#btn-crear-tarea').click();
      await page.waitForFunction(() => Alpine.store('tareas').publicando);
      await page.locator('#btn-cancelar-publicacion').click();
      await page.waitForFunction(() => !Alpine.store('tareas').cancelando);
      pausa.liberar();
      await page.locator('#modal-exito').waitFor({ state: 'visible' });
      assert.equal(await page.evaluate(() => transaccionesEmpiria[0].estado), 'Completado');
    });
    await escenario('Tareas: fallo de cancelación durante espera por cuota no duplica reintentos', async ({ page, control, llamadas, classroom }) => {
      await prepararTarea(page);
      control.cancelarTarea = { error: 'Cancelación no disponible' };
      classroom.fallos['CourseWork.create'] = 429;
      await page.evaluate(() => { ESPERAS_REINTENTO_CLASSROOM = [60000, 60000, 60000]; });
      await page.locator('#btn-crear-tarea').click();
      await page.waitForFunction(() => transaccionesEmpiria[0].esperandoReintento);
      delete classroom.fallos['CourseWork.create'];
      await page.locator('#btn-cancelar-publicacion').click();
      await page.locator('#modal-exito').waitFor({ state: 'visible' });
      assert.equal(llamadas.filter(n => n === 'publicarTarea').length, 2);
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
    await escenario('Reportes: comparativo entre ciclos con ciclo en error muestra «—» y totales (CA26, CA27)', async ({ page, backend, drive }) => {
      // 2026-I (cerrado) no abre; 2026-II (activo, con datos) y 2025-II sí.
      const idBd = libroCiclo(drive, ID_INSTANCIA_PRUEBA, 'Empiria_Base_de_Datos', '2026-I').id;
      const original = backend.SpreadsheetApp;
      backend.SpreadsheetApp = { openById(x) { if (x === idBd) throw new Error('sin acceso'); return original.openById(x); } };
      await cargarReportes(page);
      await page.locator('#tab-reporte-comparativo').click();
      await expect(page.locator('#reporte-comparativo')).toBeVisible();
      await expect(page.locator('#tabla-comparativo tbody tr')).toHaveCount(3);
      const celdas = await page.locator('#tabla-comparativo tbody tr').nth(1).locator('td').allTextContents();
      await expect(page.locator('#tabla-comparativo tbody tr').nth(1)).toContainText('2026-I');
      assert(celdas.every(c => c === '—'), 'el ciclo con error solo muestra «—»: ' + celdas.join('|'));
      await expect(page.locator('#tabla-comparativo tbody tr').first()).toContainText('2026-II');
      await expect(page.locator('#tabla-comparativo tbody tr').nth(2).locator('td').first()).toHaveText('0');
      await expect(page.locator('#tabla-comparativo tfoot td').last()).not.toHaveText('—');
      await expect(page.locator('#tabla-comparativo tfoot th')).toHaveText('Total');
      assert.equal(await page.locator('#tabla-comparativo').evaluate(t => /\bNaN\b|undefined|null/.test(t.innerText)), false);
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.locator('#reporte-comparativo').screenshot({ path: path.join(capturas, 'comparativo-' + width + '.png') });
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sin desbordamiento horizontal de la página');
    });
    await escenario('Cabecera: instancia y correo inyectados por doGet (CA6, CA7b)', async ({ page }) => {
      await entrar(page, 'reportes');
      assert.equal(await page.evaluate(() => datosServidor.instancia.id), ID_INSTANCIA_PRUEBA);
      await expect(page.locator('#nombre-instancia')).toHaveText('Instancia: Empiria · Prueba');
      await expect(page.locator('#cuenta-usuario')).toHaveText('u@example.com');
    });
    await escenario('Reportes: errores reales del endpoint, reintento y respuesta vacía', async ({ page, control }) => {
      await cargarReportes(page);
      for (const error of ['ESTRUCTURA: pestaña ausente o encabezados alterados.', 'REPOSITORIO: no se pudo acceder a los datos.']) {
        await page.waitForFunction(() => !Alpine.store('reportes').cargando);
        control.obtenerDatosReportes = { error };
        await page.evaluate(() => Alpine.store('reportes').cargar(true));
        await page.locator('.reporte-tabs').waitFor({ state: 'hidden' });
        await expect(page.locator('#reintentar-reportes')).toBeVisible();
        control.obtenerDatosReportes = {};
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
      for (const romper of [() => { Alpine.store('tareas').contexto.clases = []; }, () => { Alpine.store('tareas').plantillas = []; }, () => { Alpine.store('tareas').errorContexto = 'Fallo de contexto'; }]) {
        await entrar(page, 'tareas');
        await page.waitForFunction(() => Alpine.store('tareas').contexto.ciclos.length);
        await page.evaluate(async f => { new Function('return ' + f)()(); await toggleFormTarea(true); }, romper.toString());
        await expect(page.locator('#form-asignar-tarea')).toBeHidden();
      }
      assert.equal(llamadas.filter(n => n === 'publicarTarea').length, 0);
      await entrar(page, 'tareas');
      await page.locator('#btn-asignar-tarea').click();
      await expect(page.locator('#form-asignar-tarea')).toBeVisible();
    });
    await escenario('Tareas: una clase sin estudiantes se informa desde el servidor sin crear nada', async ({ page, classroom }) => {
      classroom.estudiantes['DEMO-CLS-2026-II'] = [];
      await prepararTarea(page);
      await page.locator('#btn-crear-tarea').click();
      await page.waitForFunction(() => !Alpine.store('tareas').publicando);
      assert.match(await page.evaluate(() => Alpine.store('tareas').errorPublicacion), /la clase no tiene estudiantes/);
      assert.equal(classroom.llamadas.filter(l => l[0] === 'CourseWork.create').length, 0);
      await expect(page.locator('#form-asignar-tarea')).toBeVisible();
    });
    await escenario('Tareas: la tabla muestra clase y enlace de Classroom, y cancelar pide confirmar con entregas sin recolectar (CA20, CA21)', async ({ page, classroom }) => {
      await prepararTarea(page);
      await page.locator('#btn-crear-tarea').click();
      await page.locator('#modal-exito').waitFor({ state: 'visible' });
      await page.locator('#modal-exito button').click();
      const fila = page.locator('#tabla-tareas-publicadas tr[data-operacion]');
      await expect(fila).toHaveCount(1);
      await expect(fila).toContainText('Actividad de prueba');
      await expect(fila).toContainText('Investigadores 2026-II · Sección A');
      assert.match(await fila.locator('a').getAttribute('href'), /^https:\/\/classroom\.google\.com\/c\/DEMO-CLS-2026-II\/a\/CW1\//);
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.locator('#tabla-tareas-publicadas').screenshot({ path: path.join(capturas, 'tareas-publicadas-' + width + '.png') });
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
      classroom.entregas.CW1 = [{ id: 'E1', userId: 'u1', state: 'TURNED_IN' }, { id: 'E2', userId: 'u2', state: 'TURNED_IN' }];
      await page.evaluate(() => { window.__mensajes = []; window.confirm = m => { window.__mensajes.push(m); return window.__mensajes.length > 1; }; });
      await fila.locator('[data-accion="cancelar-tarea"]').click();
      await page.waitForFunction(() => window.__mensajes.length === 1 && !Alpine.store('tareas').cancelando);
      assert.equal((await page.evaluate(() => window.__mensajes))[0], 'Hay 2 entregas sin recolectar que se perderán en Classroom. ¿Cancelar la tarea de todos modos?');
      await expect(fila).toHaveCount(1);
      await fila.locator('[data-accion="cancelar-tarea"]').click();
      await expect(fila).toHaveCount(0);
      assert.deepEqual(classroom.tareas['DEMO-CLS-2026-II'], []);
    });
    await escenario('Tareas: recolectar entregas acumula el informe, continúa con pendientes y muestra errores legibles (CA24, CA25)', async ({ page, backend, classroom, llamadas }) => {
      await prepararTarea(page);
      await page.locator('#btn-crear-tarea').click();
      await page.locator('#modal-exito').waitFor({ state: 'visible' });
      await page.locator('#modal-exito button').click();
      classroom.entregas.CW1 = [{ id: 'E1', userId: 'u1', state: 'TURNED_IN' }, { id: 'E2', userId: 'u2', state: 'TURNED_IN' }, { id: 'E3', userId: 'u3', state: 'TURNED_IN' }, { id: 'E4', userId: 'u3', state: 'CREATED' }];
      let reloj = 0;
      backend.relojMs_ = () => reloj;
      backend.recolectarEntregaRegistro_ = (abierta, clase, tarea, id) => {
        if (id === 'E1') reloj += 300000;
        if (id === 'E2') throw new Error('REGISTRO: COPIA_NO_IDENTIFICADA');
        return { creados: 1, actualizados: 0, sinCambios: 0, avisos: [] };
      };
      const fila = page.locator('#tabla-tareas-publicadas tr[data-operacion]');
      const boton = fila.locator('[data-accion="recolectar-tarea"]');
      await expect(boton).toHaveText(/Recolectar entregas/);
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.locator('#tareas-publicadas').screenshot({ path: path.join(capturas, 'recoleccion-tabla-' + width + '.png') });
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
      await boton.click();
      await expect(page.locator('#btn-continuar-recoleccion')).toBeVisible();
      await expect(page.locator('[data-recuento="recolectadas"]')).toHaveText('1');
      await expect(page.locator('[data-recuento="omitidas"]')).toHaveText('1');
      await expect(page.locator('#sin-entregar-recoleccion')).toContainText('Valeria Soto');
      await page.locator('#btn-continuar-recoleccion').click();
      await expect(page.locator('#btn-continuar-recoleccion')).toBeHidden();
      await expect(page.locator('[data-recuento="recolectadas"]')).toHaveText('2');
      await expect(page.locator('[data-recuento="errores"]')).toHaveText('1');
      await expect(page.locator('#errores-recoleccion')).toContainText('La entrega no tiene una única hoja adjunta');
      assert.equal(llamadas.filter(n => n === 'recolectarTarea').length, 2);
      assert.equal(classroom.llamadas.filter(l => l[0] === 'StudentSubmissions.list' && !l[3].pageToken).length, 1);
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.locator('#informe-recoleccion').screenshot({ path: path.join(capturas, 'recoleccion-informe-' + width + '.png') });
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
      // Un fallo de la llamada se muestra sin perder el informe.
      backend.recolectarTarea = () => { throw new Error('CLASSROOM: Google Classroom no está disponible.'); };
      await boton.click();
      await expect(page.locator('#error-recoleccion')).toContainText('Google Classroom no está disponible.');
    });
    await escenario('Tareas: ciclos, clases y duplicados salen del contexto de la instancia (CA10-CA12)', async ({ page, llamadas }) => {
      await entrar(page, 'tareas');
      assert.deepEqual(await page.locator('#ciclo-dropdown [data-ciclo]').evaluateAll(b => b.map(x => x.dataset.ciclo)), ['Ciclo 2026-II', 'Ciclo 2026-I', 'Ciclo 2025-II']);
      await page.waitForFunction(() => Alpine.store('tareas').contexto.ciclos.length);
      // CA15: con una sola clase vinculada queda elegida; el selector lista las vinculadas.
      assert.equal(await page.inputValue('#input-clase-context'), 'DEMO-CLS-2026-II');
      await entrar(page, 'tareas', 'Ciclo 2026-I');
      await page.waitForFunction(() => Alpine.store('tareas').contexto.ciclos.length);
      await expect(page.locator('#input-clase-context option')).toHaveCount(1);
      await expect(page.locator('#input-clase-context')).toHaveValue('');
      await expect(page.locator('#ciclo-dropdown [data-ciclo="Ciclo 2026-I"]')).toHaveAttribute('aria-pressed', 'true');
      await entrar(page, 'tareas');
      await page.waitForFunction(() => Alpine.store('tareas').contexto.ciclos.length);
      // FA-011 con la tarea de la BD; FA-005 con datos de la instancia.
      assert.equal(await page.evaluate(() => existeTareaMismoNombre('Ciclo 2026-I', 'Informe financiero', '')), true);
      assert.equal(await page.evaluate(() => existeTareaMismoNombre('Ciclo 2026-II', 'Informe financiero', '')), false);
      assert.equal(await page.evaluate(() => fechaFinCiclo('Ciclo 2026-I')), '2026-06-30');
      await page.evaluate(() => { Alpine.store('tareas').contexto.clases = []; });
      assert.equal(await page.evaluate(() => validarPrecondicionesTarea()), false);
      // CA12: publicar vuelve a pedir contexto y plantillas.
      await page.evaluate(() => Alpine.store('tareas').cargarContexto());
      const antes = llamadas.filter(n => n === 'obtenerContextoTareas').length;
      await prepararTarea(page, 'Actividad CA12');
      await page.locator('#btn-crear-tarea').click();
      await expect(page.locator('#modal-exito')).toBeVisible();
      await page.waitForFunction(() => Alpine.store('tareas').contexto.tareas.some(t => t.titulo === 'Actividad CA12'));
      assert.ok(llamadas.filter(n => n === 'obtenerContextoTareas').length > antes);
    });

    await escenario('Reportes: títulos del servidor se presentan como texto y enlaces inseguros se omiten', async ({ page, drive }) => {
      // La primera publicación sembrada (DEMO-PUB-1, conferencia) pasa a ser hostil.
      const hoja = libroCiclo(drive).api.getSheetByName('DB - Conferencia');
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
      assert.equal(await page.evaluate(() => Alpine.store('sistema').valor('NOMBRE_INSTITUCION')), 'Universidad de prueba');
      await expect(page.locator('#parametros-origen')).toHaveText(/Leídos de la instancia/);
      control.obtenerParametrosSistema = { error: 'INSTANCIA: no encontrada o sin acceso' };
      await page.locator('#btn-recargar-parametros').click();
      await page.locator('#aviso-instancia').waitFor({ state: 'visible' });
      await expect(page.locator('#aviso-instancia-mensaje')).toHaveText(/no encontrada o sin acceso/);
      await expect(page.locator('#aviso-instancia-enlace')).toBeVisible();
      await expect(page.locator('#aviso-instancia-enlace')).toHaveAttribute('href', origen);
      await expect(page.locator('#aviso-instancia-enlace')).toHaveAttribute('target', '_top');
      await page.locator('#aviso-instancia button').click();
      control.actualizarParametroSistema = { error: 'PERMISO: solo lectura' };
      await page.locator('[data-parametro="NOMBRE_INSTITUCION"] input').fill('Otra universidad');
      await page.getByRole('button', { name: 'Guardar NOMBRE_INSTITUCION' }).click();
      await page.locator('#aviso-instancia').waitFor({ state: 'visible' });
      await expect(page.locator('#aviso-instancia-mensaje')).toHaveText('Tu acceso a esta instancia es de solo lectura.');
      await expect(page.locator('#aviso-instancia-enlace')).toBeHidden();
      await page.locator('#aviso-instancia button').click();
      delete control.actualizarParametroSistema;
      await page.getByRole('button', { name: 'Guardar NOMBRE_INSTITUCION' }).click();
      await expect(page.locator('[data-parametro="NOMBRE_INSTITUCION"] [role="status"]')).toHaveText('Guardado en la instancia.');
      await entrar(page, 'plantillas');
      await expect(page.locator('#enlace-carpeta-plantillas')).toHaveAttribute('href', /^https:\/\/drive\.google\.com\/drive\/folders\//);
    });
    // CA13 (b): cada página carga sin errores, marca su enlace y enlaza a urlApp; arreglos de maquetación.
    const titulos = { inicio: 'Inicio', tareas: 'Tareas', plantillas: 'Plantillas', reportes: 'Reportes', ciclo: 'Ciclo', clases: 'Clases', configuracion: 'Configuración' };
    for (const vista of Object.keys(titulos)) {
      await escenario('Página ' + vista + ': carga, enlace activo y enlaces a urlApp (CA9, CA13b)', async ({ page }) => {
        await entrar(page, vista);
        assert.equal(await page.title(), titulos[vista] + ' · Empiria');
        await expect(page.locator('#nav-menu [aria-current="page"]')).toHaveCount(1);
        await expect(page.locator('#btn-' + vista)).toHaveAttribute('aria-current', 'page');
        const enlaces = await page.locator('#nav-menu a, .marca-sgiu').evaluateAll(as => as.map(a => a.getAttribute('href')));
        assert.equal(enlaces.length, 8);
        for (const href of enlaces) assert.ok(href.startsWith(origen + '?instancia=' + ID_INSTANCIA_PRUEBA + '&vista='), href);
        await expect(page.locator('.view-panel')).toHaveCount(1);
        await expect(page.locator('#selected-ciclo-label')).toHaveText('Ciclo 2026-II');
        // A 390 px ningún enlace de la barra recorta su texto.
        await page.setViewportSize({ width: 390, height: 900 });
        await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished)));
        const recortados = await page.locator('#nav-menu a').evaluateAll(as => as.filter(a => a.scrollWidth > a.clientWidth + 1 || a.getBoundingClientRect().right > document.documentElement.clientWidth).map(a => a.id));
        assert.deepEqual(recortados, [], 'Enlaces recortados a 390 px');
      });
    }
    await escenario('Navegación, cambio y ciclo cerrado, sesión expirada (CA6b) y recuperación de colgadas', async ({ page, control }) => {
      await entrar(page, 'inicio');
      for (const nombre of ['ciclo', 'clases', 'plantillas', 'tareas', 'reportes', 'configuracion', 'inicio']) {
        await page.locator('#btn-' + nombre).click();
        await page.waitForURL(url => new URL(url).searchParams.get('vista') === nombre);
        await esperarPagina(page);
        await expect(page.locator('#btn-' + nombre)).toHaveAttribute('aria-current', 'page');
      }
      // Cambiar el ciclo en la cabecera recarga la vista actual con ese ciclo.
      await entrar(page, 'tareas');
      await page.locator('#btn-selector-ciclo').click();
      await page.locator('#ciclo-dropdown [data-ciclo="Ciclo 2026-I"]').click();
      await page.waitForURL(url => new URL(url).searchParams.get('ciclo') === 'Ciclo 2026-I' && new URL(url).searchParams.get('vista') === 'tareas');
      await esperarPagina(page);
      await expect(page.locator('#selected-ciclo-label')).toHaveText('Ciclo 2026-I');
      await expect(page.locator('#btn-asignar-tarea')).toBeDisabled();
      assert.equal(await page.evaluate(() => Alpine.store('ciclo').cerrado), true);
      // CA13 (d): si el servidor responde que falta autorización, aviso de CA6b sin login propio ni errores.
      await prepararTarea(page);
      control.publicarTarea = { error: 'Authorization is required to perform that action.' };
      await page.locator('#btn-crear-tarea').click();
      await expect(page.locator('#aviso-sistema-mensaje')).toHaveText('Tu sesión de Google expiró. Recarga la página para continuar.');
      await expect(page.locator('#aviso-sistema-continuar')).toHaveText('Recargar');
      assert.equal(await page.evaluate(() => transaccionesEmpiria[0].estado), 'Fallido');
      assert.equal(await page.locator('#view-login, #btn-cerrar-sesion').count(), 0);
      await page.evaluate(() => { const tx = iniciarTransaccion('Ciclo 2026-II', 'Colgada', 'P1'); tx.fechaInicio = new Date(Date.now() - 35 * 60 * 1000).toISOString(); rescatarTransaccionesColgadas(); });
      assert.equal(await page.evaluate(() => transaccionesEmpiria.at(-1).estado), 'Fallido');
      await page.screenshot({ path: path.join(capturas, 'tareas-1440.png') });
      // «Recargar» vuelve a cargar la vista actual.
      await page.locator('#aviso-sistema-continuar').click();
      await page.waitForURL(url => new URL(url).searchParams.get('vista') === 'tareas');
      await esperarPagina(page);
    });
    await escenario('Ciclo: lista, confirmación accesible, error del servidor y cierre con apertura', async ({ page, backend, llamadas }) => {
      await entrar(page, 'ciclo');
      await expect(page.locator('#lista-ciclos > li')).toHaveCount(3);
      await expect(page.locator('#lista-ciclos > li').first()).toContainText('Ciclo 2026-II');
      await expect(page.locator('#lista-ciclos > li[data-ciclo="2026-II"]')).toHaveClass(/border-blue-500/);
      await expect(page.locator('#lista-ciclos > li[data-ciclo="2026-I"] button')).toBeHidden();
      await page.locator('#lista-ciclos > li[data-ciclo="2026-II"] button').click();
      const dialogo = page.locator('#dialogo-cerrar-ciclo');
      await expect(dialogo).toBeVisible();
      assert.equal(await dialogo.evaluate(d => d.matches(':modal')), true);
      await expect(dialogo).toHaveAttribute('aria-labelledby', 'titulo-cerrar-ciclo');
      await expect(page.locator('#aviso-cerrar-ciclo')).toContainText('El cierre corta la recolección');
      // Datos inválidos: el servidor rechaza antes de cerrar y el error se muestra en el diálogo.
      await page.locator('#ciclo-nuevo-id').fill('2026-I');
      await page.locator('#ciclo-nuevo-inicio').fill('2027-03-01');
      await page.locator('#ciclo-nuevo-fin').fill('2027-07-01');
      await page.locator('#cierre-confirmar').click();
      await expect(page.locator('#cierre-error')).toContainText('ya existe');
      assert.equal(await page.evaluate(() => Alpine.store('cicloVista').ciclos[0].estado), 'ACTIVO');
      await page.locator('#cierre-cancelar').click();
      await expect(dialogo).toBeHidden();
      // Datos válidos: cierra y abre con una sola llamada.
      await page.locator('#lista-ciclos > li[data-ciclo="2026-II"] button').click();
      await page.locator('#ciclo-nuevo-id').fill('2027-I');
      await page.locator('#ciclo-nuevo-inicio').fill('2027-03-01');
      await page.locator('#ciclo-nuevo-fin').fill('2027-07-01');
      await page.locator('#cierre-confirmar').click();
      await page.waitForLoadState('load');
      await expect.poll(() => llamadas.filter(n => n === 'cerrarYAbrirCiclo').length).toBe(2);
      assert.equal(llamadas.filter(n => n === 'cerrarYAbrirCiclo').length, 2);
      assert.equal(backend.obtenerCiclosInstancia('' + ID_INSTANCIA_PRUEBA)[0].id, '2027-I');
    });
    await escenario('Clases: vinculadas, estudiantes en vivo, vincular, desvincular y errores de Classroom (CA11-CA14)', async ({ page, drive, control, llamadas }) => {
      await entrar(page, 'clases');
      await expect(page.locator('#lista-clases > li')).toHaveCount(1);
      await expect(page.locator('#lista-clases > li')).toContainText('Investigadores 2026-II');
      await expect(page.locator('#clases-vacio')).toBeHidden();
      // Estudiantes en vivo al desplegar.
      const fila = page.locator('#lista-clases > li[data-clase="DEMO-CLS-2026-II"]');
      await fila.locator('[data-accion="estudiantes"]').click();
      await expect(fila.locator('#estudiantes-DEMO-CLS-2026-II li')).toHaveCount(3);
      await expect(fila.locator('#estudiantes-DEMO-CLS-2026-II')).toContainText('Mariana Quispe');
      await expect(fila.locator('[data-accion="estudiantes"]')).toHaveAttribute('aria-expanded', 'true');
      await fila.locator('[data-accion="estudiantes"]').click();
      await expect(fila.locator('#estudiantes-DEMO-CLS-2026-II')).toBeHidden();
      // Error de Classroom al cargar los cursos: mensaje legible sin prefijo.
      control.obtenerCursosClassroom = { error: 'CLASSROOM: Google Classroom superó su cuota de peticiones.' };
      await page.locator('#btn-cargar-cursos').click();
      await expect(page.locator('#clases-error')).toContainText('superó su cuota');
      assert.doesNotMatch(await page.locator('#clases-error').innerText(), /CLASSROOM/);
      delete control.obtenerCursosClassroom;
      // Cursos con los vinculados marcados; vincular uno.
      await page.locator('#btn-cargar-cursos').click();
      await expect(page.locator('#cursos-classroom li')).toHaveCount(3);
      await expect(page.locator('#cursos-classroom li[data-curso="DEMO-CLS-2026-II"]')).toContainText('Vinculada');
      await page.locator('#cursos-classroom li[data-curso="CLS-B"] button').click();
      await expect(page.locator('#lista-clases > li')).toHaveCount(2);
      await expect(page.locator('#cursos-classroom li[data-curso="CLS-B"] button')).toBeHidden();
      // Desvincular se bloquea con tareas publicadas y funciona sin ellas.
      agregarFilas(drive, 'SYS - Tareas', [{ 'ID operación': 'op-clases-0001', 'ID tarea': 'CW-ajena', 'ID clase Classroom': 'CLS-B', Título: 'T', Estado: 'Completado' }]);
      await page.locator('#lista-clases > li[data-clase="CLS-B"] [data-accion="desvincular"]').click();
      await expect(page.locator('#clases-error')).toContainText('tareas publicadas');
      await page.locator('#lista-clases > li[data-clase="DEMO-CLS-2026-II"] [data-accion="desvincular"]').click();
      await expect(page.locator('#lista-clases > li')).toHaveCount(1);
      assert.equal(await page.locator('#clases-error').isHidden(), true);
      await page.locator('#lista-clases > li[data-clase="CLS-B"] [data-accion="estudiantes"]').click();
      await expect(page.locator('#estudiantes-CLS-B')).toContainText('Esta clase no tiene estudiantes');
      assert.ok(llamadas.includes('vincularClase') && llamadas.includes('desvincularClase'));
    });
    console.log(cuenta + ' escenarios completados. Capturas: ' + capturas);
  } finally {
    await browser.close();
    await new Promise(resolve => servidor.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
