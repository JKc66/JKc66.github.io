// Copy buttons: any button with data-copy puts that text on the clipboard and shows a check for a moment.
export function initCopy() {
  const ar = document.documentElement.lang === "ar";
  document.querySelectorAll("[data-copy]").forEach((button) => {
    const live = button.querySelector(".sr");
    let timer;
    button.addEventListener("click", async () => {
      let said = ar ? "نُسخ" : "Copied";
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
      } catch {
        // No clipboard access: select the command so it can be copied by hand.
        const code = button.parentElement?.querySelector("code");
        if (code) getSelection()?.selectAllChildren(code);
        said = ar ? "حُدّد" : "Selected";
      }
      // Restart the pop on repeat clicks.
      button.classList.remove("done");
      requestAnimationFrame(() => button.classList.add("done"));
      if (live) live.textContent = said;
      clearTimeout(timer);
      timer = setTimeout(() => {
        button.classList.remove("done");
        if (live) live.textContent = "";
      }, 1600);
    });
  });
}
