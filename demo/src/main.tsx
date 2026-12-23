import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import "@fontsource-variable/mona-sans/standard.css";
import "@fontsource/commit-mono/latin-400.css";
import "react-modern-gantt/styles.css";
import "./styles.css";
import { Layout } from "./components/Layout";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";

const Docs = lazy(() => import("./pages/Docs"));
const Playground = lazy(() => import("./pages/Playground"));
const Templates = lazy(() => import("./pages/Templates"));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Layout>
        <Suspense
          fallback={
            <div className="page-loading" role="status">
              Loading
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route
              path="/docs"
              element={<Navigate to="/docs/installation" replace />}
            />
            <Route path="/docs/:slug" element={<Docs />} />
            <Route path="/templates" element={<Templates />} />
            <Route path="/playground" element={<Playground />} />
            {/* Address of the documentation before version 1. */}
            <Route
              path="/components"
              element={<Navigate to="/docs/installation" replace />}
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </Layout>
    </BrowserRouter>
  </StrictMode>,
);
