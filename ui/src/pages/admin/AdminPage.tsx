// The admin's pages (cases, a case, settings) under one bar: it stays in
// place from one to the other, only the content below changes.

import { Outlet } from "react-router";
import { Copyright } from "../../components/Copyright";
import { AdminTop } from "./AdminTop";

export function AdminPage() {
  return (
    <main className="page admin">
      <AdminTop />
      <Outlet />
      <Copyright />
    </main>
  );
}
