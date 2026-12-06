// Generado por `npm run build:esquema` desde esquema/predeterminado.json. No editar a mano.
var ESQUEMA_PREDETERMINADO_ = {
  "version": 4,
  "tablas": [
    {
      "captura": "R - Reg. Investigador",
      "destino": "DB - Reg. Investigador",
      "columnas": [
        {
          "nombre": "Código RENACYT",
          "obligatoria": true
        },
        {
          "nombre": "DNI",
          "obligatoria": true
        },
        {
          "nombre": "Apellidos",
          "obligatoria": true
        },
        {
          "nombre": "Nombres",
          "obligatoria": true
        },
        {
          "nombre": "Celular"
        },
        {
          "nombre": "Correo",
          "tipo": "correo",
          "obligatoria": true
        },
        {
          "nombre": "Disponibilidad lunes"
        },
        {
          "nombre": "Disponibilidad martes"
        },
        {
          "nombre": "Disponibilidad miércoles"
        },
        {
          "nombre": "Disponibilidad jueves"
        },
        {
          "nombre": "Disponibilidad viernes"
        },
        {
          "nombre": "Tipo de dedicación",
          "catalogo": "dedicaciones"
        },
        {
          "nombre": "Categoría",
          "catalogo": "categoriasDocente"
        },
        {
          "nombre": "Carrera profesional",
          "catalogo": "carreras"
        },
        {
          "nombre": "Línea de investigación 1",
          "catalogo": "lineasInvestigacion"
        },
        {
          "nombre": "Línea de investigación 2",
          "catalogo": "lineasInvestigacion"
        },
        {
          "nombre": "Línea de investigación 3",
          "catalogo": "lineasInvestigacion"
        },
        {
          "nombre": "Grupo y nivel RENACYT"
        },
        {
          "nombre": "Nivel clasificación RENACYT",
          "catalogo": "nivelesRenacyt"
        },
        {
          "nombre": "CTIVITAE",
          "tipo": "url"
        }
      ]
    },
    {
      "captura": "R - Eventos académicos",
      "destino": "DB - Eventos académicos",
      "columnas": [
        {
          "nombre": "NOMBRE DEL EVENTO",
          "obligatoria": true
        },
        {
          "nombre": "TIPO DE EVENTO"
        },
        {
          "nombre": "MODALIDAD"
        },
        {
          "nombre": "ESTADO"
        },
        {
          "nombre": "PAÍS"
        },
        {
          "nombre": "CIUDAD"
        },
        {
          "nombre": "FECHA",
          "tipo": "fecha"
        },
        {
          "nombre": "ROL"
        },
        {
          "nombre": "LINK EVENTO",
          "tipo": "url"
        },
        {
          "nombre": "LINK EVIDENCIA IMAGEN",
          "tipo": "url"
        },
        {
          "nombre": "LINK EVIDENCIA DOCUMENTO",
          "tipo": "url"
        }
      ]
    },
    {
      "captura": "R - Conferencia",
      "destino": "DB - Conferencia",
      "columnas": [
        {
          "nombre": "TÍTULO DEL ARTÍCULO",
          "obligatoria": true
        },
        {
          "nombre": "NOMBRE DEL EVENTO"
        },
        {
          "nombre": "LINEA DE INVESTIGACIÓN"
        },
        {
          "nombre": "INDEXACIÓN"
        },
        {
          "nombre": "H-INDEX",
          "tipo": "numero"
        },
        {
          "nombre": "RANKING"
        },
        {
          "nombre": "PAÍS"
        },
        {
          "nombre": "CIUDAD"
        },
        {
          "nombre": "FECHA DE PUBLICACIÓN",
          "tipo": "fecha"
        },
        {
          "nombre": "LINK EVENTO",
          "tipo": "url"
        },
        {
          "nombre": "ESTADO"
        },
        {
          "nombre": "LINK EVIDENCIA IMAGEN",
          "tipo": "url"
        },
        {
          "nombre": "LINK EVIDENCIA DOCUMENTO",
          "tipo": "url"
        },
        {
          "nombre": "LINK VIDEO (enlace original en encabezado)",
          "tipo": "url"
        },
        {
          "nombre": "CONTACTOS (NOMBRE, INSTITUCIÓN, CORREO)"
        }
      ]
    },
    {
      "captura": "R - Journal",
      "destino": "DB - Journal",
      "columnas": [
        {
          "nombre": "TÍTULO DEL ARTÍCULO",
          "obligatoria": true
        },
        {
          "nombre": "NOMBRE DEL JOURNAL/REVISTAS"
        },
        {
          "nombre": "LINEA DE INVESTIGACIÓN"
        },
        {
          "nombre": "INDEXACIÓN"
        },
        {
          "nombre": "H-INDEX",
          "tipo": "numero"
        },
        {
          "nombre": "CUARTIL"
        },
        {
          "nombre": "JIF - Journal Impact Factor",
          "tipo": "numero"
        },
        {
          "nombre": "JCI - Journla Citation Indicator",
          "tipo": "numero"
        },
        {
          "nombre": "PAÍS"
        },
        {
          "nombre": "CIUDAD"
        },
        {
          "nombre": "FECHA DE PUBLICACIÓN",
          "tipo": "fecha"
        },
        {
          "nombre": "LINK JOURNAL/REVISTA",
          "tipo": "url"
        },
        {
          "nombre": "ESTADO"
        },
        {
          "nombre": "LINK EVIDENCIA IMAGEN",
          "tipo": "url"
        },
        {
          "nombre": "LINK EVIDENCIA DOCUMENTO",
          "tipo": "url"
        }
      ]
    },
    {
      "captura": "R - Revistas (editor)",
      "destino": "DB - Revistas (editor)",
      "columnas": [
        {
          "nombre": "NOMBRE DE LA REVISTA",
          "obligatoria": true
        },
        {
          "nombre": "INDEXACIÓN"
        },
        {
          "nombre": "H-INDEX",
          "tipo": "numero"
        },
        {
          "nombre": "CUARTIL"
        },
        {
          "nombre": "JIF - Journal Impact Factor",
          "tipo": "numero"
        },
        {
          "nombre": "JCI - Journla Citation Indicator",
          "tipo": "numero"
        },
        {
          "nombre": "PAÍS"
        },
        {
          "nombre": "CIUDAD"
        },
        {
          "nombre": "ESTADO"
        },
        {
          "nombre": "LINK JOURNAL/REVISTA",
          "tipo": "url"
        },
        {
          "nombre": "LINK EVIDENCIA IMAGEN",
          "tipo": "url"
        },
        {
          "nombre": "LINK EVIDENCIA DOCUMENTO",
          "tipo": "url"
        }
      ]
    },
    {
      "captura": "R - Proyectos externos",
      "destino": "DB - Proyectos externos",
      "columnas": [
        {
          "nombre": "N° proyecto",
          "obligatoria": true
        },
        {
          "nombre": "Tipo de Proyecto"
        },
        {
          "nombre": "Título del proyecto"
        },
        {
          "nombre": "Objetivo General"
        },
        {
          "nombre": "Objetivos específicos"
        },
        {
          "nombre": "Fecha de postulaciòn",
          "tipo": "fecha"
        },
        {
          "nombre": "Fecha inicio",
          "tipo": "fecha"
        },
        {
          "nombre": "Fecha fin",
          "tipo": "fecha"
        },
        {
          "nombre": "Línea de investigación"
        },
        {
          "nombre": "Área Temática ODCE"
        },
        {
          "nombre": "Programa"
        },
        {
          "nombre": "Facultad"
        },
        {
          "nombre": "Nombre investigador principal"
        },
        {
          "nombre": "Docente responsable ULASALLE"
        },
        {
          "nombre": "Recursos humanos"
        },
        {
          "nombre": "Estado del proyecto"
        },
        {
          "nombre": "Presupuesto total",
          "tipo": "numero"
        },
        {
          "nombre": "Presupuesto ejecutado",
          "tipo": "numero"
        },
        {
          "nombre": "Aportación monetaria ULASALLE"
        },
        {
          "nombre": "Entidad que financia"
        },
        {
          "nombre": "Aportación no monetaria ULASALLE"
        },
        {
          "nombre": "link del proyecto",
          "tipo": "url"
        },
        {
          "nombre": "Resultados"
        }
      ]
    },
    {
      "captura": "R - Control Proyectos externos",
      "destino": "DB - Control Proyectos externos",
      "columnas": [
        {
          "nombre": "Nº Proyecto",
          "obligatoria": true
        },
        {
          "nombre": "Título del Proyecto"
        },
        {
          "nombre": "Tipo documento"
        },
        {
          "nombre": "Título documento"
        },
        {
          "nombre": "Descripción"
        },
        {
          "nombre": "Enlace"
        }
      ]
    },
    {
      "captura": "R - Proyectos internos",
      "destino": "DB - Proyectos internos",
      "columnas": [
        {
          "nombre": "N° proyecto",
          "obligatoria": true
        },
        {
          "nombre": "Tipo de Proyecto"
        },
        {
          "nombre": "Título del proyecto"
        },
        {
          "nombre": "Objetivo General"
        },
        {
          "nombre": "Objetivos específicos"
        },
        {
          "nombre": "Fecha inicio",
          "tipo": "fecha"
        },
        {
          "nombre": "Fecha fin",
          "tipo": "fecha"
        },
        {
          "nombre": "Línea de investigación"
        },
        {
          "nombre": "Área Temática ODCE"
        },
        {
          "nombre": "Programa"
        },
        {
          "nombre": "Facultad"
        },
        {
          "nombre": "Nombre investigador principal"
        },
        {
          "nombre": "Recursos humanos"
        },
        {
          "nombre": "Estado del proyecto"
        },
        {
          "nombre": "Presupuesto total",
          "tipo": "numero"
        },
        {
          "nombre": "Presupuesto ejecutado",
          "tipo": "numero"
        },
        {
          "nombre": "link del proyecto",
          "tipo": "url"
        },
        {
          "nombre": "Resultados"
        }
      ]
    },
    {
      "captura": "R - Semilleros",
      "destino": "DB - Semilleros",
      "columnas": [
        {
          "nombre": "Nombre del semillero",
          "obligatoria": true
        },
        {
          "nombre": "Fecha de creación",
          "tipo": "fecha"
        },
        {
          "nombre": "Línea de investigación 1",
          "catalogo": "lineasInvestigacion"
        },
        {
          "nombre": "Línea de investigación 2",
          "catalogo": "lineasInvestigacion"
        },
        {
          "nombre": "Investigador responsable"
        },
        {
          "nombre": "Integrantes docentes"
        },
        {
          "nombre": "Integrantes alumnos"
        }
      ]
    },
    {
      "captura": "R - Grupo Investigación",
      "destino": "DB - Grupo Investigación",
      "columnas": [
        {
          "nombre": "Nombre del grupo de investigación",
          "obligatoria": true
        },
        {
          "nombre": "Línea de investigación 1",
          "catalogo": "lineasInvestigacion"
        },
        {
          "nombre": "Línea de investigación 2",
          "catalogo": "lineasInvestigacion"
        },
        {
          "nombre": "Investigador responsable"
        },
        {
          "nombre": "Integrantes docentes"
        },
        {
          "nombre": "Integrantes alumnos"
        }
      ]
    },
    {
      "captura": "R - Otras publicaciones",
      "destino": "DB - Otras publicaciones",
      "columnas": [
        {
          "nombre": "Título publicación",
          "obligatoria": true
        },
        {
          "nombre": "Tipo"
        },
        {
          "nombre": "Link de evidencia",
          "tipo": "url"
        },
        {
          "nombre": "Estado"
        },
        {
          "nombre": "Rol"
        },
        {
          "nombre": "Editorial"
        }
      ]
    },
    {
      "captura": "R - Base",
      "destino": "DB - Base",
      "columnas": [
        {
          "nombre": "Tipo de catálogo",
          "obligatoria": true
        },
        {
          "nombre": "Valor"
        }
      ]
    }
  ]
};
