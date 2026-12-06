// Estructura fija: lo que NO se edita desde esquema/predeterminado.json (columnas técnicas,
// tablas auxiliares y tablas SYS). Las columnas de negocio salen del esquema v4
// (EsquemaPredeterminado.gs, generado) y se expanden con expandirEsquema_().
// La «Versión de esquema» de `SYS - Contexto` se rellena al crear el ciclo.
var ESTRUCTURA_FIJA_ = {
  "auxiliares": [
    {
      "title": "SYS - Contexto",
      "sheetId": 200100001,
      "columns": [
        "Campo",
        "Valor",
        "Responsable"
      ],
      "rows": [
        [
          "Versión de esquema",
          "",
          "Sistema"
        ],
        [
          "ID clase Classroom",
          "",
          "Sistema"
        ],
        [
          "ID tarea Classroom",
          "",
          "Sistema"
        ],
        [
          "ID entrega Classroom",
          "",
          "Sistema"
        ],
        [
          "ID archivo copia",
          "",
          "Sistema"
        ],
        [
          "ID usuario Classroom",
          "",
          "Sistema"
        ],
        [
          "ID investigador Empiria",
          "",
          "Sistema"
        ],
        [
          "Ciclo de asignación",
          "",
          "Sistema"
        ],
        [
          "Estado de entrega",
          "",
          "Sistema"
        ],
        [
          "Fecha de asignación",
          "",
          "Sistema"
        ],
        [
          "Fecha de entrega",
          "",
          "Sistema"
        ],
        [
          "Última recolección",
          "",
          "Sistema"
        ]
      ],
      "oculta": true
    },
    {
      "title": "R - Participantes",
      "sheetId": 200100002,
      "columns": [
        "ID vínculo origen",
        "Sección origen",
        "ID registro origen",
        "ID investigador Empiria",
        "Rol",
        "Tipo de vínculo",
        "Vigencia desde",
        "Vigencia hasta"
      ],
      "enums": {
        "Tipo de vínculo": [
          "Autoría",
          "Participación",
          "Membresía",
          "Responsabilidad"
        ]
      }
    },
    {
      "title": "R - Actividades",
      "sheetId": 200100003,
      "columns": [
        "ID actividad origen",
        "Sección padre",
        "ID registro padre origen",
        "Actividad",
        "Fecha inicio actividad",
        "Fecha fin actividad",
        "Estado actividad",
        "Link evidencia imagen",
        "Link evidencia documento"
      ]
    }
  ],
  "tablasSistema": [
    {
      "title": "SYS - Personas",
      "sheetId": 200200001,
      "columns": [
        "ID investigador Empiria",
        "ID usuario Classroom",
        "Nombre de presentación",
        "Correo institucional",
        "Estado identidad",
        "Fecha verificación"
      ],
      "enums": {
        "Estado identidad": [
          "Pendiente",
          "Verificada",
          "Inactiva"
        ]
      }
    },
    {
      "title": "SYS - Asignaciones",
      "sheetId": 200200002,
      "columns": [
        "ID asignación",
        "ID clase Classroom",
        "ID tarea Classroom",
        "ID usuario Classroom",
        "ID investigador Empiria",
        "Ciclo de asignación",
        "ID plantilla",
        "Versión esquema",
        "Fecha asignación",
        "Fecha límite",
        "Estado asignación"
      ],
      "enums": {
        "Estado asignación": [
          "Asignada",
          "Cancelada",
          "Cerrada"
        ]
      }
    },
    {
      "title": "SYS - Entregas",
      "sheetId": 200200003,
      "columns": [
        "ID clase Classroom",
        "ID tarea Classroom",
        "ID entrega Classroom",
        "ID usuario Classroom",
        "ID investigador Empiria",
        "ID archivo copia",
        "Estado Classroom",
        "Fecha entrega",
        "Fecha actualización origen",
        "Última recolección"
      ]
    },
    {
      "title": "SYS - Orígenes",
      "sheetId": 200200004,
      "columns": [
        "ID origen",
        "ID clase Classroom",
        "ID tarea Classroom",
        "ID entrega Classroom",
        "ID archivo copia",
        "Sección origen",
        "ID registro origen",
        "Tabla destino",
        "ID registro destino",
        "ID registro padre origen",
        "ID contribución canónica",
        "ID investigador Empiria",
        "Ciclo de asignación",
        "Fecha académica",
        "Ciclo de contribución",
        "Moneda",
        "Fecha primera recolección",
        "Fecha última recolección",
        "Huella contenido",
        "Estado sincronización"
      ],
      "enums": {
        "Estado sincronización": [
          "Pendiente",
          "Sincronizado",
          "Error",
          "Requiere revisión"
        ]
      }
    },
    {
      "title": "SYS - Contribuciones",
      "sheetId": 200200005,
      "columns": [
        "ID contribución canónica",
        "Tipo de contribución",
        "Título de referencia",
        "Identificador externo",
        "Estado identidad",
        "Fecha revisión"
      ],
      "enums": {
        "Estado identidad": [
          "Pendiente",
          "Verificada",
          "Descartada"
        ]
      }
    },
    {
      "title": "SYS - Participantes",
      "sheetId": 200200006,
      "columns": [
        "ID vínculo",
        "ID contribución canónica",
        "ID investigador Empiria",
        "Rol",
        "Tipo de vínculo",
        "Vigencia desde",
        "Vigencia hasta",
        "ID origen",
        "Estado validación"
      ],
      "enums": {
        "Tipo de vínculo": [
          "Autoría",
          "Participación",
          "Membresía",
          "Responsabilidad"
        ],
        "Estado validación": [
          "Pendiente",
          "Revisado",
          "Validado",
          "Rechazado"
        ]
      }
    },
    {
      "title": "SYS - Recolecciones",
      "sheetId": 200200007,
      "columns": [
        "ID ejecución",
        "Inicio",
        "Fin",
        "Estado",
        "ID clase Classroom",
        "ID tarea Classroom",
        "Copias leídas",
        "Registros creados",
        "Registros actualizados",
        "Registros sin cambios",
        "Registros con error",
        "Versión recolector"
      ],
      "enums": {
        "Estado": [
          "En proceso",
          "Completada",
          "Parcial",
          "Fallida",
          "Cancelada"
        ]
      }
    },
    {
      "title": "SYS - Errores",
      "sheetId": 200200008,
      "columns": [
        "ID error",
        "ID ejecución",
        "Fecha",
        "ID archivo copia",
        "Sección origen",
        "ID registro origen",
        "Código",
        "Mensaje sin datos personales",
        "Estado resolución",
        "Fecha resolución"
      ],
      "enums": {
        "Estado resolución": [
          "Pendiente",
          "Resuelto",
          "Descartado"
        ]
      }
    },
    {
      "title": "SYS - Secciones asignadas",
      "sheetId": 200200010,
      "columns": [
        "ID clase Classroom",
        "ID tarea Classroom",
        "ID plantilla de tarea",
        "Versión esquema",
        "Sección captura",
        "Tipo de sección"
      ],
      "enums": {
        "Tipo de sección": [
          "Principal",
          "Auxiliar"
        ]
      }
    },
    {
      "title": "SYS - Bajas",
      "sheetId": 200200011,
      "columns": [
        "ID solicitud",
        "ID origen",
        "ID investigador solicitante",
        "Motivo",
        "Estado",
        "Fecha solicitud",
        "Operador resolución",
        "Fecha resolución",
        "Resolución"
      ],
      "enums": {
        "Estado": [
          "Pendiente",
          "Aprobada",
          "Rechazada"
        ]
      }
    }
  ]
};

var COLUMNAS_TECNICAS_INICIO_ = ['ID registro origen', 'ID contribución canónica', 'ID registro padre origen'];
var COLUMNAS_TECNICAS_FIN_ = ['Fecha académica adicional', 'Ciclo de contribución', 'Moneda'];
var TIPOS_COLUMNA_ESQUEMA_ = ['texto', 'numero', 'fecha', 'url', 'correo'];
var LIMITE_TEXTO_ESQUEMA_ = 200000;

// Esquema v4 -> secciones con columnas completas (técnicas + negocio), con la misma forma
// que consumían InstanciaEstructura.gs y Registro*.gs. `atributos` va alineado con `columnas`
// (null en las técnicas). Función pura: no lee Drive ni caché.
function expandirEsquema_(esquema) {
  var captura = esquema.tablas.map(function(t) {
    var negocio = t.columnas.map(function(c) {
      return { nombre: c.nombre, tipo: c.tipo || 'texto', obligatoria: c.obligatoria === true, oculta: c.oculta === true, catalogo: c.catalogo || null };
    });
    var columnas = COLUMNAS_TECNICAS_INICIO_.concat(negocio.map(function(c) { return c.nombre; }), COLUMNAS_TECNICAS_FIN_);
    var atributos = COLUMNAS_TECNICAS_INICIO_.map(function() { return null; }).concat(negocio, COLUMNAS_TECNICAS_FIN_.map(function() { return null; }));
    return { hoja: t.captura, filaEncabezado: 1, primeraFilaDatos: 2, destino: t.destino, columnas: columnas, columnasTecnicasOcultas: [1, 2, 3], atributos: atributos };
  });
  return { version: esquema.version, captura: captura, auxiliares: ESTRUCTURA_FIJA_.auxiliares, tablasSistema: ESTRUCTURA_FIJA_.tablasSistema };
}

function esquemaPredeterminadoExpandido_() {
  return expandirEsquema_(ESQUEMA_PREDETERMINADO_);
}

// Parseo de texto con límite. Devuelve { objeto, errores }.
function analizarTextoEsquema_(texto) {
  if (typeof texto !== 'string') return { objeto: null, errores: ['El esquema debe ser un texto JSON'] };
  if (texto.length > LIMITE_TEXTO_ESQUEMA_) return { objeto: null, errores: ['El esquema supera los ' + LIMITE_TEXTO_ESQUEMA_ + ' caracteres'] };
  try { return { objeto: JSON.parse(texto), errores: [] }; }
  catch (e) { return { objeto: null, errores: ['JSON ilegible: ' + e.message] }; }
}

// Texto -> { errores, avisos, objeto }. `objeto` solo si no hay errores.
function validarTextoEsquema_(texto, idsCatalogos, esquemaAnterior) {
  var analisis = analizarTextoEsquema_(texto);
  if (analisis.errores.length) return { errores: analisis.errores, avisos: [], objeto: null };
  var r = validarEsquema_(analisis.objeto, idsCatalogos, esquemaAnterior);
  return { errores: r.errores, avisos: r.avisos, objeto: r.errores.length ? null : analisis.objeto };
}

function esObjetoEsquema_(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function clavesDesconocidasEsquema_(objeto, permitidas, donde, errores) {
  Object.keys(objeto).forEach(function(k) {
    if (permitidas.indexOf(k) === -1) errores.push(donde + ': clave desconocida «' + k + '»');
  });
}

// Validador puro. idsCatalogos: IDs de catálogo con al menos una fila en CFG - Catálogos.
// esquemaAnterior (v4 válido o null) solo sirve para los avisos de columnas quitadas o renombradas.
function validarEsquema_(objeto, idsCatalogos, esquemaAnterior) {
  var errores = [], avisos = [];
  if (!esObjetoEsquema_(objeto)) return { errores: ['El esquema debe ser un objeto JSON'], avisos: avisos };
  clavesDesconocidasEsquema_(objeto, ['version', 'tablas'], 'Esquema', errores);
  if (typeof objeto.version !== 'number' || objeto.version % 1 !== 0 || objeto.version < 4) errores.push('Esquema: «version» debe ser un entero mayor o igual que 4');
  if (!Array.isArray(objeto.tablas) || !objeto.tablas.length) {
    errores.push('Esquema: «tablas» debe ser una lista con al menos una tabla');
    return { errores: errores, avisos: avisos };
  }
  var tecnicas = COLUMNAS_TECNICAS_INICIO_.concat(COLUMNAS_TECNICAS_FIN_, ['ID'], COLUMNAS_META_DESTINO_);
  var capturas = {}, destinos = {}, destinoDe = {};
  objeto.tablas.forEach(function(t, i) {
    var donde = 'Tabla ' + (i + 1);
    if (!esObjetoEsquema_(t)) { errores.push(donde + ': debe ser un objeto'); return; }
    if (typeof t.captura === 'string') donde += ' (' + t.captura + ')';
    clavesDesconocidasEsquema_(t, ['captura', 'destino', 'columnas'], donde, errores);
    if (typeof t.captura !== 'string' || t.captura.indexOf('R - ') !== 0) errores.push(donde + ': «captura» debe ser un texto con el prefijo «R - »');
    else {
      if (t.captura.length > 90) errores.push(donde + ': «captura» supera los 90 caracteres');
      if (t.captura === 'R - Participantes' || t.captura === 'R - Actividades') errores.push(donde + ': «' + t.captura + '» es un nombre reservado');
      if (capturas[t.captura]) errores.push(donde + ': la pestaña «' + t.captura + '» está repetida');
      capturas[t.captura] = true;
    }
    if (typeof t.destino !== 'string' || t.destino.indexOf('DB - ') !== 0) errores.push(donde + ': «destino» debe ser un texto con el prefijo «DB - »');
    else {
      if (t.destino.length > 90) errores.push(donde + ': «destino» supera los 90 caracteres');
      if (destinos[t.destino]) errores.push(donde + ': la pestaña «' + t.destino + '» está repetida');
      destinos[t.destino] = true;
      if (typeof t.captura === 'string') destinoDe[t.captura] = t.destino;
    }
    if (!Array.isArray(t.columnas) || !t.columnas.length) { errores.push(donde + ': la tabla no tiene columnas'); return; }
    var nombres = {};
    t.columnas.forEach(function(c, j) {
      var en = donde + ', columna ' + (j + 1);
      if (!esObjetoEsquema_(c)) { errores.push(en + ': debe ser un objeto'); return; }
      if (typeof c.nombre === 'string' && c.nombre.trim()) en += ' (' + c.nombre + ')';
      clavesDesconocidasEsquema_(c, ['nombre', 'tipo', 'obligatoria', 'oculta', 'catalogo'], en, errores);
      if (typeof c.nombre !== 'string' || !c.nombre.trim()) errores.push(en + ': falta el nombre');
      else {
        if (c.nombre.length > 100) errores.push(en + ': el nombre supera los 100 caracteres');
        if (/^[=+@-]/.test(c.nombre)) errores.push(en + ': el nombre no puede empezar por = + - @ (Sheets lo tomaría como fórmula)');
        if (nombres[c.nombre]) errores.push(en + ': el nombre está repetido en la tabla');
        nombres[c.nombre] = true;
        if (tecnicas.indexOf(c.nombre) !== -1) errores.push(en + ': «' + c.nombre + '» es una columna técnica reservada');
      }
      if (c.tipo !== undefined && TIPOS_COLUMNA_ESQUEMA_.indexOf(c.tipo) === -1) errores.push(en + ': tipo desconocido «' + c.tipo + '» (usa ' + TIPOS_COLUMNA_ESQUEMA_.join(', ') + ')');
      ['obligatoria', 'oculta'].forEach(function(k) {
        if (c[k] !== undefined && typeof c[k] !== 'boolean') errores.push(en + ': «' + k + '» debe ser true o false');
      });
      if (c.catalogo !== undefined && (typeof c.catalogo !== 'string' || (idsCatalogos || []).indexOf(c.catalogo) === -1)) errores.push(en + ': el catálogo «' + c.catalogo + '» no existe en CFG - Catálogos');
    });
  });
  [['R - Reg. Investigador', 'DB - Reg. Investigador'], ['R - Base', 'DB - Base']].forEach(function(p) {
    if (!capturas[p[0]]) errores.push('Falta la tabla obligatoria «' + p[0] + '»');
    else if (destinoDe[p[0]] !== p[1]) errores.push('La tabla «' + p[0] + '» debe tener el destino «' + p[1] + '»');
  });
  if (esquemaAnterior && Array.isArray(esquemaAnterior.tablas) && !errores.length) {
    var nuevas = {};
    objeto.tablas.forEach(function(t) { nuevas[t.destino] = t.columnas.map(function(c) { return c.nombre; }); });
    esquemaAnterior.tablas.forEach(function(t) {
      if (!nuevas[t.destino]) return;
      t.columnas.forEach(function(c) {
        if (nuevas[t.destino].indexOf(c.nombre) === -1) avisos.push('Tabla ' + t.destino + ': la columna «' + c.nombre + '» ya no está en el esquema. Sus datos en el ciclo quedan bajo ese nombre (huérfana), no se trasladan a otra columna y Reportes mostrará ese campo vacío. Renombrar equivale a quitar y añadir.');
      });
    });
  }
  return { errores: errores, avisos: avisos };
}
