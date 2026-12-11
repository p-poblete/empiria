# CU-002: Generar actividad de seguimiento

## 1. Datos generales del caso de uso

### 1.1 Breve descripción

Este caso de uso describe cómo el Director de Investigación publica una actividad de seguimiento en Google Classroom para los investigadores del ciclo académico activo. El Director selecciona el módulo Tareas, completa el formulario con la clase, los datos de la actividad y la plantilla base, y publica la tarea. El sistema valida los datos, prepara una copia de la plantilla con las hojas elegidas, crea la tarea para que cada estudiante reciba su propia copia y registra la publicación en la base de datos del ciclo. También permite cancelar una tarea ya publicada.

### 1.2 Actores del caso de uso

| ACTOR | DESCRIPCIÓN |
| :---- | :---- |
| Director de Investigación | Accede a Empiria con su cuenta institucional, configura la actividad, la publica y, si es necesario, la cancela. |
| Sistema | Plataforma web Empiria (HTML + Google Apps Script) que valida los datos, controla la concurrencia, crea la tarea en Google Classroom, la registra y muestra los resultados. |

### 1.3 Precondiciones

| PRECONDICIÓN |
| :---- |
| 1\. La instancia es válida y tiene un ciclo «ACTIVO» (CU-000 y CU-001). |
| 2\. La cuenta tiene el rol «director» y permiso de edición sobre la carpeta de la instancia. |
| 3\. El ciclo tiene al menos una clase de Google Classroom vinculada, en la que la cuenta es profesora (CU-001). |
| 4\. La clase tiene al menos un estudiante. |
| 5\. Existe al menos una plantilla publicable en el ciclo (CU-003). |

### 1.4 Glosario de términos

| TÉRMINO | DESCRIPCIÓN |
| :---- | :---- |
| Ciclo activo | Ciclo académico vigente; es el único en el que se publican actividades. |
| Ciclo seleccionado | Ciclo elegido en el selector de la cabecera. Por defecto es el activo. |
| Plantilla base | Libro de Google Sheets que sirve de modelo para que cada investigador complete su información. |
| Actividad de seguimiento | Tarea de Google Classroom con la plantilla adjunta. |
| Copia individualizada | Copia de la plantilla que Google Classroom crea para cada estudiante. |
| Rango de hojas | Hojas de la plantilla, desde una inicial hasta una final, que se incluyen en la tarea. Solo se asignan las hojas de captura («R - …»). |
| Identificador de operación | Código de cada intento de publicación. Reenviar la misma operación no crea otra tarea. |
| Control de concurrencia | Bloqueo que impide ejecutar a la vez dos operaciones de publicación o cancelación. |
| Base de datos del ciclo | Libro de Google Sheets del ciclo. La pestaña «SYS - Tareas» registra las tareas publicadas. |

### 1.5 Referencias externas

- **Google Classroom API:** creación y eliminación de tareas y consulta de estudiantes y entregas.
- **Google Drive y Google Sheets:** plantillas, copias y base de datos del ciclo.
- **Google Apps Script:** plataforma de ejecución de la aplicación web.

### 1.6 Alcance del caso de uso

Incluye la publicación y la cancelación de actividades. Quedan fuera:

- La configuración de la instancia y el acceso. Corresponden a **CU-000**.
- La gestión de ciclos y clases. Corresponde a **CU-001**.
- La administración de plantillas base. Corresponde a **CU-003**.
- La recolección de entregas. Corresponde a **CU-004**.
- Los reportes. Corresponden a **CU-005**.

## 2. Flujo de eventos

### 2.1 Flujo básico

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. Accede a la instancia de Empiria con su cuenta de Google. |  |
|  | 2\. Comprueba el rol de la cuenta, valida la instancia y presenta Inicio con el ciclo activo seleccionado. |
| 3\. Selecciona «Tareas» en el menú de navegación. |  |
|  | 4\. Carga las plantillas, las clases vinculadas y las tareas publicadas, y presenta el botón «Asignar tarea». |
| 5\. Pulsa «Asignar tarea». |  |
|  | 6\. Valida que el ciclo seleccionado no esté cerrado. |
|  | 7\. Valida que el ciclo tenga al menos una clase vinculada. |
|  | 8\. Valida que exista al menos una plantilla disponible para el ciclo. |
|  | 9\. Presenta el formulario: ciclo (solo lectura), clase, título, fecha, instrucciones, hora, plantilla y rango de hojas. |
| 10\. Elige la clase de Google Classroom. |  |
| 11\. Ingresa el título y las instrucciones. |  |
| 12\. Selecciona la fecha y la hora de entrega. |  |
| 13\. Selecciona la plantilla base y escribe el nombre de la hoja inicial y de la hoja final. |  |
| 14\. Pulsa «Crear tarea». |  |
|  | 15\. Valida que el título y las instrucciones estén completos. |
|  | 16\. Valida que la fecha y hora de entrega sean futuras y no excedan el fin del ciclo, y que se haya elegido una plantilla. |
|  | 17\. Valida que el rango de hojas sea coherente con la plantilla y que se haya elegido una clase. |
|  | 18\. Valida que no exista en el ciclo una tarea publicada con el mismo título en la clase elegida. |
|  | 19\. Verifica que no haya otra publicación en curso en la sesión, deshabilita «Crear tarea» y muestra el progreso. |
|  | 20\. Comprueba en el servidor los datos, que la cuenta es profesora de la clase y que la clase tiene estudiantes. |
|  | 21\. Prepara una copia de la plantilla con las hojas elegidas, sus listas desplegables y sus validaciones. |
|  | 22\. Crea y publica la tarea en Google Classroom, con una copia de la plantilla por estudiante. |
|  | 23\. Registra los estudiantes, sus asignaciones y la tarea, con estado «Completado», en la base de datos del ciclo. |
|  | 24\. Muestra el mensaje «¡Actividad publicada!» con el título y el identificador de la tarea. |
| 25\. Pulsa «Aceptar». |  |
|  | 26\. Limpia y oculta el formulario y muestra la tarea en «Tareas publicadas». |
|  | 27\. El caso de uso termina exitosamente. |

### 2.2 Flujos alternativos

#### FA-001: La cuenta no tiene acceso

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 2 del Flujo Básico detecta que la cuenta no tiene rol en la instancia y muestra «Acceso denegado». Si el rol es «lector», no ofrece el módulo Tareas. |
|  | 2\. El caso de uso termina sin generar la actividad. |

#### FA-002: La instancia no está disponible o no tiene ciclo activo

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 2 del Flujo Básico detecta que la instancia no es válida o no tiene un ciclo activo. |
|  | 2\. Presenta la página de Configuración con el motivo. El caso de uso continúa en CU-000. |

#### FA-003: No se pueden cargar las plantillas

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 4 del Flujo Básico falla la lectura de las plantillas y muestra el error. |
| 2\. Pulsa «Reintentar plantillas». |  |
|  | 3\. Vuelve a consultarlas. El flujo regresa al paso 4 del Flujo Básico. |

#### FA-004: El ciclo seleccionado está cerrado

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. Selecciona un ciclo cerrado y abre el módulo Tareas. |  |
|  | 2\. Presenta el módulo en modo de solo consulta, deshabilita «Asignar tarea», «Recolectar entregas» y «Cancelar tarea», y muestra «El ciclo seleccionado está cerrado. Solo puede consultar la información. Para publicar nuevas actividades, seleccione el ciclo activo.». |
|  | 3\. El caso de uso termina sin generar la actividad. |

#### FA-005: El ciclo no tiene clases vinculadas

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 7 del Flujo Básico muestra «El ciclo seleccionado no tiene una clase de Google Classroom vinculada. Vincula una en la vista Clases antes de continuar.». |
| 2\. Pulsa «Aceptar». |  |
|  | 3\. El caso de uso termina sin generar la actividad. |

#### FA-006: El ciclo no tiene plantillas disponibles

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 8 del Flujo Básico muestra «El ciclo seleccionado no tiene una plantilla base asociada. Configure una plantilla antes de continuar.». |
| 2\. Pulsa «Aceptar». |  |
|  | 3\. El caso de uso termina sin generar la actividad. |

#### FA-007: Error al preparar la plantilla

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 21 del Flujo Básico no puede copiar la plantilla y muestra «No se pudo adjuntar la plantilla base a la tarea. Verifique los permisos del archivo e intente nuevamente.». |
|  | 2\. No crea la tarea en Google Classroom y habilita «Crear tarea». El flujo regresa al paso 10 del Flujo Básico. |

#### FA-008: La clase no tiene estudiantes

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 20 del Flujo Básico muestra «la clase no tiene estudiantes». |
|  | 2\. No crea la tarea. El flujo regresa al paso 10 del Flujo Básico. |

#### FA-009: Datos del formulario incompletos o inválidos

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En los pasos 15 a 17 del Flujo Básico señala el campo y muestra el mensaje: «El título de la actividad es obligatorio.», «La descripción de la actividad es obligatoria.», «La fecha y hora de entrega deben ser posteriores a la fecha y hora actuales.», «La fecha y hora de entrega no pueden exceder la fecha de fin del ciclo seleccionado.», «Debe seleccionar una plantilla base.», «El rango de hojas no es válido para la plantilla seleccionada.» o «Debe elegir la clase de Classroom donde se publicará la actividad.». Si el título o las instrucciones superan su límite, el servidor responde «título o descripción demasiado largos.». |
| 2\. Pulsa «Aceptar». El flujo regresa al paso 10 del Flujo Básico. |  |

#### FA-010: Ya existe una tarea con el mismo título

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 18 del Flujo Básico muestra «Ya existe una tarea con el mismo nombre en esta clase. Modifique el título de la actividad antes de continuar.». |
| 2\. Pulsa «Aceptar». El flujo regresa al paso 11 del Flujo Básico. |  |

#### FA-011: Ya existe una publicación en curso

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 19 del Flujo Básico muestra «Ya existe una publicación en curso. Espere a que finalice antes de iniciar una nueva.». |
| 2\. Pulsa «Aceptar». El caso de uso termina sin generar otra actividad. |  |
|  | 3\. Si la otra publicación es de otra sesión, el servidor espera a que termine; si la espera se agota, el flujo continúa en FA-016. |

#### FA-012: El Director cancela el formulario

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. Antes de «Crear tarea», pulsa «Cancelar» o «X». |  |
|  | 2\. Descarta los datos y oculta el formulario. El caso de uso termina sin generar la actividad. |

#### FA-013: El Director cancela la publicación en curso

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. Durante los pasos 20 a 23 del Flujo Básico, pulsa «Cancelar publicación». |  |
|  | 2\. Solicita la cancelación al servidor. Si la tarea ya se creó, la elimina de Google Classroom. |
|  | 3\. Registra la operación como «Cancelado» y oculta el formulario. |
|  | 4\. Si la cancelación no se puede confirmar, lo informa y permite reintentarla. |

#### FA-014: Error de permisos en Google Classroom

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En los pasos 20 o 22 del Flujo Básico muestra «Error de permisos. Asegúrese de tener el rol de Profesor en la clase de Google Classroom.». |
|  | 2\. Habilita «Crear tarea». El flujo regresa al paso 10 del Flujo Básico. |

#### FA-015: Cuota de Google excedida

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 22 del Flujo Básico recibe un error de cuota y reintenta hasta tres veces, con una espera creciente. |
|  | 2\. Si un reintento funciona, el flujo continúa en el paso 23 del Flujo Básico. |
|  | 3\. Si no, muestra «El servicio de Google Classroom no está disponible en este momento. Intente nuevamente en unos minutos.» y habilita «Crear tarea». |

#### FA-016: Error de conexión con los servicios de Google

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En los pasos 20 a 23 del Flujo Básico no obtiene respuesta y muestra «Error de conexión con los servicios de Google. Verifique su conexión e intente nuevamente.». |
| 2\. Pulsa «Reintentar». |  |
|  | 3\. Reenvía la misma operación, sin duplicar la tarea. El flujo regresa al paso 19 del Flujo Básico. |

#### FA-017: La tarea se crea, pero no se puede registrar

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 23 del Flujo Básico falla la escritura en la base de datos del ciclo. |
|  | 2\. Elimina la tarea de Google Classroom, envía la copia a la papelera y marca la operación como «Error». |
|  | 3\. Informa del fallo. Si la tarea no se pudo eliminar, muestra su identificador para borrarla en Google Classroom. |

#### FA-018: La sesión de Google expira al publicar

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. Muestra «Tu sesión de Google expiró. Recarga la página para continuar.». |
| 2\. Pulsa «Recargar». El flujo regresa al paso 1 del Flujo Básico. |  |

#### FA-019: Cancelar una tarea publicada

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. En «Tareas publicadas», pulsa «Cancelar tarea». |  |
|  | 2\. Comprueba si hay entregas sin recolectar. Si las hay, muestra cuántas y pide confirmación. |
| 3\. Confirma la cancelación. |  |
|  | 4\. Elimina la tarea de Google Classroom, cancela sus asignaciones y la marca como «Cancelado». |
|  | 5\. Actualiza la lista de tareas publicadas. Si no se confirma, no realiza cambios. |

## 3. Reglas de negocio y criterios de aceptación

| ID | Regla / criterio verificable |
| :---- | :---- |
| RN-002-01 | No se publican actividades en ciclos cerrados o inexistentes. |
| RN-002-02 | La clase, el título, las instrucciones, la fecha y hora futuras y la plantilla son obligatorios. |
| RN-002-03 | La fecha de entrega no excede el fin del ciclo. |
| RN-002-04 | Cada estudiante recibe una copia independiente de la plantilla. |
| RN-002-05 | Repetir una misma operación o ejecutarla de forma concurrente no duplica la tarea. |
| RN-002-06 | Se comunica la falta de clase, estudiantes o permisos antes de crear la tarea. |
| RN-002-07 | El identificador de Google Classroom y el estado de la operación quedan en «SYS - Tareas». |
| RN-002-08 | Cancelar el formulario no afecta las tareas existentes. |
| RN-002-09 | Cada tarea pertenece al ciclo activo y conserva la relación con su plantilla. |
| RN-002-10 | Cancelar una tarea con entregas sin recolectar exige confirmación. |

## 4. Especificación de interfaz y datos de la actividad

| Elemento | Descripción y regla |
| :---- | :---- |
| Ciclo | Solo lectura; tomado del selector de la cabecera. |
| Clase | Obligatoria; lista de las clases vinculadas al ciclo. Si solo hay una, aparece elegida. |
| Título | Obligatorio; hasta 300 caracteres y no repetido en la misma clase. |
| Instrucciones | Obligatorias; hasta 5000 caracteres. El texto propuesto se configura en la instancia. |
| Fecha y hora de entrega | Obligatorias y futuras. La hora propuesta se configura en la instancia (inicialmente 23:59), en hora de Lima. |
| Plantilla base | Lista de plantillas disponibles; se comprueba que el archivo pertenezca al ciclo. |
| Rango de hojas | Nombres exactos de la hoja inicial y la hoja final, en el orden de la plantilla; debe incluir alguna hoja de captura. |
| Botones | «Crear tarea» valida y publica; «Cancelar» y «X» descartan; «Cancelar publicación» aparece durante el envío. |
| Confirmación | Mensaje «¡Actividad publicada!» con el título y el identificador. |
| Tareas publicadas | Tarea, clase, entrega, enlace a Classroom y las acciones «Recolectar entregas» (CU-004) y «Cancelar tarea». |

## 5. Postcondiciones

- **Éxito:** la actividad queda publicada en Google Classroom, con una copia por estudiante, y registrada en la base de datos del ciclo.
- **Cancelación:** no queda ninguna tarea en Google Classroom; una operación ya enviada queda como «Cancelado».
- **Fallo:** no se informa éxito y se revierte lo creado parcialmente.
