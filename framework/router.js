// Runs the handler for the current hash on load and on every hash change.
// Unknown paths fall back to "/" so a typo in the URL still shows the app.
export function startRouter(routes, dispatch) {
  function handleRoute() {
    const path = window.location.hash.slice(1) || "/";
    const handler = routes[path] || routes["/"];
    if (!handler) return;

    handler(dispatch);
  }

  window.addEventListener("hashchange", handleRoute);
  handleRoute();
}

// Changing the hash fires "hashchange", so the route handler runs as if a link was clicked.
export function navigate(path) {
  window.location.hash = path;
}
