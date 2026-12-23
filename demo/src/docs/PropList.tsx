import { useState } from "react";
import { PROPS } from "./props";

export function PropList() {
  const [filter, setFilter] = useState("");
  const words = filter.toLowerCase().trim();
  const shown = PROPS.filter(({ name, description, type }) =>
    `${name} ${description} ${type}`.toLowerCase().includes(words),
  );
  return (
    <div>
      <label className="prop-filter">
        <span>Filter {PROPS.length} props</span>
        <input
          type="search"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="For example drag, label or scroll"
        />
      </label>
      <dl className="props">
        {shown.map(({ name, type, isRequired, description }) => (
          <div key={name} id={name}>
            <dt>
              <code>{name}</code>
              <code>{type}</code>
              {isRequired && <span className="fine">required</span>}
            </dt>
            {description && <dd>{description.replace(/`/g, "")}</dd>}
          </div>
        ))}
      </dl>
      {shown.length === 0 && (
        <p>No prop matches “{filter}”. Try a shorter word.</p>
      )}
    </div>
  );
}
