// Doble en memoria del servicio avanzado Classroom (Courses, Teachers, Students) para las pruebas.
// `cursos`: [{ id, name, section, alternateLink, courseState }]; `profesores`: { idCurso: true };
// `estudiantes`: { idCurso: [{ userId, profile: { name: { fullName }, emailAddress } }] }.
// `tareas`: { idCurso: [CourseWork] } (las que crea o borra el código); `entregas`: { idTarea: [{ id, userId, state }] }.
// `fallos`: { 'Courses.list' | 'Courses.get' | 'Teachers.get' | 'Students.list' | 'CourseWork.create' | 'CourseWork.remove' | 'StudentSubmissions.list' | 'StudentSubmissions.get' | 'Students.get': codigo | { codigo, mensaje } }.
function crearClassroom(opciones = {}) {
  const estado = { cursos: [], profesores: {}, estudiantes: {}, tareas: {}, entregas: {}, contadorTareas: 0, fallos: {}, tamanoPagina: 2, llamadas: [], ...opciones };
  const fallar = clave => {
    const f = estado.fallos[clave];
    if (!f) return;
    const codigo = f.codigo || f;
    const e = new Error(f.mensaje || 'API call to classroom failed with error: ' + (codigo === 404 ? 'Requested entity was not found.' : codigo === 403 ? 'The caller does not have permission' : 'Error') + ' (' + codigo + ')');
    e.code = codigo;
    throw e;
  };
  // Pagina `lista` con pageToken = índice de inicio.
  const pagina = (lista, token, clave) => {
    const desde = Number(token || 0);
    const trozo = lista.slice(desde, desde + estado.tamanoPagina);
    const siguiente = desde + estado.tamanoPagina < lista.length ? String(desde + estado.tamanoPagina) : undefined;
    return { [clave]: trozo, nextPageToken: siguiente };
  };
  const buscar = id => {
    const c = estado.cursos.find(x => x.id === id);
    if (!c) { const e = new Error('Requested entity was not found. (404)'); e.code = 404; throw e; }
    return c;
  };
  const Classroom = { Courses: {
    list(p = {}) {
      estado.llamadas.push(['Courses.list', p]);
      fallar('Courses.list');
      const lista = estado.cursos.filter(c => (!p.teacherId || estado.profesores[c.id]) && (!p.courseStates || p.courseStates.includes(c.courseState || 'ACTIVE')));
      return pagina(lista, p.pageToken, 'courses');
    },
    get(id) { estado.llamadas.push(['Courses.get', id]); fallar('Courses.get'); return buscar(id); },
    Teachers: { get(id, usuario) {
      estado.llamadas.push(['Teachers.get', id, usuario]);
      fallar('Teachers.get');
      buscar(id);
      if (!estado.profesores[id]) { const e = new Error('The caller does not have permission (403)'); e.code = 403; throw e; }
      return { userId: 'yo' };
    } },
    CourseWork: {
      create(recurso, idCurso) {
        estado.llamadas.push(['CourseWork.create', recurso, idCurso]);
        fallar('CourseWork.create');
        buscar(idCurso);
        const id = 'CW' + (++estado.contadorTareas);
        const tarea = { ...recurso, id, courseId: idCurso, alternateLink: 'https://classroom.google.com/c/' + idCurso + '/a/' + id + '/details' };
        (estado.tareas[idCurso] = estado.tareas[idCurso] || []).push(tarea);
        return tarea;
      },
      remove(idCurso, idTarea) {
        estado.llamadas.push(['CourseWork.remove', idCurso, idTarea]);
        fallar('CourseWork.remove');
        const lista = estado.tareas[idCurso] || [];
        const i = lista.findIndex(t => t.id === idTarea);
        if (i < 0) { const e = new Error('Requested entity was not found. (404)'); e.code = 404; throw e; }
        lista.splice(i, 1);
        return {};
      },
      StudentSubmissions: {
        list(idCurso, idTarea, p = {}) {
          estado.llamadas.push(['StudentSubmissions.list', idCurso, idTarea, p]);
          fallar('StudentSubmissions.list');
          return pagina((estado.entregas[idTarea] || []).filter(e => !p.states || p.states.includes(e.state)), p.pageToken, 'studentSubmissions');
        },
        get(idCurso, idTarea, id) {
          estado.llamadas.push(['StudentSubmissions.get', idCurso, idTarea, id]);
          fallar('StudentSubmissions.get');
          const e = (estado.entregas[idTarea] || []).find(x => x.id === id);
          if (!e) { const err = new Error('Requested entity was not found. (404)'); err.code = 404; throw err; }
          return e;
        }
      }
    },
    Students: {
      list(id, p = {}) {
        estado.llamadas.push(['Students.list', id, p]);
        fallar('Students.list');
        return pagina(estado.estudiantes[id] || [], p.pageToken, 'students');
      },
      get(id, userId) {
        estado.llamadas.push(['Students.get', id, userId]);
        fallar('Students.get');
        const e = (estado.estudiantes[id] || []).find(x => x.userId === userId);
        if (!e) { const err = new Error('Requested entity was not found. (404)'); err.code = 404; throw err; }
        return e;
      }
    }
  } };
  return { Classroom, estado };
}

const curso = (id, name, section = '', courseState = 'ACTIVE') => ({ id, name, section, courseState, alternateLink: 'https://classroom.google.com/c/' + id });
const estudiante = (userId, nombre, correo) => ({ userId, profile: { name: { fullName: nombre }, emailAddress: correo } });

module.exports = { crearClassroom, curso, estudiante };
