import { list } from "./list";
import type { GanttTexts } from "./types";

export const spanishTexts: GanttTexts = {
  title: "Plan del proyecto",
  resources: "Recursos",
  today: "Hoy",
  noTasks: "Todavía no hay tareas",
  noMatches: "Ninguna tarea coincide con el filtro",
  viewMode: "Vista",
  viewModes: {
    second: "Segundo",
    minute: "Minuto",
    hour: "Hora",
    day: "Día",
    week: "Semana",
    month: "Mes",
    quarter: "Trimestre",
    year: "Año",
  },
  earlier: "Antes",
  later: "Después",
  zoomIn: "Acercar",
  zoomOut: "Alejar",
  showEverything: "Mostrar todo",
  resizeList: "Ancho de la lista",

  week: (week) => `S${week}`,
  quarter: (quarter) => `T${quarter}`,

  group: "Grupo",
  date: "Fecha",
  start: "Inicio",
  end: "Fin",
  duration: "Duración",
  progress: "Progreso",
  done: "Hecho",
  predecessors: "Después de",
  slack: "Margen",
  deadline: "Plazo",

  days: (days) => `${days} ${days === 1 ? "día" : "días"}`,
  workingDays: (days) =>
    `${days} ${days === 1 ? "día laborable" : "días laborables"}`,
  hours: (hours) => `${hours} h`,
  minutes: (minutes) => `${minutes} min`,
  seconds: (seconds) => `${seconds} s`,

  unnamedTask: "Tarea sin nombre",
  unnamedGroup: "Sin nombre",
  taskCount: (count) => `${count} ${count === 1 ? "tarea" : "tareas"}`,
  expand: (group) => `Abrir ${group}`,
  collapse: (group) => `Cerrar ${group}`,
  groupProgress: (group, percent) => `${group}: ${percent} % completado`,
  describeTask: ({ name, start, end, percent, isMilestone, isLate }) =>
    [
      `${isMilestone ? "Hito: " : ""}${name}`,
      start === end ? start : `${start} a ${end}`,
      percent !== undefined && `${percent} % completado`,
      isLate && "fuera de plazo",
    ]
      .filter(Boolean)
      .join(", "),

  moving: "Moviendo la tarea",
  changingStart: "Cambiando el inicio",
  changingEnd: "Cambiando el fin",
  progressHandle: "Arrastra para cambiar el progreso",
  heldBack: (names) => `Espera a ${names.join(", ")}`,
  notAllowed: "Este cambio no está permitido",
  outsideLimits: (name) => `${name} quedaría fuera del periodo permitido`,
  deleted: (name) => `${name} eliminada`,
  rename: (name) => `Nuevo nombre para ${name}`,

  linkHints: {
    FS: (from, to) => `${to} empieza cuando termina ${from}`,
    SS: (from, to) => `${to} empieza junto con ${from} o más tarde`,
    FF: (from, to) => `${to} termina junto con ${from} o más tarde`,
    SF: (from, to) => `${to} termina después de que empiece ${from}`,
  },
  linkBefore: "Arrastra a la tarea anterior",
  linkAfter: "Arrastra a la tarea siguiente",
  linkCircle: "Este enlace cerraría un círculo",
  linkSelectFirst:
    "Selecciona la tarea que va primero y pulsa aquí la misma tecla",
  linkCreated: (from, to) => `${from} enlazada con ${to}`,
  linkRemoved: "Enlace eliminado",
  linkLabel: (from, to) =>
    `Enlace de ${from} a ${to}. Pulsa Supr para eliminarlo.`,
  removeLink: (from, to) => `Eliminar el enlace de ${from} a ${to}`,

  keyboardHelp: ({ move, resize, link, rename }) =>
    [
      move.length > 0 && `${list(move, "y")} mueven la tarea.`,
      resize.length > 0 && `${list(resize, "y")} cambian su fin.`,
      link.length > 0 &&
        `Selecciona una tarea y pulsa ${list(link, "o")} en otra para enlazarlas o separarlas.`,
      rename.length > 0 && `${list(rename, "o")} cambia su nombre.`,
    ]
      .filter(Boolean)
      .join(" "),
};
