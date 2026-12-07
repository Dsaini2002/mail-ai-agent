import { useEffect, useState } from "react";
import { getUser } from "./api.js";

// Signed-in Google user (or null). If any request says the sign-in ended, switch to signed-out.
export function useUser() {
  const [user, setUser] = useState(undefined); // undefined = still loading
  useEffect(() => {
    getUser().then(setUser).catch(() => setUser(null));
    const expired = () => setUser(null);
    window.addEventListener("auth-expired", expired);
    return () => window.removeEventListener("auth-expired", expired);
  }, []);
  return user;
}
