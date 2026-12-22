"use strict";

(function () {
  let currentPath;
  function dispatch() {
    if (currentPath === location.pathname) return;
    currentPath = location.pathname;
    // Also run on exit, so both observers stop before the next page hydrates.
    window.RU_Profile.run().catch((err) => console.warn("[unhider] profile run failed", err));
    window.RU_Thread.run();
  }

  // currententrychange runs after the URL commits, including pushState and
  // replaceState calls from Reddit's main world. Ignore hash-only changes.
  if (window.navigation) {
    window.navigation.addEventListener("currententrychange", dispatch);
  } else {
    window.addEventListener("popstate", dispatch);
    const checkVisible = () => { if (!document.hidden) dispatch(); };
    setInterval(checkVisible, 500);
    document.addEventListener("visibilitychange", checkVisible);
  }
  dispatch();
})();
