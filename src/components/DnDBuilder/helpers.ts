import type { Node } from "./types";

/***********************************************************************************************/
// HELPERS
/***********************************************************************************************/

// Generate Uid
export const generateUid = (prefix = "n") =>
  `${prefix}_${Math.random().toString(36).slice(2, 9)}`;

export const deepClone = <T>(v: T) => JSON.parse(JSON.stringify(v)) as T;

// Escape reserved characters in HTML and replace with character entities
export function escapeHtml(s: any) {
  if (s === undefined || s === null) return "";
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Find node and parent by id
export function findNodeAndParent(
  nodes: Node[],
  id: string,
  parent: Node | null = null
): { node?: Node; parent?: Node | null } {
  for (const n of nodes) {
    if (n.id === id) return { node: n, parent };
    if (n.children) {
      const res = findNodeAndParent(n.children, id, n);
      if (res.node) return res;
    }
  }
  return {};
}

/** Get children array for a containerId (null/undefined -> root)  */
export function getChildrenListById(
  nodesTree: Node[],
  containerId?: string | null
): Node[] {
  if (!containerId) return nodesTree;
  const found = findNodeAndParent(nodesTree, containerId, null).node;
  if (!found) return [];
  return found.children ?? [];
}

/** Compute insertion index by inspecting children DOM rects */
export function computeInsertIndex(
  containerEl: HTMLElement,
  clientY: number
): number {
  // find child elements that represent nodes inside this container
  const children = Array.from(
    containerEl.querySelectorAll("[data-node-id]")
  ) as HTMLElement[];
  if (children.length === 0) return 0;

  // Iterate over each child to compute the correct insertion index inside a container based on clientY and each child's bounding rect.
  for (let i = 0; i < children.length; i++) {
    const rect = children[i].getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    if (clientY < midY) return i;
  }
  return children.length; // append at end
}

/** Insert into specific list at index */
export function insertIntoList(list: Node[], node: Node, index?: number) {
  if (index === undefined || index < 0 || index > list.length) list.push(node);
  else list.splice(index, 0, node);
}
