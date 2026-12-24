import { useState } from "react";
import { de, enGB, es, fr } from "date-fns/locale";
import { GanttChart } from "react-modern-gantt";
import {
  englishTexts,
  frenchTexts,
  germanTexts,
  spanishTexts,
} from "react-modern-gantt/locales";
import { useColorMode } from "../../lib/colorMode";

const languages = {
  Deutsch: {
    locale: de,
    texts: germanTexts,
    dateFormats: { shortDate: "d. MMM", date: "EEE, d. MMM yyyy" },
    title: "Umzug",
    names: ["Wohnung", "Kisten packen", "Wände streichen"],
  },
  English: {
    locale: enGB,
    texts: englishTexts,
    title: "Moving house",
    names: ["Flat", "Pack boxes", "Paint walls"],
  },
  Español: {
    locale: es,
    texts: spanishTexts,
    title: "Mudanza",
    names: ["Piso", "Empacar cajas", "Pintar paredes"],
  },
  Français: {
    locale: fr,
    texts: frenchTexts,
    title: "Déménagement",
    names: ["Appartement", "Faire les cartons", "Peindre les murs"],
  },
};
type Language = keyof typeof languages;

export default function Moving() {
  const [language, setLanguage] = useState<Language>("Deutsch");
  const { names, ...options } = languages[language];
  const tasks = [
    {
      id: "flat",
      name: names[0],
      tasks: [
        {
          id: "pack",
          name: names[1],
          startDate: "2026-03-02",
          endDate: "2026-03-13",
        },
        {
          id: "paint",
          name: names[2],
          startDate: "2026-03-16",
          endDate: "2026-04-03",
        },
      ],
    },
  ];
  return (
    <>
      <div className="example-tools">
        <select
          aria-label="Language"
          value={language}
          onChange={(event) => setLanguage(event.target.value as Language)}
        >
          {Object.keys(languages).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      <GanttChart
        {...options}
        tasks={tasks}
        viewMode="week"
        layout="tree"
        columns={["start", "duration"]}
        toolbar={["title", "today", "spacer", "viewModes"]}
        colorMode={useColorMode()}
      />
    </>
  );
}
