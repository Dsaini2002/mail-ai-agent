import { NavLink } from "react-router-dom";
import { features } from "../features/registry.js";
import { signIn, signOut } from "../api.js";
import "./nav.css";

export default function Nav({ user }) {
  return (
    <nav className="nav">
      <NavLink to="/" end className="nav-brand">✉️ AI Mail Agent</NavLink>
      <div className="nav-links">
        {features.filter((f) => f.nav).map((f) => (
          <NavLink key={f.path} to={f.path}>{f.name}</NavLink>
        ))}
        <NavLink to="/features" end>All features</NavLink>
        <NavLink to="/memory">Memory</NavLink>
      </div>
      <div className="nav-user">
        {user ? (
          <>
            {user.picture && <img src={user.picture} alt="" referrerPolicy="no-referrer" />}
            <button onClick={() => signOut().then(() => location.reload())}>Sign out</button>
          </>
        ) : user === null ? (
          <button className="primary" onClick={signIn}>Sign in with Google</button>
        ) : null}
      </div>
    </nav>
  );
}
