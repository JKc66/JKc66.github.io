// Main script entrypoint; bundled and minified into every page at build time.

import { initBoard } from "./board.js";
import { initFooter } from "./footer.js";
import { initGithub } from "./github.js";
import { initInstagram } from "./instagram.js";
import { initNav } from "./nav.js";
import { initReveal } from "./reveal.js";
import { initTheme } from "./theme.js";

initTheme();
initNav();
initInstagram();
initReveal();
initBoard();
initGithub();
initFooter();
