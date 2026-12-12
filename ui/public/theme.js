// Before the page paints: the theme picked with the moon in this browser,
// else the device's, exactly as src/lib/theme.ts reads them, so the page
// does not flash from one to the other.
(function () {
  var picked = null;
  try {
    picked = localStorage.getItem("quarante-theme");
  } catch (e) {
    // No storage: the device's.
  }
  var isPicked = picked === "dark" || picked === "notebook";
  var isDark = isPicked ? picked === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = isDark ? "dark" : "notebook";
})();
