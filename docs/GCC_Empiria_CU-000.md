# CU-000: Configurar la instancia y acceder a la plataforma

## 1. Datos generales del caso de uso

### 1.1 Breve descripción

Este caso de uso describe cómo el Director de Investigación crea, completa y configura una instancia de Empiria (una carpeta de Google Drive con la configuración y los ciclos académicos) y cómo se accede a ella. Desde la página de Configuración, el Director crea la instancia, abre su primer ciclo y edita el esquema de las tablas. La plataforma no tiene inicio de sesión propio: identifica a la persona por su cuenta de Google y le aplica el rol registrado en la instancia.

### 1.2 Actores del caso de uso

| ACTOR | DESCRIPCIÓN |
| :---- | :---- |
| Director de Investigación | Crea y configura la instancia y accede a todos los módulos. Quien crea la instancia queda registrado como director; el propietario de la carpeta también lo es. |
| Lector | Cuenta con el rol «lector» en la instancia. Solo accede a Inicio y Reportes. |
| Sistema | Plataforma web Empiria (HTML + Google Apps Script) que valida la instancia, crea sus archivos en Google Drive, aplica los roles y guarda la configuración. |

### 1.3 Precondiciones

| PRECONDICIÓN |
| :---- |
| 1\. La persona tiene una cuenta de Google con sesión iniciada en el navegador. |
| 2\. La persona ha autorizado a Empiria el acceso a Google Drive, Google Sheets y Google Classroom. |
| 3\. Para modificar una instancia, la cuenta tiene el rol «director» y permiso de edición sobre la carpeta de Drive. |

### 1.4 Glosario de términos

| TÉRMINO | DESCRIPCIÓN |
| :---- | :---- |
| Instancia | Carpeta de Google Drive que contiene toda la información de una instalación de Empiria. Se identifica por el ID de la carpeta, que viaja en la dirección de la aplicación (parámetro «instancia»). |
| Empiria_Instancia | Libro de Google Sheets de la carpeta raíz con los parámetros, los catálogos, los usuarios y la lista de ciclos. |
| Esquema de tablas | Archivo esquema.json de la carpeta raíz. Define las tablas de captura («R - …»), sus destinos («DB - …») y las columnas de cada una. |
| Catálogo | Lista de valores de la pestaña «CFG - Catálogos» (carreras, líneas de investigación, facultades, planes de estudio y otros) que alimenta filtros y listas desplegables. |
| Rol | Permiso de una cuenta en la instancia: «director» o «lector». Se registra en la pestaña «SYS - Usuarios». |
| Columna huérfana | Columna retirada del esquema que se conserva en la hoja con sus datos. |

### 1.5 Alcance del caso de uso

Incluye la creación, comprobación y reparación de la instancia, la apertura del primer ciclo, la edición del esquema, los parámetros y la consulta de catálogos, y el control de acceso. El cierre de ciclos y las clases corresponden a **CU-001**.

## 2. Flujo de eventos

### 2.1 Flujo básico: crear una instancia

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. Abre la dirección de la aplicación Empiria. |  |
|  | 2\. Identifica la cuenta de Google de la persona. |
|  | 3\. Comprueba que la dirección no indica una instancia y presenta la página de Configuración con el mensaje «Aún no hay una instancia seleccionada.». |
| 4\. Escribe el nombre en la sección «Crear instancia» (1 a 80 caracteres) y pulsa «Crear instancia». |  |
|  | 5\. Crea en Google Drive la carpeta de la instancia. |
|  | 6\. Crea el libro Empiria_Instancia, el archivo esquema.json con el esquema predeterminado y la carpeta Ciclos. |
|  | 7\. Registra la cuenta de Google como «director» en «SYS - Usuarios». |
|  | 8\. Muestra «La instancia aún no tiene un ciclo activo. Abre el primer ciclo para empezar.» y presenta el formulario «Abrir el primer ciclo». |
| 9\. Ingresa el ciclo (por ejemplo, 2026-II), la fecha de inicio y la fecha de fin, y pulsa «Abrir ciclo». |  |
|  | 10\. Valida el formato del ciclo y que la fecha de fin sea posterior a la de inicio. |
|  | 11\. Crea la carpeta Ciclos/\<ciclo\> con la base de datos, el libro Empiria_Registro y las carpetas Plantillas y Consolidados. |
|  | 12\. Registra el ciclo como «ACTIVO» en «SYS - Ciclos». |
|  | 13\. Muestra «Instancia válida» con el nombre y el enlace «Abrir Empiria con esta instancia». |
| 14\. Pulsa «Abrir Empiria con esta instancia». |  |
|  | 15\. Comprueba el rol de la cuenta y presenta Inicio con el ciclo activo y el menú de navegación. |
|  | 16\. El caso de uso termina exitosamente. |

### 2.2 Flujos alternativos

#### FA-001: Acceder directamente a una instancia existente

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. En el paso 1 del Flujo Básico, abre una dirección que ya contiene el identificador de la instancia. |  |
|  | 2\. Valida la estructura de la instancia y el rol de la cuenta. |
|  | 3\. Presenta la vista solicitada o, si no se indica, Inicio. El caso de uso termina exitosamente. |

#### FA-002: Comprobar una instancia por su URL o ID

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. En el paso 4 del Flujo Básico, pega la URL o el ID de la carpeta de Drive y pulsa «Comprobar». |  |
|  | 2\. Valida la carpeta e informa su estado. |
|  | 3\. Si es válida, muestra el enlace «Abrir Empiria con esta instancia». El flujo continúa en el paso 14 del Flujo Básico. |

#### FA-003: La instancia está incompleta

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. Al validar la instancia detecta que faltan archivos, pestañas o columnas y los enumera. |
| 2\. Pulsa «Generar lo que falta». |  |
|  | 3\. Crea lo que falta sin modificar los datos existentes, regenera las hojas de captura de Empiria_Registro a partir del esquema y vuelve a validar la instancia. |

#### FA-004: La instancia no se puede usar

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. Al validar la carpeta detecta que no es accesible, que contiene elementos duplicados, que pertenece a otra carpeta o que es de una versión anterior. |
|  | 2\. Muestra el motivo, por ejemplo: «Instancia no encontrada o sin acceso.» o «La instancia es ambigua: hay elementos duplicados en la carpeta…». |
| 3\. Corrige la carpeta en Drive o indica otra instancia. El flujo regresa al paso 4 del Flujo Básico. |  |

#### FA-005: La cuenta no tiene acceso a la instancia

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 15 del Flujo Básico detecta que la cuenta no tiene un rol activo en la instancia. |
|  | 2\. Muestra la página «Acceso denegado» con el nombre de la instancia, la cuenta y el aviso «Pide al director que te añada en SYS - Usuarios.». |
|  | 3\. El caso de uso termina sin acceso. |

#### FA-006: La cuenta tiene el rol «lector»

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 15 del Flujo Básico detecta el rol «lector». |
|  | 2\. Presenta únicamente Inicio y Reportes en el menú. Si se solicita otra vista, muestra Inicio. |

#### FA-007: Editar el esquema de tablas

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. En el módulo Configuración, pulsa «Editar el esquema de tablas». |  |
|  | 2\. Presenta el contenido de esquema.json y su versión. |
| 3\. Modifica las tablas o columnas y pulsa «Guardar y aplicar». |  |
|  | 4\. Si hay tareas publicadas en el ciclo, advierte que sus entregas dejarán de recolectarse y pide confirmación. |
|  | 5\. Valida el esquema, lo guarda (con una versión nueva si cambian las tablas), añade las columnas nuevas a la base de datos del ciclo activo y regenera las hojas de captura de Empiria_Registro. |
|  | 6\. Muestra «Esquema guardado y aplicado», las columnas añadidas y los avisos de columnas huérfanas, que conservan sus datos. |

#### FA-008: El esquema tiene errores

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. Al validar el esquema detecta errores y los muestra en una lista. No guarda ningún cambio. |
| 2\. Corrige el texto y pulsa «Validar» para comprobarlo. El flujo regresa al paso 3 de FA-007. |  |

#### FA-009: Restaurar el esquema predeterminado

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. Pulsa «Restaurar predeterminado». |  |
|  | 2\. Reemplaza el esquema por el predeterminado y lo aplica como en FA-007. |

#### FA-010: Editar un parámetro del sistema

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. En el módulo Configuración, modifica el valor de un parámetro y pulsa «Guardar». |  |
|  | 2\. Comprueba el permiso, que el valor no supere 200 caracteres y que sea válido para ese parámetro; si no, muestra el motivo. |
|  | 3\. Guarda el valor en la instancia. Si el parámetro no es editable, lo muestra como «solo lectura». |

#### FA-011: Consultar y actualizar los catálogos

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. En el módulo Configuración, selecciona un catálogo. |  |
|  | 2\. Muestra sus valores, leídos de «CFG - Catálogos». |
| 3\. Edita los valores en Google Sheets y pulsa «Actualizar catálogos». |  |
|  | 4\. Vuelve a leer los catálogos y actualiza la vista. |

#### FA-012: Datos inválidos o acceso de solo lectura

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. Detecta un nombre, un ciclo o una fecha no válidos, o que la cuenta no puede editar la carpeta. |
|  | 2\. Muestra el motivo y no realiza cambios. El flujo regresa al paso anterior. |

#### FA-013: La sesión de Google ha expirado

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. Durante una operación detecta que Google ya no autoriza la cuenta y muestra «Tu sesión de Google expiró. Recarga la página para continuar.». |
| 2\. Pulsa «Recargar» e inicia sesión en Google si se le solicita. El flujo regresa al paso 1 del Flujo Básico. |  |

## 3. Reglas de negocio y criterios de aceptación

| ID | Regla / criterio verificable |
| :---- | :---- |
| RN-000-01 | Cada ejecución trabaja sobre una sola instancia, identificada en la dirección de la aplicación. |
| RN-000-02 | Se pueden crear varias instancias independientes; sus datos no se mezclan. |
| RN-000-03 | El acceso a los datos exige una cuenta con rol activo; las operaciones de escritura exigen el rol «director» y permiso de edición en Drive. |
| RN-000-04 | El servidor vuelve a validar la instancia y el permiso en cada operación. |
| RN-000-05 | Reparar la instancia o cambiar el esquema nunca borra filas ni columnas de la base de datos. Empiria_Registro no guarda datos: sus hojas de captura se regeneran, y los cambios hechos a mano en ellas se pierden. |
| RN-000-06 | Un esquema con errores no se guarda. |
| RN-000-07 | Una instancia tiene como máximo un ciclo «ACTIVO». |

## 4. Especificación de interfaz y datos

| Elemento | Descripción y regla |
| :---- | :---- |
| Página Configuración de la instancia | Se muestra si falta la instancia, no es válida o se pide expresamente. Reúne: comprobar, crear, completar, abrir el primer ciclo y editar el esquema. |
| Módulo Configuración | Enlace al editor del esquema, parámetros del sistema y catálogos. |
| Hora de entrega (HORA_ENTREGA) | Parámetro. Hora propuesta al crear una tarea; HH:MM, inicialmente 23:59. |
| Instrucciones (INSTRUCCIONES_TAREA) | Parámetro. Instrucciones propuestas al crear una tarea. |
| Máximo de plantillas (MAX_PLANTILLAS) | Parámetro. Límite de libros en la carpeta Plantillas del ciclo; de 1 a 200, inicialmente 50. |
| Nombre de la instancia | Obligatorio; de 1 a 80 caracteres. |
| Ciclo | Obligatorio; formato AAAA-I o AAAA-II. |
| Empiria_Instancia | Pestañas CFG - Parámetros, CFG - Catálogos, SYS - Instancia, SYS - Usuarios y SYS - Ciclos. |
| SYS - Usuarios | Columnas Correo, Rol, Nombre y Activo. Solo cuentan las filas activas con un rol válido. |

## 5. Postcondiciones

- **Éxito:** la instancia queda creada en Google Drive, con un ciclo activo y accesible para las cuentas con rol.
- **Configuración modificada:** el esquema o los parámetros quedan guardados en la instancia, sin volver a desplegar la aplicación.
- **Fallo:** se informa el motivo; si la creación se interrumpe, lo pendiente se completa con «Generar lo que falta».
