import type { FieldKind, KindRendererProps } from "../types";
import { defaultWidgetsRegistry } from "./defaults";

// // Allowed widgets for boolean
// type BooleanWidget = "checkbox" | "switch";

// /** Allowed widgets for Enums */
// type EnumWidget = "select" | "combobox";
// type ArrayWidget = EnumWidget;

// export type FieldWidget<K extends FieldKind> = K extends "boolean"
//   ? BooleanWidget & string
//   : K extends "enum"
//   ? EnumWidget & string
//   : string;

// WidgetComponent signature: (KindRendererProps<K> & { widgetProps?: P }) => ReactNode
export type WidgetComponent<
  K extends FieldKind,
  P = unknown
> = React.ComponentType<KindRendererProps<K> & { widgetProps?: P }>;

export type WidgetRegistry = {
  [K in FieldKind]?: Record<string, WidgetComponent<K, any>>;
};

/** helper type: union of widget names for a given kind K */
export type WidgetNamesForKind<
  R extends WidgetRegistry,
  K extends FieldKind
> = K extends keyof R ? keyof NonNullable<R[K]> : never;

// const enumWidgets: WidgetNamesForKind<typeof defaultWidgetsRegistry, "enum">
