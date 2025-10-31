import { useState } from "react";
import { useDnDBuilder } from "../DnDBuilderProvider";
import { DraggableItemDef } from "../Palette";
import type { Node } from "../types";
import { deepClone, findNodeAndParent } from "../helpers";
import { Button } from "@/components/ui";

// -------------------- Settings editor --------------------
export function SettingsEditor({
  node,
  palette,
}: {
  node: Node;
  palette: DraggableItemDef[];
}) {
  const def = (palette ?? []).find((item) => item.key === node.type)!;
  const schema = def?.settingsSchema ?? [];
  const [local, setLocal] = useState<Record<string, any>>(
    deepClone(node.props ?? {})
  );
  const {
    state: { nodes },
    updateDnDBuilder,
  } = useDnDBuilder();

  function setField(name: string, value: any) {
    setLocal((s) => ({ ...s, [name]: value }));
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
            <Button
              variant="outline"
              onClick={() =>
                updateDnDBuilder({ type: "currentNodeSettings", payload: null })
              }
            >
              Cancel
            </Button>
            <Button onClick={() => saveSettings(node.id, local)}>Save</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
