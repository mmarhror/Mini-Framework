import { createVnode } from "../../framework/dom.js";

function FilterLink(href, label, isSelected) {
  return createVnode(
    "li",
    {},
    createVnode("a", { href: href, class: isSelected ? "selected" : "" }, label),
  );
}

export default function Footer(dispatch, { todos, filter }) {
  const activeCount = todos.filter((todo) => !todo.completed).length;
  const hasCompleted = todos.some((todo) => todo.completed);

  return createVnode(
    "footer",
    { class: "footer", "data-testid": "footer" },
    // Todo count
    createVnode(
      "span",
      { class: "todo-count" },
      `${activeCount} ${activeCount === 1 ? "item left!" : "items left!"}`,
    ),

    // Filters
    createVnode(
      "ul",
      { class: "filters" },
      FilterLink("#/", "All", filter === "all"),
      FilterLink("#/active", "Active", filter === "active"),
      FilterLink("#/completed", "Completed", filter === "completed"),
    ),

    // Button
    createVnode(
      "button",
      {
        class: "clear-completed",
        onClick: () => {
          if (!hasCompleted) return;
          dispatch("clearCompletedTodos");
        },
      },
      "Clear completed",
    ),
  );
}
