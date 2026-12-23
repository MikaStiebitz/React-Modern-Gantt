import { marked, type MarkedToken, type Token } from "marked";
import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";
import { Code } from "../components/Code";
import { Example } from "./Example";
import { toAnchor } from "./pages";
import { PropList } from "./PropList";

function inline(tokens: Token[] | undefined): ReactNode {
  return (tokens as MarkedToken[] | undefined)?.map((token, index) => {
    switch (token.type) {
      case "codespan":
        return <code key={index}>{token.text}</code>;
      case "strong":
        return <strong key={index}>{inline(token.tokens)}</strong>;
      case "em":
        return <em key={index}>{inline(token.tokens)}</em>;
      case "link":
        return token.href.startsWith("/") && !token.href.includes(".") ? (
          <Link key={index} to={token.href}>
            {inline(token.tokens)}
          </Link>
        ) : (
          <a key={index} href={token.href}>
            {inline(token.tokens)}
          </a>
        );
      case "text":
      case "escape":
        return <Fragment key={index}>{token.text}</Fragment>;
      default:
        return token.raw;
    }
  });
}

function block(token: MarkedToken, index: number): ReactNode {
  switch (token.type) {
    case "heading": {
      if (token.depth === 1) return <h1 key={index}>{inline(token.tokens)}</h1>;
      const Tag = token.depth === 2 ? "h2" : "h3";
      const id = toAnchor(token.text);
      return (
        <Tag key={index} id={id}>
          <a href={`#${id}`}>{inline(token.tokens)}</a>
        </Tag>
      );
    }
    case "paragraph":
      return (
        <p key={index} className={index === 2 ? "lead" : undefined}>
          {inline(token.tokens)}
        </p>
      );
    case "code": {
      const [language, name] = (token.lang ?? "").split(" ");
      if (language === "example")
        return <Example key={index} name={name} code={token.text} />;
      if (language === "props") return <PropList key={index} />;
      return <Code key={index} code={token.text} language={language} />;
    }
    case "list": {
      const Tag = token.ordered ? "ol" : "ul";
      return (
        <Tag key={index}>
          {token.items.map((item, i) => (
            <li key={i}>
              {(item.tokens as MarkedToken[]).map((child, c) =>
                child.type === "text" ? (
                  <Fragment key={c}>{inline(child.tokens)}</Fragment>
                ) : (
                  block(child, c)
                ),
              )}
            </li>
          ))}
        </Tag>
      );
    }
    case "table":
      return (
        <div
          key={index}
          className="table-scroll"
          tabIndex={0}
          role="group"
          aria-label="Table"
        >
          <table>
            <thead>
              <tr>
                {token.header.map((cell, i) => (
                  <th key={i} scope="col">
                    {inline(cell.tokens)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {token.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, i) => (
                    <td key={i}>{inline(cell.tokens)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return null;
  }
}

/** The part of Markdown that the docs use. Raw HTML is left out on purpose. */
export function Markdown({ text }: { text: string }) {
  return (marked.lexer(text) as MarkedToken[]).map(block);
}
