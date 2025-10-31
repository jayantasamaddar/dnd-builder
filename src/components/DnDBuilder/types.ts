/** A node in the canvas tree */
export interface Node {
  id: string;
  type: string; // palette item key
  props?: Record<string, any>;
  children?: Node[];
}

/** Props representing Drag state of a node */
export interface DragState {
  /** Unique ID of container (undefined means root canvas) */
  targetId?: string | null;
  /** Insertion index inside target container */
  index?: number;
  /** Source of draggable item */
  source?: "palette" | "canvas";
  /** When dragging existing node, id of origin */
  draggingNodeId?: string | null;
}
