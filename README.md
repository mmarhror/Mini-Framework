# Mini-Framework

A small JavaScript framework with no dependencies. It gives you:

- **DOM abstraction**: describe the page as plain objects (a virtual DOM). The framework builds the real DOM and later changes only what differs.
- **State management**: one store that holds all app data. Every part of the app reads it and changes it through named actions.
- **Routing**: keeps the URL hash and the state in sync.
- **Event handling**: attach events as element attributes (`onClick`) or as app-level events (`scroll`, `keydown`). You never call `addEventListener` yourself.

The repo also contains a TodoMVC app built with the framework (`app/`).

## Running

Browsers block ES modules on `file://`, so serve the root folder over HTTP:

```sh
npx serve .
# or
python3 -m http.server 8000
```

Then open the printed URL (for example `http://localhost:8000`).

## Folder structure

```
framework/
  app.js     createApp: the entry point that wires everything together
  dom.js     createVnode, rendering and diffing
  state.js   createState: the store
  router.js  startRouter, navigate
app/         TodoMVC built with the framework
index.html   loads app/app.js
```

## Quick start

`index.html` needs an element for the app to replace and a module script:

```html
<div id="root"></div>
<script type="module" src="/app/app.js"></script>
```

`app/app.js`:

```js
import { createVnode } from "../framework/dom.js";
import { createState } from "../framework/state.js";
import { createApp } from "../framework/app.js";

const store = createState(
  { count: 0 },
  {
    increment(state) {
      return { ...state, count: state.count + 1 };
    },
  },
);

function Counter(state, dispatch) {
  return createVnode(
    "div",
    { class: "counter" },
    createVnode("p", {}, `Count: ${state.count}`),
    createVnode("button", { onClick: () => dispatch("increment") }, "+1"),
  );
}

createApp({ root: "root", store: store, view: Counter });
```

You never call render yourself. `createApp` calls `Counter` with the current state. Every `dispatch` changes the state, and the framework calls `Counter` again and updates the page. This is the inversion of control that makes it a framework and not a library: **you describe, the framework calls you.**

## Creating an element

`createVnode(tag, attrs, ...children)` returns a virtual node: a plain object that describes one element.

```js
createVnode("div", {}, "Hello");
```

This returns:

```json
{
  "type": "element",
  "tag": "div",
  "attrs": {},
  "children": [{ "type": "text", "value": "Hello" }]
}
```

It becomes `<div>Hello</div>` on the page.

Children rules:

- Strings and numbers become text nodes.
- `null`, `undefined`, `true` and `false` are skipped, so `condition && createVnode(...)` shows an element only when `condition` is true.
- Arrays are flattened, so you can pass `items.map(...)` directly.

## Adding attributes

The second argument holds the attributes:

```js
createVnode("input", {
  type: "text",
  class: "new-todo",
  id: "todo-input",
  placeholder: "What needs to be done?",
  "data-testid": "header",
});
```

- Most attributes are set with `setAttribute`, so use HTML names (`class`, `for`, `data-*`, `aria-*`).
- A value of `false`, `null` or `undefined` removes the attribute. So `hidden: false` shows the element.
- `checked`, `disabled`, `selected` and `value` are set as DOM properties (`input.checked = true`). The HTML attribute only sets the initial value. The property is what the browser shows after the user has typed or clicked.

Reserved attributes (never put on the element):

- `key`: identifies an item in a list (see "Lists and keys").
- `onMount`: a function called with the real DOM element after the element is first added to the page. Use it for things like focusing an input:

```js
createVnode("input", { onMount: (elem) => elem.focus() });
```

## Nesting elements

Pass children after the attributes. Children can be other vnodes, text or arrays:

```js
createVnode(
  "div",
  { class: "nameSubm" },
  createVnode("input", { type: "text", placeholder: "Insert Name" }),
  createVnode("input", { type: "submit", placeholder: "Submit" }),
);
```

Split big trees into functions ("components") that return vnodes:

```js
function Item(todo) {
  return createVnode("li", { key: todo.id }, todo.title);
}

function List(todos) {
  return createVnode("ul", { class: "todo-list" }, todos.map(Item));
}
```

## Creating an event

### Element events

Any attribute that starts with `on` is an event. The rest of the name, in lower case, is the DOM event name:

```js
createVnode("button", { onClick: () => dispatch("increment") }, "+1");

createVnode("input", {
  onKeydown: (event) => {
    if (event.key !== "Enter") return;
    dispatch("addTodo", event.target.value);
  },
});
```

`onClick` and `onclick` both listen to `click`. `onDblclick` listens to `dblclick`, `onBlur` to `blur`, and so on. The handler receives the native event.

### App-level events

Events that no single element owns, like page scroll or global shortcuts, go in `createApp`'s `events` option. Each handler receives the event and `dispatch`:

```js
createApp({
  root: "root",
  store: store,
  view: App,
  events: {
    scroll: (event, dispatch) => dispatch("setScrollY", window.scrollY),
    keydown: (event, dispatch) => {
      if (event.key !== "Escape") return;
      dispatch("cancelEditing");
    },
  },
});
```

## State management

`createState(initialState, actions)` creates the store.

- `initialState`: any object.
- `actions`: an object of functions shaped `(state, data) => newState`. They must return a **new** object and never change the old one.

```js
const store = createState(
  { todos: [], filter: "all" },
  {
    addTodo(state, title) {
      return { ...state, todos: [...state.todos, { id: Date.now(), title }] };
    },
    setFilter(state, filter) {
      return { ...state, filter: filter };
    },
  },
);
```

Store methods:

- `store.dispatch(actionName, data)`: runs the action and stores the result. Every subscriber then runs, so `createApp` re-renders.
- `store.getState()`: returns the current state.
- `store.subscribe(fn)`: calls `fn` after each change and returns an unsubscribe function. `createApp` already subscribes for you, so you only need this for extra side effects (for example saving to `localStorage`).

Why actions return new objects: the store skips re-rendering when an action returns the same object. Copying also keeps the old state intact, so it is easy to compare and debug.

There is one store for the whole app, so every page and component reads the same data. Pass `state` and `dispatch` down from the view function to the components that need them.

## Routing

Routes are keyed by the part of the URL after `#`. Each handler receives `dispatch` and usually turns the URL into state:

```js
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
```

- Route handlers run on page load and every time the hash changes.
- An unknown path falls back to the `"/"` handler.
- Change the route with a normal link (`createVnode("a", { href: "#/active" }, "Active")`) or from code:

```js
import { navigate } from "../framework/router.js";

createVnode("button", { onClick: () => navigate("/completed") }, "Show done");
```

The view reads the filter from **state**, never from the URL. The URL changes the state, and the state drives the page. So the back button, a refresh and a shared link all show the same screen.

## How it works

### Render and diff (virtual DOM)

1. On first render, `mount` turns the vnode tree into real DOM nodes and puts them in place of the `#root` element. Each vnode keeps a reference to its real node in `vnode.dom`.
2. After each `dispatch`, the view runs again and returns a new tree. `mount` compares it with the previous tree:
   - **Different tag or type**: the old node is replaced.
   - **Same tag**: the node is kept. Only changed attributes and events are updated, and then the children are compared.
   - **Text**: the text is updated only if it changed.
3. Only those differences touch the real DOM. DOM operations are slow and can reset focus or input, so updating only what changed keeps the page fast. The user's cursor and typed text stay in place.

### Lists and keys

By default, children are compared by position. If you remove the first item of a list, every later item looks "changed" and gets updated.

Give each list item a unique `key` (for example a database id):

```js
todos.map((todo) => createVnode("li", { key: todo.id }, todo.title));
```

With keys, the framework matches old and new items by key. It moves, adds or removes only the real nodes that need it.

- Give keys to **all** children of a list or to **none**. Mixing them, or mixing keyed elements with text, prints `Missing key` and falls back to comparing by position.
- Keys must be unique among siblings, or the framework prints `Duplicate key`.

### Events

Event attributes are passed to `addEventListener` inside the framework. When a handler changes between renders, the framework removes the old listener and adds the new one, so a handler always sees the latest data.
