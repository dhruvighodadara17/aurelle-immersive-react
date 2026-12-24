import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./style.css";

const query = new URLSearchParams(window.location.search);
const Still = import.meta.env.DEV && query.has("still") ? lazy(() => import("./dev/Still")) : null;

createRoot(document.getElementById("root")).render(
  Still ? <Suspense fallback={null}><Still query={query} /></Suspense> : <App />,
);
