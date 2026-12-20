import { createVnode } from "../framework/dom.js";
import { createApp } from "../framework/app.js";

import { store } from "./store.js";

import Header from "./components/header.js";
import Main from "./components/main.js";
import Footer from "./components/footer.js";

function App(state, dispatch) {
  return createVnode(
    "section",
    { class: "todoapp", id: "root" },
    Header(dispatch),
    Main(dispatch, state),
    state.todos.length > 0 && Footer(dispatch, state),
  );
}

createApp({
  root: "root",
  store: store,
  view: App,
  routes: {
    "/": (dispatch) => dispatch("setFilter", "all"),
    "/active": (dispatch) => dispatch("setFilter", "active"),
    "/completed": (dispatch) => dispatch("setFilter", "completed"),
  },
});
