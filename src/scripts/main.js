// Main script entrypoint; bundled and minified into every page at build time.
import { initTheme } from "./theme.js";
import { initNav } from "./nav.js";
import { initInstagram } from "./instagram.js";
import { initReveal } from "./reveal.js";
import { initBoard } from "./board.js";
import { initFooter } from "./footer.js";

initTheme();
initNav();
initInstagram();
initReveal();
initBoard();
initFooter();
