import React from "react";
import ReactDOM from "react-dom/client";
import { DiagnosticsDashboard } from "./diagnostics/DiagnosticsDashboard";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <DiagnosticsDashboard />
  </React.StrictMode>
);
