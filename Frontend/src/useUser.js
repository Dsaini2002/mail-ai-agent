import { useEffect, useState } from "react";
import { getUser } from "./api.js";

// Signed-in Google user (or null)
export function useUser() {
  const [user, setUser] = useState(undefined); // undefined = still loading
  useEffect(() => {
    getUser().then(setUser).catch(() => setUser(null));
  }, []);
  return user;
}
