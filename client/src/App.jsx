import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useLocation,
} from "react-router-dom";
import CreateLink from "./pages/CreateLink";
import PayPage from "./pages/PayPage";
import Dashboard from "./pages/Dashboard";
import { NotificationProvider } from "./context/NotificationContext";
import NotificationBell from "./components/NotificationBell";
import ToastNotification from "./components/ToastNotification";

function Shell() {
  const location = useLocation();
  const isPayPage = location.pathname.startsWith("/pay/");

  if (isPayPage)
    return (
      <Routes>
        <Route path="/pay/:slug" element={<PayPage />} />
      </Routes>
    );

  return (
    <NotificationProvider>
    <div className="min-h-screen bg-ink text-white">
      <nav className="sticky top-0 z-10 border-b border-white/5 bg-ink/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link
            to="/dashboard"
            className="flex items-center gap-3 text-lg font-semibold tracking-tight"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-lime text-ink">
              ✳
            </span>
            Pay<span className="text-lime">Link</span>
          </Link>
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-panel p-1 text-sm">
            <Link
              to="/dashboard"
              className={`rounded-full px-4 py-2 transition ${location.pathname !== "/create" ? "bg-lime font-semibold text-ink" : "text-muted hover:text-white"}`}
            >
              Dashboard
            </Link>
            <Link
              to="/create"
              className={`rounded-full px-4 py-2 transition ${location.pathname === "/create" ? "bg-lime font-semibold text-ink" : "text-muted hover:text-white"}`}
            >
              Create link
            </Link>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden text-xs text-muted sm:block">
              M‑Pesa payments · KES
            </span>
            <NotificationBell />
          </div>
        </div>
      </nav>
      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/create" element={<CreateLink />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </main>
      <ToastNotification />
    </div>
    </NotificationProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  );
}
