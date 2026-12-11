# CU-003: Administrar plantillas base

## 1. Datos generales del caso de uso

### 1.1 Breve descripción

Este caso de uso describe cómo el Director de Investigación consulta y crea las plantillas base del ciclo académico. Una plantilla es un libro de Google Sheets con las hojas que los investigadores completarán. El ciclo dispone siempre de su libro Empiria_Registro como plantilla base, y el Director puede crear copias para adaptarlas.

### 1.2 Actores del caso de uso

| ACTOR | DESCRIPCIÓN |
| :---- | :---- |
| Director de Investigación | Consulta, filtra, crea y abre plantillas. |
| Sistema | Plataforma web Empiria que lee las plantillas de Google Drive, determina su estado y crea las copias. |

### 1.3 Precondiciones

| PRECONDICIÓN |
| :---- |
| 1\. La instancia es válida y tiene un ciclo seleccionado (CU-000 y CU-001). |
| 2\. La cuenta tiene el rol «director». |
| 3\. Para crear una plantilla, el ciclo está activo y la cuenta puede editar la carpeta de la instancia. |

### 1.4 Glosario de términos

| TÉRMINO | DESCRIPCIÓN |
| :---- | :---- |
| Plantilla base | Libro de Google Sheets que se adjunta a las actividades de seguimiento. |
| Empiria_Registro | Libro creado con el ciclo a partir del esquema de la instancia. Encabeza la lista de plantillas. Se regenera al reparar la instancia o cambiar el esquema; para adaptar una plantilla se crea una copia. |
| Hoja de captura | Hoja «R - …» definida en el esquema, que el investigador completa. «R - Base» no se asigna a tareas ni cuenta como hoja de captura. |
| Disponible | Plantilla con hojas de captura y sin tareas publicadas. |
| En uso | Plantilla con al menos una tarea publicada en el ciclo. |
| No publicable | Archivo sin ninguna hoja de captura del esquema; no se puede asignar. |

### 1.5 Servicios externos

- **Google Drive:** carpeta Plantillas del ciclo.
- **Google Sheets:** contenido de las plantillas.

### 1.6 Alcance del caso de uso

Incluye la consulta, el filtrado, la creación y la apertura de plantillas. El contenido se edita en Google Sheets. La asignación a una actividad corresponde a **CU-002** y el esquema de columnas, a **CU-000**.

## 2. Flujo de eventos

### 2.1 Flujo básico: crear una plantilla

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. Selecciona «Plantillas» en el menú de navegación. |  |
|  | 2\. Lee Empiria_Registro y los libros de la carpeta Plantillas del ciclo. |
|  | 3\. Presenta cada plantilla con su nombre, fecha, número de hojas, estado y enlace «Abrir en Sheets». |
| 4\. Pulsa «Nueva plantilla». |  |
|  | 5\. Presenta el formulario con el nombre y la descripción opcional. |
| 6\. Ingresa los datos y pulsa «Crear y abrir». |  |
|  | 7\. Valida que el nombre esté completo y no se repita en el ciclo. |
|  | 8\. Copia Empiria_Registro, con todas sus hojas, en la carpeta Plantillas. |
|  | 9\. Abre la plantilla en una pestaña nueva de Google Sheets y actualiza la lista. |
| 10\. Edita la plantilla en Google Sheets. |  |
|  | 11\. El caso de uso termina exitosamente. |

### 2.2 Flujos alternativos

#### FA-001: Filtrar las plantillas

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. En el paso 4 del Flujo Básico, pulsa «Todas», «Disponibles» o «En uso». |  |
|  | 2\. Muestra solo las plantillas con ese estado. Si no hay ninguna, muestra «No hay plantillas». |

#### FA-002: Abrir una plantilla o la carpeta

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. En el paso 4 del Flujo Básico, pulsa «Abrir en Sheets» o «Abrir carpeta en Drive». |  |
|  | 2\. Abre el recurso en otra pestaña. |

#### FA-003: Añadir un libro desde Google Drive

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. Coloca un libro de Google Sheets en la carpeta Plantillas del ciclo. |  |
|  | 2\. Al cargar la vista, lo incluye en la lista. Si no tiene hojas de captura, lo marca como «No publicable». |

#### FA-004: Nombre vacío o repetido

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 7 del Flujo Básico muestra «El nombre es obligatorio.» o «Ya existe una plantilla con ese nombre.» y señala el campo. |
| 2\. Corrige el nombre. El flujo regresa al paso 6 del Flujo Básico. |  |

#### FA-005: Cancelar la creación

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. En el paso 6 del Flujo Básico, pulsa «Cancelar». |  |
|  | 2\. Cierra el formulario sin crear la plantilla. |

#### FA-006: Algún archivo no se puede abrir

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 2 del Flujo Básico no puede abrir algún archivo. |
|  | 2\. Muestra las demás plantillas y avisa cuántos archivos no se pudieron abrir. |

#### FA-007: No se pueden cargar las plantillas

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 2 del Flujo Básico falla la consulta a Google Drive, o la carpeta supera el máximo de plantillas configurado (inicialmente 50), y muestra el motivo. |
| 2\. Corrige la causa y pulsa «Reintentar plantillas». El flujo regresa al paso 2 del Flujo Básico. |  |

#### FA-008: El ciclo está cerrado o la cuenta no puede editar

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 8 del Flujo Básico rechaza la creación e informa el motivo. |
|  | 2\. No crea ningún archivo. El caso de uso termina. |

## 3. Reglas de negocio y criterios de aceptación

| ID | Regla / criterio verificable |
| :---- | :---- |
| RN-003-01 | El nombre es obligatorio, de hasta 100 caracteres, y no se repite en el ciclo sin distinguir mayúsculas. |
| RN-003-02 | Una plantilla nueva es una copia de Empiria_Registro del ciclo, con todas sus hojas. |
| RN-003-03 | Empiria_Registro está siempre disponible como plantilla base del ciclo. |
| RN-003-04 | Solo se puede asignar una plantilla con al menos una hoja de captura del esquema. |
| RN-003-05 | El estado «En uso» se obtiene de las tareas publicadas. |
| RN-003-06 | Las plantillas pertenecen a su ciclo; no se crean en ciclos cerrados. |
| RN-003-07 | La plantilla original no se entrega a los estudiantes: cada tarea usa una copia propia. |

## 4. Especificación de interfaz y datos

| Elemento | Descripción y regla |
| :---- | :---- |
| Filtros | «Todas», «Disponibles» y «En uso». |
| Tarjeta de plantilla | Nombre, fecha o «Registro del ciclo», número de hojas, estado, ciclo en que se usa y «Abrir en Sheets». |
| Nombre | Obligatorio; hasta 100 caracteres. |
| Descripción | Opcional; hasta 1000 caracteres. Se guarda como descripción del archivo en Drive. |
| Nueva plantilla | Botones «Crear y abrir» y «Cancelar». |
| Abrir carpeta en Drive | Enlace a la carpeta Plantillas. |

## 5. Postcondiciones

- **Éxito:** la plantilla queda en la carpeta Plantillas del ciclo y disponible para nuevas actividades.
- **Cancelación o fallo:** no se crea ninguna plantilla y las existentes no cambian.
