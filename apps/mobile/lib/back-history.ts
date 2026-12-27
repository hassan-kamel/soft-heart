/** Only the parts of the tab router that the rule below reads and changes. */
type TabState = {
  index: number;
  routes: readonly { key: string; name: string }[];
  history: readonly { type: string; key: string }[];
};

type StateChange = (...args: never[]) => unknown;

const ROOT = 'today';

function trim<S extends TabState>(state: S): S {
  const current = state.routes[state.index]?.name ?? ROOT;
  if (current === ROOT) return { ...state, history: state.history.slice(-1) };
  return state;
}

/**
 * Back follows the screens visited, with one rule on top of the tab router's
 * own history: Today is the root, so back from it leaves the app.
 */
export function withBackHistory<R extends { getStateForAction: StateChange }>(
  original: R,
): Pick<R, 'getStateForAction'> {
  const getStateForAction = (...args: never[]) => {
    const next = original.getStateForAction(...args) as TabState | null;
    // A partial state (no history yet) is completed by the router itself.
    return next?.history ? trim(next) : next;
  };
  return { getStateForAction: getStateForAction as R['getStateForAction'] };
}
