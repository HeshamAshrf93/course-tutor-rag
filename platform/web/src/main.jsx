import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { setupAppShell } from "./lib/host.js";
import "@fontsource-variable/alexandria";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "./styles.css";
import "./design.css";

setupAppShell();
createRoot(document.getElementById("root")).render(<App />);
