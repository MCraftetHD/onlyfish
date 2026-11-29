/* ==========================================================
   OnlyFish - Theme-Umschalter (hell / dunkel)

   Die Wahl liegt in localStorage unter "onlyfish.theme".
   Ist nichts gespeichert, entscheidet die Systemeinstellung
   (prefers-color-scheme).

   Wichtig: applyTheme() laeuft schon im <head> (inline, winzig),
   damit die Seite nicht erst weiss aufblitzt und dann dunkel wird.
   ========================================================== */
(function () {
  "use strict";

  var KEY = "onlyfish.theme";
  var root = document.documentElement;

  function stored() {
    try {
      var v = localStorage.getItem(KEY);
      return v === "dark" || v === "light" ? v : null;
    } catch (e) { return null; }
  }

  function systemPrefersDark() {
    try {
      return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    } catch (e) { return false; }
  }

  /** Aktuell aktives Theme. */
  function current() {
    return root.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  /** Theme setzen und merken. */
  function apply(theme, remember) {
    if (theme === "dark") root.setAttribute("data-theme", "dark");
    else root.removeAttribute("data-theme");

    /* Farbe der Browser-Leiste (Android/iOS) mitziehen */
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0b1220" : "#00aff0");

    if (remember) {
      try { localStorage.setItem(KEY, theme); } catch (e) { }
    }
    syncButtons(theme);
  }

  function toggle() {
    apply(current() === "dark" ? "light" : "dark", true);
  }

  function syncButtons(theme) {
    var dark = theme === "dark";
    var btns = document.querySelectorAll(".theme-toggle");
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute("aria-pressed", dark ? "true" : "false");
      btns[i].setAttribute("aria-label", dark ? "Zu hellem Design wechseln" : "Zu dunklem Design wechseln");
      btns[i].title = btns[i].getAttribute("aria-label");
    }
  }

  /* --- Start --- */
  apply(stored() || (systemPrefersDark() ? "dark" : "light"), false);

  /* Wenn der Nutzer nie selbst gewaehlt hat, der Systemwechsel aber
     live passiert, folgen wir weiter. */
  try {
    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      var onChange = function (e) {
        if (!stored()) apply(e.matches ? "dark" : "light", false);
      };
      if (mq.addEventListener) mq.addEventListener("change", onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  } catch (e) { }

  /* Listener binden. Wichtig: nicht blind auf DOMContentLoaded warten -
     laedt das Skript spaeter (defer, nachgeladen, Test), ist das Event
     schon durch und der Knopf bliebe tot. */
  function initButtons() {
    syncButtons(current());
    var btns = document.querySelectorAll(".theme-toggle");
    for (var i = 0; i < btns.length; i++) {
      if (btns[i].getAttribute("data-theme-bound")) continue;   /* kein Doppel-Binden */
      btns[i].setAttribute("data-theme-bound", "1");
      btns[i].addEventListener("click", toggle);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initButtons);
  } else {
    initButtons();
  }
  /* Falls die Knoepfe erst spaeter eingefuegt werden */
  document.addEventListener("click", function (e) {
    var t = e.target;
    while (t && t !== document) {
      if (t.classList && t.classList.contains("theme-toggle")) {
        if (!t.getAttribute("data-theme-bound")) toggle();
        return;
      }
      t = t.parentNode;
    }
  });

  /* Fuer Tests und andere Skripte */
  window.OnlyFishTheme = {
    current: current,
    apply: apply,
    toggle: toggle,
    hasStored: function () { return stored() !== null; }
  };
})();
