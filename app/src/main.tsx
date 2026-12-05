import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/source-sans-3/400.css";
import "@fontsource/source-sans-3/400-italic.css";
import "@fontsource/source-sans-3/700.css";
import "@fontsource/source-sans-3/700-italic.css";
import "@fontsource/literata/400.css";
import "@fontsource/literata/400-italic.css";
import "@fontsource/literata/700.css";
import "@fontsource/literata/700-italic.css";
import "@fontsource/alegreya/400.css";
import "@fontsource/alegreya/400-italic.css";
import "@fontsource/alegreya/700.css";
import "@fontsource/alegreya/700-italic.css";
import "@fontsource/alegreya-sans/400.css";
import "@fontsource/alegreya-sans/400-italic.css";
import "@fontsource/alegreya-sans/700.css";
import "@fontsource/alegreya-sans/700-italic.css";
import "@fontsource/alegreya-sc/400.css";
import "@fontsource/alegreya-sc/700.css";
import "@fontsource/cinzel/400.css";
import "@fontsource/cinzel/700.css";
import "./index.css";
import App from "./App.tsx";
import { applySober, readSober } from "./ui/sober.ts";

applySober(readSober());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
