import { swapTheme } from "./transitions.js";

// Theme toggle: dark for new visitors (set in head), remembers user's choice.
export function initTheme() {
  const root = document.documentElement;
  const isDark = () =>
    (root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";

  const btn = document.getElementById("theme");
  const paint = () => {
    const dark = isDark();
    if (btn) {
      btn.setAttribute(
        "aria-label",
        root.lang === "ar"
          ? dark
            ? "التبديل إلى المظهر الفاتح"
            : "التبديل إلى المظهر الداكن"
          : dark
            ? "Switch to light theme"
            : "Switch to dark theme",
      );
    }
    document.querySelectorAll("meta[name=theme-color]").forEach((meta) => {
      meta.content = dark ? "#111111" : "#f7f6f3";
    });
  };

  paint();
  if (!btn) return;

  btn.addEventListener("click", () => {
    swapTheme(() => {
      root.dataset.theme = isDark() ? "light" : "dark";
      try {
        localStorage.setItem("theme", root.dataset.theme);
      } catch {}
      paint();
    }, btn);
  });
}
