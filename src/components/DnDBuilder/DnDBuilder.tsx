"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { GripVertical } from "lucide-react";
import { Palette, DraggableItemDef } from "./Palette";
import { useDnDBuilder } from "./DnDBuilderProvider";
import { SettingsEditor } from "./SettingsEditor";
import {
  generateUid,
  deepClone,
  findNodeAndParent,
  escapeHtml,
  computeInsertIndex,
  insertIntoList,
} from "./helpers";
import type { Node } from "./types";
import { Button } from "../ui";
// MultiPurpose Drag & Drop Builder
// Single-file React component (TypeScript-flavored JSX). Tailwind classes used for styling.
// - Left: Palette (Draggable elements)
// - Right: Canvas (Droppable) with optional tabs (Preview / Code)
// - Each palette item can specify a settingsSchema and a render/value factory
// - Canvas supports nested Sections (which are also droppable containers)
// - Simple reorder using Up/Down buttons and simple append-on-drop
// - Settings modal for editing node props
// - onSubmit receives an aggregated (preprocessed) representation and compiled HTML string

/*
Props (documented in code below) — main ideas:
- palette: DraggableItemDef[] -- list of items in the left panel
- initialLayout: Node[] -- initial canvas nodes (optional)
- tabs: { key: string; title: string }[] -- optional tabs (defaults to ['Preview','Code'])
- compileNode(node): string -- function to turn a node into HTML string (user provides)
- preprocessNode(node): Node -- optional preprocessing before compile (user provides)
- onSubmit({ nodes, html }): void
- actions: Action[] optional extra actions shown next to Submit
*/

/***********************************************************************************************/
// TYPES
/***********************************************************************************************/

/** A node in the canvas tree */
// export type Node = {
//   id: string;
//   type: string; // palette item key
//   props?: Record<string, any>;
//   children?: Node[];
// };

export type SettingSchemaDefType = "text" | "number" | "checkbox" | "textarea";

export type Action = {
  key: string;
  title: string;
  onClick: (nodes: Node[]) => void;
};

/** Props for the Drag and Drop Builder */
export interface DragDropBuilderProps {
  palette?: DraggableItemDef[];
  initialLayout?: Node[];
  tabs?: { key: string; title: string }[];
  compileNode?: (node: Node) => string; // required in real use; we provide a fallback
  preprocessNode?: (node: Node) => Node;
  onSubmit?: (result: { nodes: Node[]; html: string }) => void;
  actions?: Action[];
}

/***********************************************************************************************/
// COMPONENT
/***********************************************************************************************/

// A component that enables a multi-purpose Drag and Drop Builder
export function DragDropBuilder({
  palette = [],
  initialLayout = [],
  tabs = [
    { key: "preview", title: "Preview" },
    { key: "code", title: "Code" },
  ],
  compileNode,
  preprocessNode,
  onSubmit,
  actions = [],
}: DragDropBuilderProps) {
  const [activeTab, setActiveTab] = useState<string>(tabs[0]?.key ?? "preview");
  const [codeEdited, setCodeEdited] = useState<string | null>(null);
  const {
    state: { nodes, currentNodeSettings, dragState },
    updateDnDBuilder,
  } = useDnDBuilder();

  const canvasRef = useRef<HTMLDivElement | null>(null);

  // On Load
  useEffect(() => {
    // Set initial nodes
    if (initialLayout.length > 0) {
      updateDnDBuilder({ type: "nodes", payload: initialLayout });
    }
    // Set initial active tab
  }, [initialLayout]);

  /***********************************************************************************************/
  // DRAG HANDLERS
  /***********************************************************************************************/

  function onCanvasDragOver(e: React.DragEvent) {
    e.preventDefault();
  }

  // A callback function, called on mouse move / dragover on any container (root canvas or a node with children)
  const handleDragOverEvent = useCallback(
    (e: React.DragEvent, containerId?: string | null) => {
      // The browser's default behaviour for dragover is to disallow dropping.
      // Prevent default to make this a Droppable container
      e.preventDefault();

      // Determine source
      const source =
        e.dataTransfer.getData("application/x-builder-source") ||
        (e.dataTransfer.getData("application/x-builder-existing-node")
          ? "canvas"
          : "palette");
      const draggingNodeId =
        e.dataTransfer.getData("application/x-builder-existing-node") || null;

      // find the DOM element that represents this container
      const containerEl = e.currentTarget as HTMLElement;
      if (!containerEl) return;

      // compute index by comparing clientY against children
      const index = computeInsertIndex(containerEl, e.clientY);

      //   console.log({
      //     targetId: containerId ?? null,
      //     index,
      //     source: source === "palette" ? "palette" : "canvas",
      //     draggingNodeId,
      //   });

      updateDnDBuilder({
        type: "dragState",
        payload: {
          targetId: containerId ?? null,
          index,
          source: source === "palette" ? "palette" : "canvas",
          draggingNodeId,
        },
      });
    },
    [computeInsertIndex, updateDnDBuilder]
  );

  // A callback function, called on drop event used for both palette-created items and moving existing nodes
  const handleDropEvent = useCallback(
    (e: React.DragEvent, containerId?: string | null) => {
      // prevents the browser’s default drop behavior
      e.preventDefault();

      const existingNodeId =
        e.dataTransfer.getData("application/x-builder-existing-node") || null;
      const itemKey =
        e.dataTransfer.getData("application/x-builder-item") || null;
      const source =
        e.dataTransfer.getData("application/x-builder-source") ||
        (existingNodeId ? "canvas" : "palette");

      // determine insertion index from last dragState (fallback to append)
      const target =
        dragState && dragState.targetId === (containerId ?? null)
          ? dragState
          : null;
      const insertIndex = target?.index ?? undefined;

      console.log({ existingNodeId, itemKey, target, source, insertIndex });

      // perform insertion
      updateDnDBuilder({
        type: "nodes",
        payload: () => {
          const next = deepClone(nodes);

          if (existingNodeId) {
            // moving existing node
            const { node, parent } = findNodeAndParent(
              next,
              existingNodeId,
              null
            );
            if (!node) return nodes;

            // remove node from original place
            if (parent)
              parent.children = (parent.children ?? []).filter(
                (c) => c.id !== existingNodeId
              );
            else {
              const pos = next.findIndex((n) => n.id === existingNodeId);
              if (pos >= 0) next.splice(pos, 1);
            }

            // insert into new container / root at index
            if (containerId) {
              const { node: targetContainer } = findNodeAndParent(
                next,
                containerId,
                null
              );
              if (!targetContainer) {
                // container not found, append to root
                insertIntoList(next, node, insertIndex);
              } else {
                targetContainer.children = targetContainer.children ?? [];
                insertIntoList(targetContainer.children, node, insertIndex);
              }
            } else {
              insertIntoList(next, node, insertIndex);
            }

            return next;
          }

          if (itemKey) {
            // creating new node from palette
            const def = (palette ?? []).find((p) => p.key === itemKey);
            if (!def) return nodes;
            const newNode: Node = {
              id: generateUid(def.key),
              type: def.key,
              props: deepClone(def.defaultProps ?? {}),
              children: def.isContainer ? [] : undefined,
            };

            if (containerId) {
              const { node: targetContainer } = findNodeAndParent(
                next,
                containerId,
                null
              );
              if (!targetContainer) {
                insertIntoList(next, newNode, insertIndex);
              } else {
                targetContainer.children = targetContainer.children ?? [];
                insertIntoList(targetContainer.children, newNode, insertIndex);
              }
            } else {
              insertIntoList(next, newNode, insertIndex);
            }

            return next;
          }

          return nodes;
        },
      });

      // clear placeholder
      updateDnDBuilder({ type: "dragState", payload: null });
    },
    [
      updateDnDBuilder,
      generateUid,
      deepClone,
      findNodeAndParent,
      insertIntoList,
    ]
  );

  function onPaletteDragStart(e: React.DragEvent, itemKey: string) {
    e.dataTransfer.setData("application/x-builder-item", itemKey);
    e.dataTransfer.setData("application/x-builder-source", "palette"); // indicate this is from palette
    e.dataTransfer.effectAllowed = "copy";
  }

  function onCanvasDrop(e: React.DragEvent, dropTargetId?: string) {
    e.preventDefault();
    const itemKey = e.dataTransfer.getData("application/x-builder-item");
    const source = e.dataTransfer.getData("application/x-builder-source");

    if (!itemKey) return;

    // if from palette, create new node
    const def = (palette ?? []).find((p) => p.key === itemKey);
    if (!def) return;

    const newNode: Node = {
      id: generateUid(def.key),
      type: def.key,
      props: deepClone(def.defaultProps ?? {}),
      children: def.isContainer ? [] : undefined,
    };

    updateDnDBuilder({
      type: "nodes",
      payload: () => {
        const next = deepClone(nodes);
        if (dropTargetId) {
          const { node } = findNodeAndParent(next, dropTargetId, null);
          if (node && node.children) {
            node.children.push(newNode);
          } else {
            // drop target cannot accept children -> put after it in the same level
            const { parent } = findNodeAndParent(next, dropTargetId, null);
            if (parent)
              (parent.children = parent.children ?? []),
                parent.children.push(newNode);
            else next.push(newNode);
          }
        } else {
          // drop to root canvas
          next.push(newNode);
        }
        return next;
      },
    });
  }

  // allow dropping existing nodes onto container to nest
  function onNodeDropExisting(e: React.DragEvent, targetId: string) {
    e.preventDefault();
    const nodeId = e.dataTransfer.getData(
      "application/x-builder-existing-node"
    );
    if (!nodeId) return;
    if (nodeId === targetId) return; // noop

    updateDnDBuilder({
      type: "nodes",
      payload: () => {
        const next = deepClone(nodes);
        const { node, parent } = findNodeAndParent(next, nodeId, null);
        if (!node) return nodes;

        // remove node from its current parent
        if (parent)
          parent.children = (parent.children ?? []).filter(
            (c) => c.id !== nodeId
          );
        else {
          const idx = next.findIndex((n) => n.id === nodeId);
          if (idx >= 0) next.splice(idx, 1);
        }

        // add to target if target is container
        const { node: target } = findNodeAndParent(next, targetId, null);
        if (target && target.children) {
          target.children.push(node);
        } else {
          // append to root
          next.push(node);
        }

        return next;
      },
    });
  }

  // start dragging existing node
  function onNodeDragStart(e: React.DragEvent, nodeId: string) {
    e.stopPropagation();
    e.dataTransfer.setData("application/x-builder-existing-node", nodeId);
    e.dataTransfer.setData("application/x-builder-source", "canvas");
    e.dataTransfer.effectAllowed = "move";
  }

  function onDragEnd() {
    updateDnDBuilder({ type: "dragState", payload: null });
  }

  // -------------------- Node operations --------------------

  // When edit node settings button is clicked, update the currentNodeSettings with the current node
  function editNodeSettings(nodeId: string) {
    const { node } = findNodeAndParent(nodes, nodeId, null);
    if (!node) return;
    updateDnDBuilder({ type: "currentNodeSettings", payload: deepClone(node) });
  }

  function saveSettings(nodeId: string, props: Record<string, any>) {
    updateDnDBuilder({
      type: "nodes",
      payload: () => {
        const next = deepClone(nodes);
        const { node } = findNodeAndParent(next, nodeId, null);
        if (node) node.props = props;
        return next;
      },
    });
    updateDnDBuilder({ type: "currentNodeSettings", payload: null });
  }

  function removeNode(nodeId: string) {
    updateDnDBuilder({
      type: "nodes",
      payload: () => {
        const next = deepClone(nodes);
        const { node, parent } = findNodeAndParent(next, nodeId, null);
        if (!node) return nodes;
        if (parent)
          parent.children = (parent.children ?? []).filter(
            (c) => c.id !== nodeId
          );
        else return next.filter((n) => n.id !== nodeId);
        return next;
      },
    });
  }

  function moveNodeUp(nodeId: string) {
    updateDnDBuilder({
      type: "nodes",
      payload: () => {
        const next = deepClone(nodes);
        const { parent } = findNodeAndParent(next, nodeId, null);
        const list = parent ? parent.children! : next;
        const idx = list.findIndex((x) => x.id === nodeId);
        if (idx > 0) {
          [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
        }
        return next;
      },
    });
  }

  function moveNodeDown(nodeId: string) {
    updateDnDBuilder({
      type: "nodes",
      payload: () => {
        const next = deepClone(nodes);
        const { parent } = findNodeAndParent(next, nodeId, null);
        const list = parent ? parent.children! : next;
        const idx = list.findIndex((x) => x.id === nodeId);
        if (idx >= 0 && idx < list.length - 1) {
          [list[idx + 1], list[idx]] = [list[idx], list[idx + 1]];
        }
        return next;
      },
    });
  }

  // -------------------- Compile / preprocess --------------------
  function defaultCompileNode(node: Node): string {
    // very simple HTML generator for common types in sample palette
    const t = (palette ?? []).find((p) => p.key === node.type);
    if (!t) return "";
    if (node.type === "text") {
      return `<p>${escapeHtml(node.props?.text ?? "Text")}</p>`;
    }
    if (node.type === "image") {
      return `<img src="${escapeHtml(node.props?.src ?? "")}" alt="${escapeHtml(
        node.props?.alt ?? ""
      )}" />`;
    }
    if (node.type === "button") {
      return `<button>${escapeHtml(node.props?.label ?? "Button")}</button>`;
    }
    if (node.type === "section") {
      const childrenHtml = (node.children ?? [])
        .map((c) => (compileNode ?? defaultCompileNode)(c))
        .join("");
      const style = node.props?.style
        ? ` style="${escapeHtml(node.props.style)}"`
        : "";
      return `<div${style}>${childrenHtml}</div>`;
    }
    // fallback: render children if any
    const childrenHtml = (node.children ?? [])
      .map((c) => (compileNode ?? defaultCompileNode)(c))
      .join("");
    return childrenHtml;
  }

  function aggregateNodesForSubmit(): { nodes: Node[]; html: string } {
    const pre = (n: Node) => (preprocessNode ? preprocessNode(n) : n);
    const processedNodes = nodes.map((n) => deepClone(pre(n)));
    const html = processedNodes
      .map((n) => (compileNode ?? defaultCompileNode)(n))
      .join("");
    return { nodes: processedNodes, html };
  }

  const handleSubmit = useCallback(() => {
    const result = aggregateNodesForSubmit();
    console.log({ result });
    if (onSubmit) onSubmit(result);
    // show compiled code in editor tab
    setCodeEdited(result.html);
    setActiveTab(tabs.find((t) => t.key === "code") ? "code" : tabs[0].key);
  }, [aggregateNodesForSubmit, onSubmit, setCodeEdited, setActiveTab, tabs]);

  // -------------------- Render helpers --------------------
  function renderNodePreview(node: Node) {
    const def = (palette ?? []).find((p) => p.key === node.type);
    if (!def) return <div className="text-sm text-red-600">Unknown</div>;
    if (def.preview) return def.preview(node.props ?? {});
    // fallback visualizations
    if (node.type === "text")
      return <div className="px-2 py-1">{node.props?.text ?? "Text"}</div>;
    if (node.type === "image")
      return (
        <div className="px-2 py-1">
          Image: {(node.props?.src ?? "").slice(0, 24)}
        </div>
      );
    if (node.type === "button")
      return (
        <div className="inline-block border rounded px-3 py-1">
          {node.props?.label ?? "Button"}
        </div>
      );
    if (node.type === "section")
      return <div className="px-2 py-1">Section</div>;
    return <div className="px-2 py-1">{def.title}</div>;
  }

  function renderCanvasList(list: Node[]) {
    return (
      <div className="space-y-2">
        {list.map((n) => (
          <div
            key={n.id}
            draggable
            onDragStart={(e) => onNodeDragStart(e, n.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => onNodeDropExisting(e, n.id)}
            className="border rounded bg-white p-2 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <GripVertical size={12} className="text-gray-400 cursor-grab" />
                <div className="text-sm font-medium">
                  {palette.find((p) => p.key === n.type)?.title ?? n.type}
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  className="text-xs px-2 py-1 border rounded"
                  onClick={() => moveNodeUp(n.id)}
                  title="Move up"
                >
                  ▲
                </button>
                <button
                  className="text-xs px-2 py-1 border rounded"
                  onClick={() => moveNodeDown(n.id)}
                  title="Move down"
                >
                  ▼
                </button>
                <button
                  className="text-xs px-2 py-1 border rounded"
                  onClick={() => editNodeSettings(n.id)}
                  title="Edit"
                >
                  ⚙
                </button>
                <button
                  className="text-xs px-2 py-1 border rounded text-red-600"
                  onClick={() => removeNode(n.id)}
                  title="Delete"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="mt-2 ml-8">
              {/* preview */}
              <div className="bg-gray-50 rounded p-2">
                {renderNodePreview(n)}
              </div>

              {/* children if container */}
              {n.children && (
                <div className="mt-2 pl-4 border-l">
                  <div className="text-xs text-gray-500 mb-1">Children</div>
                  {n.children.length === 0 ? (
                    <div className="p-2 text-xs text-gray-400">
                      Drop items here
                    </div>
                  ) : (
                    renderCanvasList(n.children)
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // -------------------- Settings editor --------------------
  function SettingsEditor({ node }: { node: Node }) {
    const def = palette.find((p) => p.key === node.type)!;
    const schema = def?.settingsSchema ?? [];
    const [local, setLocal] = useState<Record<string, any>>(
      deepClone(node.props ?? {})
    );

    function setField(name: string, value: any) {
      setLocal((s) => ({ ...s, [name]: value }));
    }

    return (
      <div className="fixed inset-0 flex items-center justify-center z-50">
        <div className="bg-white rounded shadow-lg max-w-lg w-full p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Edit - {def.title}</h3>
            <button
              onClick={() =>
                updateDnDBuilder({ type: "currentNodeSettings", payload: null })
              }
              className="text-gray-500"
            >
              Close
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {schema.length === 0 && (
              <div className="text-sm text-gray-500">
                No editable settings defined for this item.
              </div>
            )}

            {schema.map((f) => (
              <div key={f.name} className="flex flex-col">
                <label className="text-xs font-medium">{f.label}</label>
                {f.type === "text" && (
                  <input
                    value={local[f.name] ?? ""}
                    onChange={(e) => setField(f.name, e.target.value)}
                    className="border rounded p-2"
                  />
                )}
                {f.type === "textarea" && (
                  <textarea
                    value={local[f.name] ?? ""}
                    onChange={(e) => setField(f.name, e.target.value)}
                    className="border rounded p-2"
                  />
                )}
                {f.type === "number" && (
                  <input
                    type="number"
                    value={local[f.name] ?? 0}
                    onChange={(e) => setField(f.name, Number(e.target.value))}
                    className="border rounded p-2"
                  />
                )}
                {f.type === "checkbox" && (
                  <input
                    type="checkbox"
                    checked={!!local[f.name]}
                    onChange={(e) => setField(f.name, e.target.checked)}
                  />
                )}
              </div>
            ))}

            {/* fallback generic props editor */}
            <div>
              <div className="text-xs font-medium mb-1">Raw props (JSON)</div>
              <textarea
                value={JSON.stringify(local, null, 2)}
                onChange={(e) => {
                  try {
                    const parsed = JSON.parse(e.target.value);
                    setLocal(parsed);
                  } catch (err) {
                    // ignore invalid JSON while typing
                  }
                }}
                className="border rounded p-2 h-32 w-full text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                className="px-3 py-1 border rounded"
                onClick={() =>
                  updateDnDBuilder({
                    type: "currentNodeSettings",
                    payload: null,
                  })
                }
              >
                Cancel
              </button>
              <button
                className="px-3 py-1 bg-blue-600 text-white rounded"
                onClick={() => saveSettings(node.id, local)}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -------------------- Main render --------------------
  return (
    <div className="flex gap-4">
      {/* Palette */}
      {/* Palette */}
      <Palette items={palette} onDragStart={onPaletteDragStart} />

      {/* Canvas area and Tabs */}
      <div className="flex-1">
        <div className="flex items-center justify-between mb-2">
          <div className="flex gap-2">
            {actions.map((a) => (
              <button
                key={a.key}
                className="px-3 py-1 border rounded"
                onClick={() => a.onClick(nodes)}
              >
                {a.title}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <Button onClick={handleSubmit}>Submit</Button>
          </div>
        </div>

        <div className="border rounded bg-white">
          {/* Tabs header (hide if only 1) */}
          {tabs.length > 1 && (
            <div className="flex border-b text-sm">
              {tabs.map((t) => (
                <div
                  key={t.key}
                  onClick={() => setActiveTab(t.key)}
                  className={`px-4 py-2 cursor-pointer ${
                    activeTab === t.key
                      ? "border-b-2 border-blue-600"
                      : "text-gray-500"
                  }`}
                >
                  {t.title}
                </div>
              ))}
            </div>
          )}

          <div className="p-4 min-h-[360px]">
            {activeTab === "preview" || activeTab === tabs[0].key ? (
              <div className="flex gap-4">
                <div className="flex-1">
                  <div className="text-xs text-gray-500 mb-2">
                    Drop items into the canvas area below. You can drag existing
                    items to nest them into containers.
                  </div>
                  <div
                    ref={canvasRef}
                    onDragOver={onCanvasDragOver}
                    onDrop={(e) => onCanvasDrop(e)}
                    className="min-h-[280px] border rounded p-3 bg-gray-50"
                  >
                    {nodes.length === 0 ? (
                      <div className="text-gray-400">
                        Drop items here or drag from the palette.
                      </div>
                    ) : (
                      renderCanvasList(nodes)
                    )}
                  </div>
                </div>

                <div className="w-80">
                  <div className="text-sm font-medium mb-2">Preview</div>
                  <div className="p-3 border rounded bg-white min-h-[280px] overflow-auto">
                    {/* Visual render of compiled HTML (simple) */}
                    <div
                      dangerouslySetInnerHTML={{
                        __html:
                          codeEdited ??
                          nodes
                            .map((n) => (compileNode ?? defaultCompileNode)(n))
                            .join(""),
                      }}
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === "code" && (
              <div>
                <div className="text-xs text-gray-500 mb-2">
                  Compiled output (editable) — edits won't sync back to the
                  canvas.
                </div>
                <textarea
                  value={
                    codeEdited ??
                    nodes
                      .map((n) => (compileNode ?? defaultCompileNode)(n))
                      .join("")
                  }
                  onChange={(e) => setCodeEdited(e.target.value)}
                  className="w-full h-64 border rounded p-2 font-mono text-xs"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Settings modal */}
      {currentNodeSettings && <SettingsEditor node={currentNodeSettings} />}
    </div>
  );
}

// -------------------- Sample usage (developer) --------------------
/*
Example palette to pass in:

const palette = [
  { key: 'section', title: 'Section', isContainer: true, defaultProps: { style: 'padding:10px' }, settingsSchema: [{ name: 'style', label: 'Inline CSS', type: 'textarea' }] },
  { key: 'text', title: 'Text', defaultProps: { text: 'Hello' }, settingsSchema: [{ name: 'text', label: 'Text', type: 'textarea' }] },
  { key: 'image', title: 'Image', defaultProps: { src: '', alt: '' }, settingsSchema: [{ name: 'src', label: 'Image URL', type: 'text' }, { name: 'alt', label: 'Alt text', type: 'text' } ] },
  { key: 'button', title: 'Button', defaultProps: { label: 'Click me' }, settingsSchema: [{ name: 'label', label: 'Label', type: 'text' }] }
];

<MultiPurposeDragDropBuilder
  palette={palette}
  initialLayout={[]}
  onSubmit={({ nodes, html }) => console.log('submit', nodes, html)}
/>

Notes:
- This is a single-file starter. For production, split into smaller components, add keyboard accessibility, drag-preview placeholder, and fine-grained reorder (drop between nodes) using a dnd library such as dnd-kit for richer UX.
- compileNode and preprocessNode can be provided via props to adapt this builder to forms, emails, or other templates.
*/
