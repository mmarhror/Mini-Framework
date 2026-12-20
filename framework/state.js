class State {
  constructor(initialState, actions) {
    this.state = initialState;
    this.actions = actions;
    this.listeners = [];
    this.renderScheduled = false;

    this.dispatch = this.dispatch.bind(this);
  }

  getState() {
    return this.state;
  }

  setState(newState) {
    // Same object means nothing changed, so skip a useless re-render.
    if (newState === this.state) return;

    this.state = newState;

    // Batch: several dispatches in one task cause a single render.
    if (this.renderScheduled) return;
    this.renderScheduled = true;

    queueMicrotask(() => {
      this.renderScheduled = false;
      this.listeners.forEach((fn) => fn());
    });
  }

  dispatch(action, data) {
    const fn = this.actions[action];
    if (!fn) {
      console.warn(`Unknown action: ${action}`);
      return;
    }

    const state = fn(this.state, data);
    this.setState(state);
  }

  subscribe(handler) {
    this.listeners.push(handler);

    return () => {
      const index = this.listeners.indexOf(handler);
      if (index !== -1) {
        this.listeners.splice(index, 1);
      }
    };
  }
}

export function createState(initialState, actions) {
  return new State(initialState, actions);
}
