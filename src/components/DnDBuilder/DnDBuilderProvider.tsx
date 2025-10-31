import {
  ActionDispatch,
  createContext,
  ReactNode,
  Reducer,
  useContext,
  useReducer,
} from "react";
import type { DragState, Node } from "./types";

export interface DnDBuilderContextProps {
  /** The nodes that are currently on the canvas in order */
  nodes: Node[];
  /** Settings for the current node that is being edited. */
  currentNodeSettings: Node | null;
  /** Drag placeholder state: shows where a drop will insert  */
  dragState: DragState | null;
}

/** Build Action union directly from the state shape */
export type ActionFrom<T> = {
  [K in keyof T]: { type: K; payload: T[K] | (() => T[K]) };
}[keyof T];
export type DnDBuilderAction = ActionFrom<DnDBuilderContextProps>;
export type DnDBuilderState = DnDBuilderContextProps;

const initialState = {
  nodes: [],
  currentNodeSettings: null,
  dragState: {},
};

const reducer: Reducer<DnDBuilderState, DnDBuilderAction> = (state, action) => {
  switch (action.type) {
    case "currentNodeSettings":
      return {
        ...state,
        currentNodeSettings:
          typeof action.payload === "function"
            ? action.payload()
            : action.payload,
      };
    case "nodes":
      return {
        ...state,
        nodes:
          typeof action.payload === "function"
            ? action.payload()
            : action.payload,
      };
    case "dragState":
      return {
        ...state,
        dragState:
          typeof action.payload === "function"
            ? action.payload()
            : action.payload,
      };
    default:
      // exhaustive check (ensures the union stays in sync if you add keys)
      return state;
  }
};

export const DnDBuilderContext = createContext<{
  state: DnDBuilderState;
  updateDnDBuilder: ActionDispatch<[action: DnDBuilderAction]>;
}>({
  state: initialState,
  updateDnDBuilder: () => undefined,
});

export const DragAndDropBuilderProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [state, dispatch] = useReducer(reducer, initialState);
  return (
    <DnDBuilderContext.Provider value={{ state, updateDnDBuilder: dispatch }}>
      {children}
    </DnDBuilderContext.Provider>
  );
};

export const useDnDBuilder = () => useContext(DnDBuilderContext);
