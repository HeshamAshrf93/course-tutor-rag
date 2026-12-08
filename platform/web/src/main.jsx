import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { setupAppShell } from "./lib/host.js";
import "./styles.css";

setupAppShell();
createRoot(document.getElementById("root")).render(<App />);
