import { list } from "./list";
import type { GanttTexts } from "./types";

export const germanTexts: GanttTexts = {
  title: "Projektplan",
  resources: "Bereiche",
  today: "Heute",
  noTasks: "Noch keine Aufgaben",
  noMatches: "Keine Aufgabe passt zum Filter",
  viewMode: "Ansicht",
  viewModes: {
    second: "Sekunde",
    minute: "Minute",
    hour: "Stunde",
    day: "Tag",
    week: "Woche",
    month: "Monat",
    quarter: "Quartal",
    year: "Jahr",
  },
  earlier: "Früher",
  later: "Später",
  zoomIn: "Vergrößern",
  zoomOut: "Verkleinern",
  showEverything: "Alles zeigen",
  resizeList: "Breite der Liste",

  week: (week) => `KW ${week}`,
  quarter: (quarter) => `Q${quarter}`,

  group: "Bereich",
  date: "Datum",
  start: "Beginn",
  end: "Ende",
  duration: "Dauer",
  progress: "Fortschritt",
  done: "Fertig",
  predecessors: "Nach",
  slack: "Puffer",
  deadline: "Frist",

  days: (days) => `${days} ${days === 1 ? "Tag" : "Tage"}`,
  workingDays: (days) => `${days} ${days === 1 ? "Arbeitstag" : "Arbeitstage"}`,
  hours: (hours) => `${hours} Std.`,
  minutes: (minutes) => `${minutes} Min.`,
  seconds: (seconds) => `${seconds} Sek.`,

  unnamedTask: "Aufgabe ohne Namen",
  unnamedGroup: "Ohne Namen",
  taskCount: (count) => `${count} ${count === 1 ? "Aufgabe" : "Aufgaben"}`,
  expand: (group) => `${group} aufklappen`,
  collapse: (group) => `${group} zuklappen`,
  groupProgress: (group, percent) => `${group}: ${percent} % fertig`,
  describeTask: ({ name, start, end, percent, isMilestone, isLate }) =>
    [
      `${isMilestone ? "Meilenstein: " : ""}${name}`,
      start === end ? start : `${start} bis ${end}`,
      percent !== undefined && `${percent} % fertig`,
      isLate && "nach der Frist",
    ]
      .filter(Boolean)
      .join(", "),

  moving: "Aufgabe wird verschoben",
  changingStart: "Beginn wird geändert",
  changingEnd: "Ende wird geändert",
  progressHandle: "Ziehen, um den Fortschritt zu ändern",
  heldBack: (names) => `Wartet auf ${names.join(", ")}`,
  notAllowed: "Diese Änderung ist nicht erlaubt",
  outsideLimits: (name) => `${name} läge außerhalb des erlaubten Zeitraums`,
  deleted: (name) => `${name} gelöscht`,
  rename: (name) => `Neuer Name für ${name}`,

  linkHints: {
    FS: (from, to) => `${to} beginnt nach dem Ende von ${from}`,
    SS: (from, to) => `${to} beginnt frühestens mit ${from}`,
    FF: (from, to) => `${to} endet frühestens mit ${from}`,
    SF: (from, to) => `${to} endet frühestens, wenn ${from} beginnt`,
  },
  linkBefore: "Zur Aufgabe ziehen, die vorher kommt",
  linkAfter: "Zur Aufgabe ziehen, die danach kommt",
  linkCircle: "Diese Verbindung würde einen Kreis schließen",
  linkSelectFirst:
    "Zuerst die Aufgabe auswählen, die vorher kommt, dann hier dieselbe Taste drücken",
  linkCreated: (from, to) => `${from} mit ${to} verbunden`,
  linkRemoved: "Verbindung entfernt",
  linkLabel: (from, to) =>
    `Verbindung von ${from} zu ${to}. Mit Entf entfernen.`,
  removeLink: (from, to) => `Verbindung von ${from} zu ${to} entfernen`,

  keyboardHelp: ({ move, resize, link, rename }) =>
    [
      move.length > 0 && `${list(move, "und")} verschieben die Aufgabe.`,
      resize.length > 0 && `${list(resize, "und")} ändern ihr Ende.`,
      link.length > 0 &&
        `Eine Aufgabe auswählen und auf einer anderen ${list(link, "oder")} drücken, um beide zu verbinden oder zu trennen.`,
      rename.length > 0 && `${list(rename, "oder")} benennt sie um.`,
    ]
      .filter(Boolean)
      .join(" "),
};
