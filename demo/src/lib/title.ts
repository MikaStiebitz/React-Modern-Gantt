import { useEffect } from "react";

export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title
      ? `${title} | React Modern Gantt`
      : "React Modern Gantt";
  }, [title]);
}
