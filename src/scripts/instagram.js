// Lazy Instagram embed loader: keeps the static photo visible until near the viewport or tapped.
export function initInstagram() {
  const triggers = document.querySelectorAll("[data-ig]");
  if (!triggers.length) return;

  const loadEmbed = (button) => {
    if (button.dataset.on) return;
    button.dataset.on = "1";

    const url = button.dataset.ig;
    const quote = document.createElement("blockquote");
    quote.className = "instagram-media";
    quote.setAttribute("data-instgrm-permalink", `${url}?utm_source=ig_embed`);
    quote.setAttribute("data-instgrm-version", "14");

    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.target = "_blank";
    anchor.rel = "noopener";
    anchor.textContent = "View this post on Instagram";
    quote.append(anchor);
    button.after(quote);

    // Blocked or offline: keep the photo and drop the empty embed space
    const box = button.closest(".ig-box");
    if (box) {
      setTimeout(() => {
        if (!box.querySelector("iframe")) box.classList.add("off");
      }, 10000);
    }

    if (window.instgrm) {
      window.instgrm.Embeds.process();
      return;
    }
    if (document.getElementById("ig-js")) return;

    const script = document.createElement("script");
    script.id = "ig-js";
    script.async = true;
    script.src = "https://www.instagram.com/embed.js";
    document.body.append(script);
  };

  for (const button of triggers) {
    button.addEventListener("click", () => loadEmbed(button));
  }

  const watch = () => {
    if (!("IntersectionObserver" in window)) {
      triggers.forEach(loadEmbed);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            observer.unobserve(entry.target);
            loadEmbed(entry.target);
          }
        });
      },
      { rootMargin: "150% 0px" },
    );
    for (const button of triggers) {
      observer.observe(button);
    }
  };

  if (document.readyState === "complete") watch();
  else addEventListener("load", watch, { once: true });
}
