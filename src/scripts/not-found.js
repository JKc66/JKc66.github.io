// 404 page open-circuit switch interaction: closes the loop and navigates home.
const sw = document.getElementById("sw");
if (sw) {
  sw.addEventListener("click", () => {
    if (sw.classList.contains("on")) return;
    sw.classList.add("on");
    setTimeout(() => {
      location.href = document.documentElement.lang === "ar" ? "/ar/" : "/";
    }, 1500);
  });
}
