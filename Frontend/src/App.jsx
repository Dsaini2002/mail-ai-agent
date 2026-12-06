import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Setup from "./Setup.jsx";
import Greeting from "./Greeting.jsx";
import Nav from "./components/Nav.jsx";
import MemoryPage from "./memory/MemoryPage.jsx";
import { features, watchers } from "./features/registry.js";
import FeaturesHub from "./features/hub/FeaturesHub.jsx";
import Toasts from "./components/Toasts.jsx";
import { getSetupStatus } from "./api.js";
import { useUser } from "./useUser.js";

function MainApp() {
  const user = useUser();
  return (
    <BrowserRouter>
      <Nav user={user} />
      {watchers.map((W, i) => <W key={i} user={user} />)}
      <Toasts />
      <Routes>
        <Route path="/features" element={<FeaturesHub />} />
        <Route path="/" element={<Greeting />} />
        {features.map(({ path, Page }) => (
          <Route key={path} path={path} element={<Page user={user} />} />
        ))}
        <Route path="/memory" element={<MemoryPage user={user} />} />
      </Routes>
    </BrowserRouter>
  );
}

export default function App() {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    let timer;
    const check = () =>
      getSetupStatus()
        .then(setStatus)
        .catch(() => {
          setStatus({ error: true });
          timer = setTimeout(check, 2000); // keep retrying until the backend is up
        });
    check();
    return () => clearTimeout(timer);
  }, []);

  if (!status) return null;
  if (status.error) return <p className="setup-offline">Waiting for the backend… Start it with <code>npm run dev</code> in the Backend folder. This page will connect automatically.</p>;
  if (!status.done) return <Setup status={status} onDone={setStatus} />;

  return <MainApp />;
}
