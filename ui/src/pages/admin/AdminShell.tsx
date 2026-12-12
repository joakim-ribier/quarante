// The admin's side: the login form until the session cookie is there, then
// the pages, which reach logout through useAdmin.

import { useEffect, useState } from "react";
import { Outlet, useOutletContext } from "react-router";
import { adminApi } from "../../api/admin";
import { Loading } from "../../components/Notice";
import { Login } from "./Login";
import "./admin.css";

interface Admin {
  logout: () => Promise<void>;
}

export function useAdmin(): Admin {
  return useOutletContext<Admin>();
}

export function AdminShell() {
  const [isLogged, setLogged] = useState<boolean | null>(null);

  useEffect(() => {
    adminApi.me().then(
      () => setLogged(true),
      () => setLogged(false),
    );
  }, []);

  if (isLogged === null) return <Loading />;
  if (!isLogged) return <Login onDone={() => setLogged(true)} />;

  const logout = async () => {
    // Logged out here whatever the server says: the cookie expires anyway.
    await adminApi.logout().catch(() => undefined);
    setLogged(false);
  };
  return <Outlet context={{ logout } satisfies Admin} />;
}
