import { Link } from "react-router-dom";
import { features } from "../registry.js";
import "../../components/page.css";
import "./hub.css";

export default function FeaturesHub() {
  return (
    <main className="page hub">
      <div className="page-head"><div><h1>All features</h1><p>Everything Pip can do. You can also just ask Pip by voice.</p></div></div>
      <div className="hub-grid">
        {features.filter((f) => f.description).map((f) => (
          <Link key={f.path} to={f.path} className="hub-card">
            <span className="hub-icon">{f.icon}</span>
            <b>{f.name}</b>
            <span>{f.description}</span>
            {f.say && <em>Try: “{f.say}”</em>}
          </Link>
        ))}
      </div>
    </main>
  );
}
