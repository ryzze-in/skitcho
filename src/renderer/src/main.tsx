import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";
import { applyLanguage, applyTheme, loadLanguage, loadTheme } from "./lib/preferences";

applyTheme(loadTheme());
applyLanguage(loadLanguage());

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
