// Dobles en memoria de DriveApp, SpreadsheetApp, Session y MimeType para las pruebas de instancias.
const HOJAS = 'application/vnd.google-apps.spreadsheet';
const iterador = lista => { let i = 0; return { hasNext: () => i < lista.length, next: () => lista[i++] }; };

function crearDrive(opciones = {}) {
  const urlArchivo = opciones.urlArchivo || (id => 'https://docs.google.com/spreadsheets/d/' + id + '/edit');
  let contador = 0;
  const nuevoId = prefijo => prefijo + String(++contador).padStart(20, '0');
  const carpetas = new Map(), archivos = new Map(), libros = new Map();
  const estado = { escrituras: 0, copias: 0, acceso: 'OWNER', carpetasCreadas: 0, correo: opciones.correo || 'u@example.com', propietario: opciones.propietario || opciones.correo || 'u@example.com' };

  function envolverCarpeta(datos) {
    const c = {
      datos,
      getId: () => datos.id,
      getName: () => datos.nombre,
      isTrashed: () => !!datos.papelera,
      getAccess: () => estado.acceso,
      getOwner: () => ({ getEmail: () => estado.propietario }),
      getParents: () => iterador(datos.padre ? [carpetas.get(datos.padre).api] : []),
      createFolder(nombre) { estado.carpetasCreadas++; return crearCarpeta(nombre, datos.id); },
      // Archivos de texto (esquema.json): contenido en memoria.
      createFile(nombre, contenido, mime) { const a = crearArchivo(nombre, mime || 'text/plain', datos.id); archivos.get(a.getId()).contenido = String(contenido); return a; },
      getFoldersByName: nombre => iterador([...carpetas.values()].filter(f => f.padre === datos.id && f.nombre === nombre && !f.papelera).map(f => f.api)),
      getFilesByName: nombre => iterador([...archivos.values()].filter(a => a.padre === datos.id && a.nombre === nombre && !a.papelera).map(a => a.api)),
      getFilesByType: mime => iterador([...archivos.values()].filter(a => a.padre === datos.id && a.mime === mime && !a.papelera).map(a => a.api))
    };
    datos.api = c;
    return c;
  }
  function crearCarpeta(nombre, padre, id) {
    const datos = { id: id || nuevoId('F'), nombre, padre };
    carpetas.set(datos.id, datos);
    return envolverCarpeta(datos);
  }
  function crearArchivo(nombre, mime, padre, libro) {
    const datos = { id: libro ? libro.id : nuevoId('A'), nombre, mime, padre, libro, creado: new Date(), descripcion: '' };
    datos.api = {
      getId: () => datos.id, getName: () => datos.nombre, isTrashed: () => !!datos.papelera, getMimeType: () => datos.mime, getDateCreated: () => datos.creado, getDescription: () => datos.descripcion, setDescription(d) { datos.descripcion = d; }, getUrl: () => urlArchivo(datos.id),
      getParents: () => iterador(datos.padre ? [carpetas.get(datos.padre).api] : []),
      moveTo(carpeta) { datos.padre = carpeta.getId(); return datos.api; },
      // Copia de un libro (hojas y celdas) en `carpeta` o, sin ella, en la misma carpeta.
      makeCopy(nombreCopia, carpeta) {
        if (!datos.libro) throw new Error('Solo se copian hojas de cálculo');
        estado.copias++;
        const copia = crearLibro(nombreCopia);
        copia.hojas = datos.libro.hojas.map(h => {
          const n = crearHoja(copia, h.nombre);
          n.maxFilas = h.maxFilas; n.maxColumnas = h.maxColumnas; n.oculta = h.oculta;
          h.celdas.forEach((v, k) => n.celdas.set(k, v));
          return n;
        });
        archivos.get(copia.id).padre = carpeta ? carpeta.getId() : datos.padre;
        return archivos.get(copia.id).api;
      },
      getBlob: () => ({ getDataAsString: () => { if (datos.contenido == null) throw new Error('Sin contenido de texto'); return datos.contenido; } }),
      setContent(texto) { datos.contenido = String(texto); return datos.api; },
      setTrashed(v) { datos.papelera = v; }
    };
    archivos.set(datos.id, datos);
    return datos.api;
  }
  const raiz = crearCarpeta('Mi unidad', null);

  let contadorHojas = 0;
  function crearHoja(libro, nombre) {
    const celdas = new Map();
    const h = { nombre, oculta: false, maxFilas: 1000, maxColumnas: 26, ocultas: [], formatos: [], formatosColumna: [], validaciones: [], celdas };
    h.api = {
      getName: () => h.nombre, getMaxRows: () => h.maxFilas, getMaxColumns: () => h.maxColumnas,
      insertColumnsAfter(_, n) { h.maxColumnas += n; },
      insertRowsAfter(_, n) { h.maxFilas += n; },
      getProtections: () => [],
      getLastRow: () => Math.max(0, ...[...celdas.keys()].filter(k => celdas.get(k) !== '').map(k => +k.split(',')[0])),
      getLastColumn: () => Math.max(0, ...[...celdas.keys()].filter(k => celdas.get(k) !== '').map(k => +k.split(',')[1])),
      getDataRange() { return h.api.getRange(1, 1, Math.max(1, h.api.getLastRow()), Math.max(1, h.api.getLastColumn())); },
      hideSheet() { h.oculta = true; }, setFrozenRows() {}, hideColumns(c, n) { h.ocultas.push([c, n]); },
      protect() {
        const p = { setDescription(d) { h.proteccion = d; return p; }, setWarningOnly() { return p; }, addEditor() { return p; }, removeEditors() { return p; }, getEditors: () => [],
          canDomainEdit: () => false, setDomainEdit() { return p; }, setUnprotectedRanges(r) { h.rangosLibres = r; return p; }, getDescription: () => h.proteccion || '' };
        return p;
      },
      getRange(f, c, nf = 1, nc = 1) {
        if (f + nf - 1 > h.maxFilas || c + nc - 1 > h.maxColumnas) throw new Error('Rango fuera de la cuadrícula');
        const r = {
          getValues: () => Array.from({ length: nf }, (_, i) => Array.from({ length: nc }, (_, j) => celdas.has(`${f + i},${c + j}`) ? celdas.get(`${f + i},${c + j}`) : '')),
          setValues(m) { estado.escrituras++; h.libro.escrituras++; m.forEach((fila, i) => fila.forEach((v, j) => celdas.set(`${f + i},${c + j}`, v))); return r; },
          getFormulas: () => Array.from({ length: nf }, () => Array(nc).fill('')),
          setValue(v) { return r.setValues([[v]]); },
          setNumberFormat(x) { h.formatos.push(x); h.formatosColumna.push([c, x]); return r; }, setFontWeight() { return r; },
          setNote(t) { (h.notas ||= {})[c] = t; return r; }, setBackground() { return r; }, setFormula(t) { (h.formulas ||= {})[c] = t; return r; },
          setDataValidation(v) { v.columna = c; h.validaciones.push(v); return r; }
        };
        return r;
      }
    };
    h.libro = libro;
    h.id = ++contadorHojas;
    h.api.getSheetId = () => h.id;
    // Como Apps Script: una pestaña borrada no se puede volver a usar.
    h.api = new Proxy(h.api, { get(o, k) { if (h.borrada) throw new Error('No se encontró la hoja ' + h.id + '.'); return o[k]; } });
    return h;
  }
  function crearLibro(nombre, idFijo) {
    const id = idFijo || nuevoId('S');
    const libro = { id, hojas: [], escrituras: 0 };
    libro.api = {
      getId: () => id,
      getUrl: () => urlArchivo(id),
      getSheets: () => libro.hojas.map(h => h.api),
      getSheetByName: n => (libro.hojas.find(h => h.nombre === n) || {}).api || null,
      insertSheet(n) { const h = crearHoja(libro, n); libro.hojas.push(h); return h.api; },
      deleteSheet(api) { libro.hojas = libro.hojas.filter(h => { if (h.api === api) h.borrada = true; return h.api !== api; }); }
    };
    libro.api.insertSheet('Hoja 1');
    libros.set(id, libro);
    crearArchivo(nombre, HOJAS, raiz.getId(), libro);
    return libro;
  }
  const DriveApp = {
    Permission: { OWNER: 'OWNER', EDIT: 'EDIT', VIEW: 'VIEW', COMMENT: 'COMMENT', ORGANIZER: 'ORGANIZER', FILE_ORGANIZER: 'FILE_ORGANIZER', NONE: 'NONE' },
    getRootFolder: () => raiz,
    getFolderById(id) { if (!carpetas.has(id)) throw new Error('No encontrado'); return carpetas.get(id).api; },
    getFileById(id) { if (!archivos.has(id)) throw new Error('No encontrado'); return archivos.get(id).api; }
  };
  const SpreadsheetApp = {
    create: nombre => crearLibro(nombre).api,
    flush() {},
    ProtectionType: { SHEET: 'SHEET', RANGE: 'RANGE' },
    openById(id) { if (!libros.has(id)) throw new Error('No encontrado'); return libros.get(id).api; },
    newDataValidation: () => { const v = { lista: null, tipo: null }; const b = { requireValueInList(l) { v.lista = l; v.tipo = 'lista'; return b; }, requireDate() { v.tipo = 'fecha'; return b; }, requireNumberBetween() { v.tipo = 'numero'; return b; }, requireNumberGreaterThanOrEqualTo() { v.tipo = 'numero'; return b; }, requireDateBetween() { v.tipo = 'fecha'; return b; }, requireTextIsUrl() { v.tipo = 'url'; return b; }, requireTextIsEmail() { v.tipo = 'correo'; return b; }, requireValueInRange() { v.tipo = 'rango'; return b; }, setHelpText() { return b; }, setAllowInvalid() { return b; }, build: () => v }; return b; }
  };
  return {
    DriveApp, SpreadsheetApp, MimeType: { GOOGLE_SHEETS: HOJAS }, // `estado.correo` fija la cuenta de la sesión; `estado.propietario`, el dueño de las carpetas.
    Session: { getEffectiveUser: () => ({ getEmail: () => estado.correo }), getActiveUser: () => ({ getEmail: () => estado.correo }) },
    estado, libros, archivos, carpetas,
    // Ayudas de prueba
    carpeta: id => carpetas.get(id),
    librosDe: id => [...archivos.values()].filter(a => a.padre === id && a.libro).map(a => a.libro),
    libroPorNombre: (id, nombre) => [...archivos.values()].find(a => a.padre === id && a.nombre === nombre && a.libro).libro,
    agregarArchivoHojas: (idCarpeta, nombre) => { const l = crearLibro(nombre); archivos.get(l.id).padre = idCarpeta; return l; },
    // Plantilla real en una carpeta: ID, pestañas y fecha de creación fijos.
    agregarPlantilla: (idCarpeta, { id, nombre, hojas, creado }) => {
      const l = crearLibro(nombre, id);
      l.hojas = []; hojas.forEach(h => l.api.insertSheet(h));
      Object.assign(archivos.get(l.id), { padre: idCarpeta, creado: new Date(creado) });
      return l;
    },
    carpetaNueva: (nombre, id) => crearCarpeta(nombre, raiz.getId(), id).getId(),
    // Subcarpeta por nombre (p. ej. hija(raiz, 'Ciclos')) y archivo de texto por nombre.
    hija: (idPadre, nombre) => [...carpetas.values()].find(c => c.padre === idPadre && c.nombre === nombre && !c.papelera),
    archivoPorNombre: (idPadre, nombre) => [...archivos.values()].find(a => a.padre === idPadre && a.nombre === nombre && !a.papelera)
  };
}

module.exports = { crearDrive, HOJAS };
