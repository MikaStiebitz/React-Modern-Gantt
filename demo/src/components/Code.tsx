import { Check, Copy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { highlight } from "../lib/highlight";

export function CopyButton({
  text,
  label = "Copy",
}: {
  text: string;
  label?: string;
}) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <button
      type="button"
      className="copy"
      onClick={() =>
        navigator.clipboard.writeText(text).then(
          () => setState("done"),
          () => setState("failed"),
        )
      }
    >
      {state === "done" ? <Check aria-hidden /> : <Copy aria-hidden />}
      <span aria-live="polite">
        {state === "done"
          ? "Copied"
          : state === "failed"
            ? "Select it by hand"
            : label}
      </span>
    </button>
  );
}

export function Code({
  code,
  language = "tsx",
  copy = true,
}: {
  code: string;
  language?: string;
  copy?: boolean;
}) {
  const html = useMemo(() => highlight(code, language), [code, language]);
  return (
    <div className="code">
      <pre tabIndex={0} aria-label="Code">
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
      {copy && <CopyButton text={code} />}
    </div>
  );
}

export function Install() {
  const command = "npm install react-modern-gantt";
  return (
    <div className="install">
      <code>{command}</code>
      <CopyButton text={command} />
    </div>
  );
}
