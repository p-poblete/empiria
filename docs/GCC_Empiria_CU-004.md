# CU-004: Recolectar entregas de los investigadores

## 1. Datos generales del caso de uso

### 1.1 Breve descripción

Este caso de uso describe cómo el Director de Investigación recolecta las entregas de una actividad de seguimiento. Los investigadores completan su copia de la plantilla y la entregan en Google Classroom. El Director inicia la recolección desde el módulo Tareas. El sistema lee cada entrega, valida sus datos, los guarda en la base de datos del ciclo y presenta un informe con los resultados y los problemas encontrados.

### 1.2 Actores del caso de uso

| ACTOR | DESCRIPCIÓN |
| :---- | :---- |
| Director de Investigación | Inicia la recolección, revisa el informe y comunica a los investigadores lo que deben corregir. |
| Investigador | Estudiante de la clase de Google Classroom que completa su copia de la plantilla y la entrega. |
| Sistema | Plataforma web Empiria que obtiene las entregas, valida los datos, los registra e informa el resultado. |

### 1.3 Precondiciones

| PRECONDICIÓN |
| :---- |
| 1\. Existe una tarea publicada en el ciclo activo (CU-002). |
| 2\. La cuenta tiene el rol «director», permiso de edición sobre la instancia y es profesora de la clase. |
| 3\. Para que se registren datos, al menos un investigador ha entregado su copia en Google Classroom. |

### 1.4 Glosario de términos

| TÉRMINO | DESCRIPCIÓN |
| :---- | :---- |
| Entrega | Copia de la plantilla que un investigador envía en Google Classroom. |
| Entrega enviada | Entrega con estado «entregada», o devuelta por el profesor después de haberse entregado. |
| Recolección | Lectura, validación y registro de las entregas de una tarea. |
| Hoja de captura | Hoja «R - …» asignada en la tarea. |
| Base de datos del ciclo | Libro de Google Sheets con las tablas «DB - …» y «ACT - …» de datos y «SYS - …» de control. |
| Huella | Resumen del contenido de un registro; permite saber si cambió desde la última recolección. |

### 1.5 Servicios externos

- **Google Classroom API:** entregas, estudiantes y archivos adjuntos.
- **Google Drive y Google Sheets:** copias de los investigadores y base de datos del ciclo.

### 1.6 Alcance del caso de uso

Incluye la recolección, la validación y el informe. La publicación y la cancelación de tareas corresponden a **CU-002** y la consulta de los datos, a **CU-005**. La calificación se realiza en Google Classroom.

## 2. Flujo de eventos

### 2.1 Flujo básico

| ACTOR | SISTEMA |
| :---- | :---- |
| 1\. Selecciona «Tareas» en el menú de navegación. |  |
|  | 2\. Presenta la lista «Tareas publicadas» del ciclo. |
| 3\. Pulsa «Recolectar entregas» en una tarea. |  |
|  | 4\. Valida el ciclo, el rol, que la tarea esté publicada y que la cuenta sea profesora de la clase. |
|  | 5\. Muestra «Recolectando…» y obtiene de Google Classroom las entregas de la tarea. |
|  | 6\. Aparta las entregas no enviadas y anota el nombre de sus investigadores. |
|  | 7\. Para cada entrega enviada, verifica la identidad del investigador y que el archivo sea su copia individual. |
|  | 8\. Lee las hojas asignadas y comprueba su estructura. |
|  | 9\. Valida todos los datos: obligatorios, listas, fechas, números, enlaces y correos, y las referencias entre hojas. |
|  | 10\. Guarda los registros nuevos y actualiza los que cambiaron en la base de datos del ciclo. |
|  | 11\. Marca la entrega como recolectada y anota la ejecución. |
|  | 12\. Presenta el informe: «Recolectadas», «Sin cambios», «Sin entregar» y «Con error», con los detalles. |
| 13\. Revisa el informe. |  |
|  | 14\. El caso de uso termina exitosamente. Los datos quedan disponibles en Reportes (CU-005). |

### 2.2 Flujos alternativos

#### FA-001: Hay investigadores que no entregaron

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 12 del Flujo Básico muestra los nombres y el aviso de que sus datos no se recolectan hasta que pulsen «Entregar». |
| 2\. Solicita la entrega a los investigadores y repite la recolección cuando entreguen. |  |

#### FA-002: Una entrega tiene datos por corregir

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 9 del Flujo Básico detecta datos inválidos. No guarda ningún registro de esa entrega. |
|  | 2\. Continúa con las demás. En el informe muestra el investigador y «Hay datos por corregir», con la hoja, la fila y la columna de cada problema (hasta cinco). |
| 3\. Comunica el problema al investigador. |  |
|  | 4\. Cuando el investigador corrige y entrega de nuevo, los datos se registran en la siguiente recolección. |

#### FA-003: El archivo entregado no es válido

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En los pasos 7 u 8 del Flujo Básico detecta que no hay una única hoja adjunta, que no es la copia del investigador, que cambió de archivo, que falta una sección que se alteraron los encabezados, que se añadieron columnas o fórmulas, o que una hoja supera las 2000 filas. |
|  | 2\. Incluye la entrega en «Con error» con su motivo y continúa con las demás. |

#### FA-004: El investigador renombró una hoja

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 8 del Flujo Básico detecta una hoja con otro nombre y restaura el original. El flujo continúa. |

#### FA-005: Una entrega no cambió

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 10 del Flujo Básico detecta que los registros son iguales a los ya guardados. |
|  | 2\. No los modifica y cuenta la entrega en «Sin cambios». |

#### FA-006: El investigador se unió después de publicar la tarea

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 7 del Flujo Básico detecta que el estudiante de la clase no está registrado. |
|  | 2\. Lo registra y le asigna la tarea. El flujo continúa en el paso 8 del Flujo Básico. |

#### FA-007: La recolección excede el tiempo de una ejecución

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. A los 4 minutos y 30 segundos detiene el proceso, presenta el informe parcial e indica cuántas entregas quedan. |
| 2\. Pulsa «Continuar». |  |
|  | 3\. Procesa las pendientes y acumula los resultados en el mismo informe. |

#### FA-008: La recolección completa falla

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. Detecta un error de permisos, de Google Classroom o de la base de datos y muestra «No se pudo recolectar las entregas.» con el motivo. |
| 2\. Corrige la causa y vuelve a pulsar «Recolectar entregas». |  |

#### FA-009: El ciclo está cerrado

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 2 del Flujo Básico detecta que el ciclo está cerrado y deshabilita «Recolectar entregas». |
|  | 2\. El caso de uso termina sin recolectar. |

#### FA-010: Una recolección anterior quedó interrumpida

| ACTOR | SISTEMA |
| :---- | :---- |
|  | 1\. En el paso 10 del Flujo Básico detecta registros reservados y no guardados. |
|  | 2\. Si los identifica sin ambigüedad, los completa; si no, informa que requieren revisión. |

## 3. Reglas de negocio y criterios de aceptación

| ID | Regla / criterio verificable |
| :---- | :---- |
| RN-004-01 | La recolección solo se ejecuta por acción del Director. |
| RN-004-02 | Solo se recolectan las entregas enviadas en Google Classroom; las tardías también se admiten. |
| RN-004-03 | Todos los datos de una entrega se validan antes de guardar; si hay un error, no se guarda ninguno. |
| RN-004-04 | El error de una entrega no impide procesar las demás. |
| RN-004-05 | Repetir la recolección no duplica registros; solo actualiza los que cambiaron. |
| RN-004-06 | Cada registro conserva su investigador, ciclo, tarea y entrega de origen. |
| RN-004-07 | No se aceptan fórmulas ni columnas añadidas en las hojas de captura. |
| RN-004-08 | Un participante o una actividad debe referirse a un registro existente de la misma entrega. |
| RN-004-09 | No se recolecta en ciclos cerrados. |

## 4. Especificación de interfaz y datos

| Elemento | Descripción y regla |
| :---- | :---- |
| Recolectar entregas | Botón de cada tarea publicada; se deshabilita durante la operación y en ciclos cerrados. |
| Informe | Recuento de «Recolectadas», «Sin cambios», «Sin entregar» y «Con error»; lista de errores por investigador y nombres de quienes no entregaron. |
| Copia del investigador | Listas desplegables y notas en los encabezados; los obligatorios tienen fondo amarillo. |
| Validación de datos | DNI de 8 dígitos; celular de 9 a 15 caracteres; fechas de 1980 a 2100; números desde 0; enlaces completos y correos válidos. Las listas cerradas (país, cuartil, ranking, modalidad, estado de artículos y carreras o líneas, entre otras) solo admiten sus valores; las abiertas (por ejemplo, indexación o estado del proyecto) admiten otros. |
| Tablas DB - … y ACT - … | Registros recolectados y actividades de proyectos, semilleros y grupos. |
| SYS - Entregas | Entregas identificadas y fecha de la última recolección. |
| SYS - Orígenes | Relación de cada registro con su investigador, entrega y huella. |
| SYS - Recolecciones y SYS - Errores | Historial de ejecuciones y de fallos. |

## 5. Postcondiciones

- **Éxito:** los datos válidos quedan en la base de datos del ciclo y disponibles en Reportes.
- **Éxito parcial:** se guardan las entregas válidas y se informan las que tienen errores.
- **Fallo:** se informa el motivo; los datos ya guardados no se duplican al reintentar.
