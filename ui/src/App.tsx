// The app's pages: the admin's, and her calendar. The admin's are loaded apart:
// her phone does not download them.

import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { Loading } from "./components/Notice";
import { Toasts } from "./components/Toasts";
import { Calendar } from "./pages/visitor/Calendar";
import { CaseView } from "./pages/visitor/CaseView";
import { MemoriesView } from "./pages/visitor/MemoriesView";
import { SouvenirsView } from "./pages/visitor/SouvenirsView";
import { VisitorShell } from "./pages/visitor/VisitorShell";

const AdminRoutes = lazy(() => import("./pages/admin/AdminRoutes"));

export function App() {
  return (
    <BrowserRouter>
      <Toasts />
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={<Loading />}>
              <AdminRoutes />
            </Suspense>
          }
        />
        <Route element={<VisitorShell />}>
          <Route path="/" element={<Calendar />}>
            <Route path="case/:n" element={<CaseView />} />
            <Route path="memories" element={<MemoriesView />} />
            <Route path="souvenirs" element={<SouvenirsView />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
