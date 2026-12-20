import { mount } from "./dom.js";
import { startRouter } from "./router.js";

// The one entry point: the framework owns rendering, routing and global events,
// and calls the user's view, route handlers and event handlers.
export function createApp({ root, store, view, routes = {}, events = {} }) {
  function render() {
    mount(view(store.getState(), store.dispatch), root);
  }

  store.subscribe(render);
  render();

  // Window-level events (scroll, global keys...) that no single element owns.
  for (const eventName in events) {
    const handler = events[eventName];
    window.addEventListener(eventName, (event) => handler(event, store.dispatch));
  }

  startRouter(routes, store.dispatch);
}
