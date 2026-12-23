import React, { useRef } from "react";
import { useIsomorphicLayoutEffect } from "../../hooks/internal";

const ALLOWED = new Set(
  (
    "svg g path circle ellipse rect line polyline polygon text tspan defs use " +
    "symbol title lineargradient radialgradient stop clippath mask " +
    "span i b em strong img"
  ).split(" "),
);

function isSafeAttribute(name: string, value: string): boolean {
  const key = name.toLowerCase();
  if (key.startsWith("on")) return false;
  if (key === "href" || key === "xlink:href") return value.startsWith("#");
  if (key === "src") {
    return /^(https?:\/\/|\/|\.|data:image\/)/i.test(value.trim());
  }
  return !/url\(\s*['"]?\s*(?!#)/i.test(value);
}

/** Copies only known elements and attributes. Everything else is dropped. */
function copySafely(source: Node, target: Element): void {
  source.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      target.append(node.textContent ?? "");
      return;
    }
    if (
      !(node instanceof Element) ||
      !ALLOWED.has(node.localName.toLowerCase())
    )
      return;
    const copy = document.createElementNS(node.namespaceURI, node.localName);
    [...node.attributes].forEach(({ name, value }) => {
      if (isSafeAttribute(name, value)) copy.setAttribute(name, value);
    });
    copySafely(node, copy);
    target.append(copy);
  });
}

/** Icon of a group: plain text such as an emoji, or SVG markup. */
const GroupIcon: React.FC<{ icon: string }> = ({ icon }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const isMarkup = icon.includes("<");

  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    if (!element || !isMarkup) return;
    // A parsed document is inert: nothing in it runs or loads.
    const { body } = new DOMParser().parseFromString(icon, "text/html");
    element.replaceChildren();
    copySafely(body, element);
  }, [icon, isMarkup]);

  return (
    <span
      key={isMarkup ? "markup" : "text"}
      ref={ref}
      className="rmg-task-group-icon"
      data-rmg-component="task-group-icon"
      aria-hidden="true"
    >
      {isMarkup ? null : icon}
    </span>
  );
};

export default GroupIcon;
