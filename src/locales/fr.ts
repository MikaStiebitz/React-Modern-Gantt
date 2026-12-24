import { list } from "./list";
import type { GanttTexts } from "./types";

export const frenchTexts: GanttTexts = {
  title: "Planning du projet",
  resources: "Ressources",
  today: "Aujourd’hui",
  noTasks: "Aucune tâche pour le moment",
  noMatches: "Aucune tâche ne correspond au filtre",
  viewMode: "Vue",
  viewModes: {
    second: "Seconde",
    minute: "Minute",
    hour: "Heure",
    day: "Jour",
    week: "Semaine",
    month: "Mois",
    quarter: "Trimestre",
    year: "Année",
  },
  earlier: "Plus tôt",
  later: "Plus tard",
  zoomIn: "Agrandir",
  zoomOut: "Réduire",
  showEverything: "Tout afficher",
  resizeList: "Largeur de la liste",

  week: (week) => `S${week}`,
  quarter: (quarter) => `T${quarter}`,

  group: "Groupe",
  date: "Date",
  start: "Début",
  end: "Fin",
  duration: "Durée",
  progress: "Avancement",
  done: "Fait",
  predecessors: "Après",
  slack: "Marge",
  deadline: "Échéance",

  days: (days) => `${days} ${days < 2 ? "jour" : "jours"}`,
  workingDays: (days) => `${days} ${days < 2 ? "jour ouvré" : "jours ouvrés"}`,
  hours: (hours) => `${hours} h`,
  minutes: (minutes) => `${minutes} min`,
  seconds: (seconds) => `${seconds} s`,

  unnamedTask: "Tâche sans nom",
  unnamedGroup: "Sans nom",
  taskCount: (count) => `${count} ${count < 2 ? "tâche" : "tâches"}`,
  expand: (group) => `Déplier ${group}`,
  collapse: (group) => `Replier ${group}`,
  groupProgress: (group, percent) => `${group} : ${percent} % terminé`,
  describeTask: ({ name, start, end, percent, isMilestone, isLate }) =>
    [
      `${isMilestone ? "Jalon : " : ""}${name}`,
      start === end ? start : `${start} au ${end}`,
      percent !== undefined && `${percent} % terminé`,
      isLate && "après l’échéance",
    ]
      .filter(Boolean)
      .join(", "),

  moving: "Déplacement de la tâche",
  changingStart: "Modification du début",
  changingEnd: "Modification de la fin",
  progressHandle: "Glisser pour modifier l’avancement",
  heldBack: (names) => `Attend ${names.join(", ")}`,
  notAllowed: "Cette modification n’est pas autorisée",
  outsideLimits: (name) => `${name} sortirait de la période autorisée`,
  deleted: (name) => `${name} supprimée`,
  rename: (name) => `Nouveau nom pour ${name}`,

  linkHints: {
    FS: (from, to) => `${to} commence après la fin de ${from}`,
    SS: (from, to) => `${to} commence avec ${from}, ou plus tard`,
    FF: (from, to) => `${to} se termine avec ${from}, ou plus tard`,
    SF: (from, to) => `${to} se termine après le début de ${from}`,
  },
  linkBefore: "Glisser vers la tâche qui précède",
  linkAfter: "Glisser vers la tâche qui suit",
  linkCircle: "Ce lien fermerait une boucle",
  linkSelectFirst:
    "Sélectionnez d’abord la tâche qui précède, puis appuyez ici sur la même touche",
  linkCreated: (from, to) => `${from} liée à ${to}`,
  linkRemoved: "Lien supprimé",
  linkLabel: (from, to) =>
    `Lien de ${from} à ${to}. Appuyez sur Suppr pour le supprimer.`,
  removeLink: (from, to) => `Supprimer le lien de ${from} à ${to}`,

  keyboardHelp: ({ move, resize, link, rename }) =>
    [
      move.length > 0 && `${list(move, "et")} déplacent la tâche.`,
      resize.length > 0 && `${list(resize, "et")} modifient sa fin.`,
      link.length > 0 &&
        `Sélectionnez une tâche, puis appuyez sur ${list(link, "ou")} sur une autre pour les lier ou les délier.`,
      rename.length > 0 && `${list(rename, "ou")} la renomme.`,
    ]
      .filter(Boolean)
      .join(" "),
};
