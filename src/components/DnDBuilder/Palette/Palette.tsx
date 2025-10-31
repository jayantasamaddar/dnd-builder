import { GripVertical } from "lucide-react";

export type SettingSchemaDefType = "text" | "number" | "checkbox" | "textarea";

/** Palette definition */
export interface DraggableItemDef {
  key: string;
  title: string;
  // defaultProps appear when a new node is created from palette
  defaultProps?: Record<string, any>;
  // optional settings schema to render a simple form. We'll accept an array of field defs.
  settingsSchema?: {
    name: string;
    label: string;
    type: SettingSchemaDefType;
  }[];
  /**
   * Callback handler for `onDragStart` event. Optional.
   * Can be set per draggable item. Overrides the `onDragStart` set at the Palette level if set here.
   */
  onDragStart?: (e: React.DragEvent, itemKey: string) => void;
  /** valueRenderer is optional - used for previewing the node inside canvas (React node or string) */
  preview?: (props: Record<string, any>) => React.ReactNode;
  /** Marks whether this node can accept children  */
  isContainer?: boolean;
}

/** Props for rendering a Palette */
export interface PaletteProps {
  /** Items  */
  items: DraggableItemDef[];
  /**
   * Single callback handler that applies to every Palette item.
   * Is overridden if a Draggable item in the palette, has its `onDragStart` handler set individually.
   * Optional.
   */
  onDragStart?: (e: React.DragEvent, itemKey: string) => void;
  onDragEnd?: (e: React.DragEvent, itemKey: string) => void;
}

export const Palette = ({ items, onDragStart }: PaletteProps) => {
  return (
    <div className="w-64 bg-gray-50 p-3 rounded border">
      <div className="text-sm font-semibold mb-2">Palette</div>
      <div className="space-y-2">
        {(items ?? []).map((p) => (
          <div
            key={p.key}
            draggable
            onDragStart={(e) => {
              onDragStart?.(e, p.key);
              p.onDragStart?.(e, p.key);
            }}
            className="p-2 border rounded bg-white cursor-grab hover:shadow"
          >
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2">
                <GripVertical size={12} className="text-gray-400" />
                <div className="text-sm">{p.title}</div>
              </div>
              <div className="text-xs text-gray-400">
                {p.isContainer ? "Container" : "Item"}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
