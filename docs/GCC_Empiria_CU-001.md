# CU-001: Gestionar ciclos académicos y clases

## 1. Datos generales del caso de uso

### 1.1 Breve descripción

Este caso de uso describe cómo el Director de Investigación consulta los ciclos académicos de la instancia, cierra el ciclo activo y abre el siguiente. También describe cómo vincula al ciclo las clases de Google Classroom que recibirán las actividades de seguimiento. El ciclo cerrado se conserva para consulta.

### 1.2 Actores del caso de uso

| ACTOR | DESCRIPCIÓN |
| :---- | :---- |
| Director de Investigación | Consulta, cierra y abre ciclos; vincula y desvincula clases de Google Classroom. |
| Sistema | Plataforma web Empiria que valida los datos, registra los ciclos y clases, crea los archivos del ciclo nuevo y consulta Google Classroom. |

### 1.3 Precondiciones

| PRECONDICIÓN |
| :---- |
| 1\. La instancia está configurada y es válida (CU-000). |
| 2\. La cuenta tiene el rol «director» y permiso de edición sobre la carpeta de la instancia. |
| 3\. Para vincular una clase, la cuenta es profesora de esa clase en Google Classroom y la clase está activa. |

### 1.4 Glosario de términos

| TÉRMINO | DESCRIPCIÓN |
| :---- | :---- |
| Ciclo académico | Periodo identificado por año y semestre (por ejemplo, 2026-II). |
| Ciclo activo | Único ciclo que recibe tareas y registros. Su estado es «ACTIVO». |
| Ciclo cerrado | Ciclo finalizado. Se consulta, pero no admite cambios. Su estado es «CERRADO». |
| Ciclo seleccionado | Ciclo elegido en el selector de la cabecera. Por defecto es el activo. |
| Clase vinculada | Clase de Google Classroom asociada al ciclo. Un ciclo puede tener varias. |

### 1.5 Servicios externos

- **Google Drive y Google Sheets:** archivos y registros de cada ciclo.
- **Google Classroom API:** cursos, profesores y estudiantes.

### 1.6 Alcance del caso de uso

Incluye la consulta, el cierre y la apertura de ciclos, y la vinculación de clases. El primer ciclo se abre en **CU-000**; la publicación de tareas corresponde a **CU-002**.

## 2. Flujo de eventos

### 2.1 Flujo básico: cerrar el ciclo y abrir el siguiente

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. Selecciona «Ciclo» en el menú de navegación. |  |
|  | 2\. Presenta los ciclos de la instancia, del más reciente al más antiguo, con su estado, sus fechas y el enlace a su carpeta. |
| 3\. Pulsa «Cerrar y abrir el siguiente» en el ciclo activo. |  |
|  | 4\. Consulta las tareas publicadas del ciclo y sus entregas en Google Classroom. |
|  | 5\. Muestra el diálogo de cierre: advierte que el cierre corta la recolección y lista cada tarea con sus entregas «sin recolectar» y «sin entregar». |
| 6\. Ingresa el ID del ciclo nuevo, la fecha de inicio y la fecha de fin. |  |
| 7\. Pulsa «Cerrar y abrir». |  |
|  | 8\. Valida el formato del ciclo y las fechas, y que el ciclo nuevo sea posterior a los existentes. |
|  | 9\. Cancela las operaciones sin publicar y marca el ciclo actual como «CERRADO» con su fecha de cierre. |
|  | 10\. Crea la carpeta y los archivos del ciclo nuevo y lo registra como «ACTIVO». |
|  | 11\. Recarga la vista Ciclo con el ciclo nuevo seleccionado. |
|  | 12\. El caso de uso termina exitosamente. |

### 2.2 Flujos alternativos

#### FA-001: Vincular una clase de Google Classroom

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. Selecciona «Clases» en el menú de navegación. |  |
|  | 2\. Presenta las clases vinculadas al ciclo seleccionado. |
| 3\. Pulsa «Vincular una clase de Classroom». |  |
|  | 4\. Presenta los cursos activos de Google Classroom en los que la cuenta es profesora y señala los ya vinculados. |
| 5\. Pulsa «Vincular» en un curso. |  |
|  | 6\. Comprueba que la cuenta es profesora y que la clase está activa, y la registra como «Vinculada» en el ciclo. |
|  | 7\. Actualiza la lista de clases. El caso de uso termina exitosamente. |

#### FA-002: Consultar los estudiantes de una clase

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. En la vista Clases, pulsa «Estudiantes» en una clase vinculada. |  |
|  | 2\. Lee de Google Classroom los estudiantes y muestra su nombre y correo. Si no hay ninguno, muestra «Esta clase no tiene estudiantes.». |

#### FA-003: Desvincular una clase

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. En la vista Clases, pulsa «Desvincular». |  |
|  | 2\. Comprueba que la clase no tenga tareas publicadas en el ciclo y la marca como «Desvinculada». |

#### FA-004: La clase tiene tareas publicadas

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 2 de FA-003 detecta tareas publicadas y muestra «la clase tiene tareas publicadas en este ciclo; no se puede desvincular.». |
|  | 2\. La clase permanece vinculada. |

#### FA-005: Consultar otro ciclo

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. Elige otro ciclo en el selector de la cabecera. |  |
|  | 2\. Recarga la vista con la información de ese ciclo. Si está cerrado, la presenta en modo de solo consulta. |

#### FA-006: Cancelar el cierre

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. En los pasos 5 a 7 del Flujo Básico, pulsa «Cancelar». |  |
|  | 2\. Cierra el diálogo sin modificar los ciclos. |

#### FA-007: Datos del ciclo nuevo inválidos

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 8 del Flujo Básico detecta un formato incorrecto, una fecha de fin no posterior a la de inicio, un ciclo ya existente, un ciclo anterior al más reciente o una fecha de inicio anterior al fin del ciclo más reciente. |
|  | 2\. Muestra el motivo en el diálogo y no cierra el ciclo actual. El flujo regresa al paso 6 del Flujo Básico. |

#### FA-008: No se pueden consultar las entregas

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 4 del Flujo Básico, Google Classroom no responde para alguna tarea. |
|  | 2\. Muestra «(entregas sin recolectar: sin consultar)» junto a esa tarea. El flujo continúa en el paso 5 del Flujo Básico. |

#### FA-009: La apertura del ciclo se interrumpe

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 10 del Flujo Básico falla la creación de algún archivo, con el ciclo anterior ya cerrado, e informa del fallo. |
| 2\. Abre la página de Configuración de la instancia, pulsa «Comprobar» y después «Generar lo que falta», o abre el ciclo si aún no está registrado. |  |
|  | 3\. Completa el ciclo como se describe en CU-000. |

#### FA-010: Sin permiso en la clase o sin cursos

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En FA-001, FA-002 o FA-003 detecta que la cuenta no es profesora y muestra «no eres profesor de esta clase en Classroom», o que no hay cursos activos y muestra «No eres profesor de ningún curso activo en Classroom.». |
|  | 2\. No realiza cambios. |

#### FA-011: Google Classroom no está disponible

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. Recibe de Google Classroom un error de servicio, permiso o cuota y muestra el mensaje correspondiente. |
| 2\. Vuelve a intentar la operación más tarde. |  |

#### FA-012: El ciclo seleccionado está cerrado

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. Intenta vincular o desvincular una clase en un ciclo cerrado. |  |
|  | 2\. Rechaza la operación con «ciclo cerrado» y no realiza cambios. |

## 3. Reglas de negocio y criterios de aceptación

| ID | Regla / criterio verificable |
| :---- | :---- |
| RN-001-01 | Solo un ciclo puede estar «ACTIVO» a la vez. |
| RN-001-02 | El ciclo nuevo es posterior a todos los existentes y no empieza antes del fin del más reciente. |
| RN-001-03 | Un ciclo cerrado no admite tareas, recolecciones, plantillas ni cambios de clases. |
| RN-001-04 | Cerrar un ciclo no modifica Google Classroom ni borra archivos. |
| RN-001-05 | Los datos del ciclo nuevo se validan antes de cerrar el ciclo actual. |
| RN-001-06 | Solo se vinculan clases activas en las que la cuenta es profesora. |
| RN-001-07 | No se desvincula una clase con tareas publicadas en el ciclo. |
| RN-001-08 | Los estudiantes se leen de Google Classroom en el momento de la consulta. |

## 4. Especificación de interfaz y datos

| Elemento | Descripción y regla |
| :---- | :---- |
| Vista Ciclo | Lista de ciclos con nombre, estado, fechas, «Abrir carpeta» y, en el activo, «Cerrar y abrir el siguiente». |
| ID del ciclo nuevo | Obligatorio; formato AAAA-I o AAAA-II. |
| Fechas de inicio y fin | Obligatorias; la de fin es posterior a la de inicio. |
| Vista Clases | Clases vinculadas con nombre, sección, «Abrir en Classroom», «Estudiantes» y «Desvincular». |
| SYS - Ciclos | ID, nombre, estado, fechas de inicio, fin, apertura y cierre, e identificadores de la carpeta y los archivos del ciclo. |
| SYS - Clases | ID de la clase, nombre, sección, enlace, estado y fecha de vínculo. |

## 5. Postcondiciones

- **Cierre y apertura:** el ciclo anterior queda «CERRADO» y consultable; el nuevo queda «ACTIVO» con sus archivos creados.
- **Vinculación:** la clase queda disponible para publicar tareas en el ciclo.
- **Fallo de validación o cancelación:** los ciclos y las clases no cambian.
