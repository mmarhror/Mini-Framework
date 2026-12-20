// Creates a Virtual node.
export function createVnode(tag, attrs = {}, ...children) {
  return {
    type: "element",
    tag: tag,
    attrs: attrs,
    children: children
      .flat(Infinity)
      .filter(
        (child) =>
          child !== null && child !== undefined && typeof child !== "boolean",
      )
      .map((child) => {
        if (typeof child === "string" || typeof child === "number") {
          return { type: "text", value: child, dom: null };
        }
        return child;
      }),
  };
}

// RENDERING

// Attributes the framework reads itself and never puts on the element.
const reservedAttrs = new Set(["key", "onMount"]);

// Takes the Vnode and renders it into dom. then calls the onMount function.
function render(vnode) {
  if (vnode.type === "text") {
    const textNode = document.createTextNode(vnode.value);
    vnode.dom = textNode;

    return textNode;
  }

  // Creating the element in dom.
  const node = document.createElement(vnode.tag);

  // Set Attributes in all cases.
  for (const key in vnode.attrs) {
    if (reservedAttrs.has(key)) continue;

    addProp(node, key, vnode.attrs[key]);
  }
  // Append Children.
  vnode.children.forEach((vchild) => {
    node.appendChild(render(vchild));
  });

  vnode.dom = node;

  if (vnode.attrs.onMount) {
    const fn = vnode.attrs.onMount;
    requestAnimationFrame(() => fn(node));
  }

  return node;
}

// Last rendered tree per holder id, so several apps can live on one page.
const mountedTrees = new Map();

export function mount(vnode, holderId) {
  const currentVnode = mountedTrees.get(holderId);

  if (!currentVnode) {
    const success = initMount(vnode, holderId);
    if (!success) return;
  } else {
    patch(currentVnode.dom.parentNode, currentVnode, vnode);
  }

  mountedTrees.set(holderId, vnode);
}

// INITIAL MOUNT

function initMount(vnode, holderId) {
  const holder = document.getElementById(holderId);

  if (!holder) {
    console.warn(`element #${holderId} not found`);
    return false;
  }
  const node = render(vnode);

  const parent = holder.parentNode;
  parent.replaceChild(node, holder);

  return true;
}

// PATCHING
function patch(parent, oldNode, newNode) {
  // No new node: remove element
  if (!newNode) {
    oldNode.dom.remove();
    return;
  }

  // No old node: add element
  if (!oldNode) {
    const newElem = render(newNode);
    parent.appendChild(newElem);
    newNode.dom = newElem;
    return;
  }

  const oldElem = oldNode.dom;

  // Not same kind of nodes: replace
  if (!isSameKindNodes(oldNode, newNode)) {
    const newElem = render(newNode);
    parent.replaceChild(newElem, oldElem);
    newNode.dom = newElem;
    return;
  }

  // Same kind of nodes:

  newNode.dom = oldElem;

  // Patch text.
  if (oldNode.type === "text") {
    patchText(oldElem, oldNode, newNode);
    return;
  }

  // Patch element.
  patchElement(oldElem, oldNode, newNode);
}

function isSameKindNodes(oldNode, newNode) {
  return oldNode.type === newNode.type && oldNode.tag === newNode.tag;
}

function patchText(textNode, oldNode, newNode) {
  // Change just the value in case it changed.
  if (oldNode.value !== newNode.value) {
    textNode.textContent = newNode.value;
  }
}

function patchElement(elem, oldNode, newNode) {
  const oldAttrs = oldNode.attrs;
  const newAttrs = newNode.attrs;

  // Remove deleted prop.
  for (const key in oldAttrs) {
    if (reservedAttrs.has(key)) continue;

    if (!(key in newAttrs)) {
      removeProp(elem, key, oldAttrs[key]);
    }
  }

  // Overwrite changed prop.
  for (const key in newAttrs) {
    if (reservedAttrs.has(key)) continue;

    if (oldAttrs[key] !== newAttrs[key]) {
      removeProp(elem, key, oldAttrs[key]);
      addProp(elem, key, newAttrs[key]);
    }
  }

  const oldChildren = oldNode.children;
  const newChildren = newNode.children;

  const status = childrenKeysStatus(oldChildren, newChildren);

  if (!status) console.warn(`Missing key`);

  if (!status || status === "unkeyed") {
    patchUnkeyedChildren(elem, oldChildren, newChildren);
  } else {
    patchKeyedChildren(elem, oldChildren, newChildren);
  }
}

// Text nodes count as unkeyed, so a keyed list mixed with text falls back
// to the index-based diff, which handles every child.
function childrenKeysStatus(oldChildren, newChildren) {
  const children = [...oldChildren, ...newChildren];
  const keyedCount = children.filter(
    (child) => child.attrs?.key !== undefined,
  ).length;

  if (keyedCount === children.length) return "keyed";
  if (keyedCount === 0) return "unkeyed";
  return null;
}

function patchUnkeyedChildren(elem, oldChildren, newChildren) {
  // Patch children.
  const len = Math.max(oldChildren.length, newChildren.length);
  for (let i = 0; i < len; i++) {
    const oldChild = oldChildren[i];
    const newChild = newChildren[i];

    patch(elem, oldChild, newChild);
  }
}

function patchKeyedChildren(elem, oldChildren, newChildren) {
  const oldKeyMap = new Map(oldChildren.map((child) => [child.attrs.key, child]));

  const usedKeys = new Set();

  newChildren.forEach((newChild, i) => {
    const key = newChild.attrs.key;
    if (usedKeys.has(key)) console.warn(`Duplicate key: ${key}`);

    patch(elem, oldKeyMap.get(key) || null, newChild);

    usedKeys.add(key);

    const oldChildAt = elem.childNodes[i];
    if (oldChildAt !== newChild.dom) {
      elem.insertBefore(newChild.dom, oldChildAt || null);
    }
  });

  for (const [key, child] of oldKeyMap) {
    if (!usedKeys.has(key)) {
      child.dom.remove();
    }
  }
}

const domPropTypes = {
  checked: "boolean",
  disabled: "boolean",
  selected: "boolean",
  value: "string",
};

function removeProp(elem, key, value) {
  // Events
  if (key.startsWith("on")) {
    const event = key.slice(2).toLowerCase();
    elem.removeEventListener(event, value);
    return;
  }

  const propType = domPropTypes[key];

  // String DOM Prop
  if (propType === "string") {
    elem[key] = "";
    return;
  }

  // Boolean DOM Prop
  if (propType === "boolean") {
    elem[key] = false;
    return;
  }

  // Regular Attribute
  elem.removeAttribute(key);
}

function addProp(elem, key, value) {
  // Events
  if (key.startsWith("on")) {
    const event = key.slice(2).toLowerCase();
    elem.addEventListener(event, value);
    return;
  }

  const propType = domPropTypes[key];

  // DOM Prop
  if (propType) {
    elem[key] = value;
    return;
  }

  // Missing or false attribute: the attribute's presence alone would count as on.
  if (value === false || value === null || value === undefined) {
    elem.removeAttribute(key);
    return;
  }

  // Regular Attribute
  elem.setAttribute(key, value);
}
