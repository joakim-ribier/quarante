// The admin's pages, under /admin (App).

import { Navigate, Route, Routes } from "react-router";
import "../../styles/tailwind.css";
import { AdminPage } from "./AdminPage";
import { AdminShell } from "./AdminShell";
import { CaseEdit } from "./CaseEdit";
import { CaseList } from "./CaseList";
import { Preview } from "./Preview";
import { SettingsPage } from "./SettingsPage";

export default function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AdminShell />}>
        <Route element={<AdminPage />}>
          <Route index element={<CaseList />} />
          <Route path="reglages/:section?" element={<SettingsPage />} />
          <Route path="cases/:n" element={<CaseEdit />} />
        </Route>
        <Route path="cases/:n/apercu" element={<Preview />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
