import { EntitySelectWidget } from "./components/select";
import type { WidgetRegistry } from "./types";

export function createWidgetRegistry<T extends WidgetRegistry>(initial?: T): T {
  // shallow clone to avoid mutating caller object
  return { ...(initial || {}) } as T;
}

export const defaultWidgetsRegistry = createWidgetRegistry({
  enum: {
    toggle: EntitySelectWidget,
    select: EntitySelectWidget,
  },
  string: {
    "entity-select": EntitySelectWidget,
  },
});

export type DefaultWidgetsRegistry = typeof defaultWidgetsRegistry;
