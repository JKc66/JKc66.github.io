// Runs synchronously in <head> before first paint to prevent theme flash and enable JS reveal styles.
document.documentElement.classList.add("js");
let theme = "dark";
try {
  if (localStorage.getItem("theme") === "light") theme = "light";
} catch {}
document.documentElement.dataset.theme = theme;
