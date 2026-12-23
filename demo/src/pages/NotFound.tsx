import { Link } from "react-router";
import { usePageTitle } from "../lib/title";

export default function NotFound() {
  usePageTitle("Page not found");
  return (
    <div className="wrap plain-page">
      <h1>This page does not exist</h1>
      <p>
        The address may be out of date. Go to the{" "}
        <Link to="/docs/installation">documentation</Link> or{" "}
        <Link to="/">start over</Link>.
      </p>
    </div>
  );
}
