// Main script entrypoint; bundled and minified into every page at build time.

import { initBoard } from "./board.js";
import { initBuilds } from "./builds.js";
import { initCopy } from "./copy.js";
import { initDevices } from "./devices.js";
import { initFooter } from "./footer.js";
import { initGithub } from "./github.js";
import { initInstagram } from "./instagram.js";
import { initLightbox } from "./lightbox.js";
import { initNav } from "./nav.js";
import { initReveal } from "./reveal.js";
import { initTheme } from "./theme.js";
import { initThumbs } from "./thumbs.js";
import { initLangTransition } from "./transitions.js";
import { initWebMcp } from "./webmcp.js";

initTheme();
initNav();
initInstagram();
initReveal();
initBoard();
initBuilds();
initDevices();
initThumbs();
initLightbox();
initLangTransition();
initGithub();
initFooter();
initWebMcp();
initCopy();
