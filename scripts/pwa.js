/*
 * Progressive web app wiring: service-worker registration, the "Install"
 * button, and the "new version available" prompt.
 *
 * Kept separate from main.js so the app logic stays free of platform plumbing.
 */

(function () {
  "use strict";

  // Service workers need a secure context. On file:// or plain http this is a
  // no-op, so the app still runs normally while you develop locally.
  const supported = "serviceWorker" in navigator;

  /* ---------------------------------------------------------------
   * 1. Register the worker and watch for updates
   * --------------------------------------------------------------- */
  if (supported) {
    window.addEventListener("load", function () {
      navigator.serviceWorker
        .register("service-worker.js")
        .then(function (registration) {
          registration.addEventListener("updatefound", function () {
            const incoming = registration.installing;
            if (!incoming) return;

            incoming.addEventListener("statechange", function () {
              // A new worker is waiting and an old one is still in control,
              // which means the user is looking at a stale version.
              if (incoming.state === "installed" && navigator.serviceWorker.controller) {
                showUpdateBanner(registration);
              }
            });
          });
        })
        .catch(function () {
          /* Registration failing should never break the app. */
        });

      // Reload once, after the new worker takes over.
      let reloading = false;
      const hadController = !!navigator.serviceWorker.controller;

      navigator.serviceWorker.addEventListener("controllerchange", function () {
        // On a first visit nothing controlled the page before, so taking
        // control is not an update and the page must not reload.
        if (!hadController || reloading) return;
        reloading = true;
        window.location.reload();
      });
    });
  }

  /* ---------------------------------------------------------------
   * 2. Install button
   * --------------------------------------------------------------- */
  let deferredPrompt = null;
  const installButton = document.getElementById("install-app");

  window.addEventListener("beforeinstallprompt", function (event) {
    // Chrome and Edge fire this when the app meets the install criteria.
    event.preventDefault();
    deferredPrompt = event;
    if (installButton) installButton.hidden = false;
  });

  if (installButton) {
    installButton.addEventListener("click", function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.finally(function () {
        deferredPrompt = null;
        installButton.hidden = true;
      });
    });
  }

  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    if (installButton) installButton.hidden = true;
  });

  /* ---------------------------------------------------------------
   * 3. Update banner
   * --------------------------------------------------------------- */
  function showUpdateBanner(registration) {
    if (document.getElementById("update-banner")) return;

    const banner = document.createElement("div");
    banner.id = "update-banner";
    banner.className = "update-banner";
    banner.setAttribute("role", "status");

    const message = document.createElement("span");
    message.textContent = "A new version is available.";

    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.className = "btn btn-primary";
    refresh.textContent = "Refresh";
    refresh.addEventListener("click", function () {
      if (registration.waiting) registration.waiting.postMessage("SKIP_WAITING");
    });

    const dismiss = document.createElement("button");
    dismiss.type = "button";
    dismiss.className = "update-banner__dismiss";
    dismiss.setAttribute("aria-label", "Dismiss update notice");
    dismiss.textContent = "\u00d7";
    dismiss.addEventListener("click", function () {
      banner.remove();
    });

    banner.append(message, refresh, dismiss);
    document.body.appendChild(banner);
  }
})();
