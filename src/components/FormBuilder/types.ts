import z, { ZodObject, ZodTypeAny } from "zod";
import {
  defaultWidgetsRegistry,
  type WidgetNamesForKind,
  type WidgetRegistry,
} from "./widgets";

export type FieldKind =
  | "string"
  | "number"
  | "boolean"
  | "date"
  | "enum"
  | "array"
  | "object"
  | "unknown";

// Allowed widgets for boolean
type BooleanWidget = "checkbox" | "switch";

/** Allowed widgets for Enums */
type EnumWidget = "select" | "combobox";
type ArrayWidget = EnumWidget;

/** Widget options */
export type FieldWidget = BooleanWidget | EnumWidget | ArrayWidget;

/** How a field is defined internally */
export type FieldDef<R extends WidgetRegistry = typeof defaultWidgetsRegistry> =
  {
    name: string; // dot path supported: e.g. "test_object.branch_id"
    kind: FieldKind;
    zod: ZodTypeAny;
    label?: string;
    description?: string;
    required: boolean;
    disabled?: boolean;
    readOnly?: boolean;
    hidden?: boolean;

    // ----- array-specific metadata -----
    // itemKind describes the type of each array element (primitive | object | array | enum | unknown)
    itemKind?: FieldKind;
    // original zod for item (useful for validation/enum extraction)
    itemZod?: ZodTypeAny;
    // when itemKind === "object" this contains child field defs (child.name are raw child keys, not dotted)
    itemFields?: FieldDef<R>[];
    // optional hint for UI initial values / min items
    minItems?: number;

    // For enums
    options?: { label: string; value: string }[];
    // For replacing defaultInputs
    widget?:
      | string
      | (R extends WidgetRegistry ? WidgetNamesForKind<R, FieldKind> : string);
    widgetProps?: any;
    showIf?: ShowIf<ZodObject<any>, string>;
  };

/* ---------------------------
   DotPaths helper (for types)
   --------------------------- */

// Utility: dot-paths for a plain object type (arrays are treated as leaves)
export type IsPlainObject<T> = T extends object
  ? T extends any[]
    ? false
    : true
  : false;

// Turn a ZodObject into a union of all dot-paths
export type DotPaths<T, Prev extends string = ""> = {
  [K in keyof T & string]: IsPlainObject<T[K]> extends true
    ? DotPaths<T[K], Prev extends "" ? K : `${Prev}.${K}`>
    : Prev extends ""
    ? K
    : `${Prev}.${K}`;
}[keyof T & string];

// export type FieldValue<S extends ZodObject<any>> = DotPaths<z.infer<S>>;
export type FieldName<S extends ZodObject<any>> = keyof z.infer<S>;

// Prop type for per-field overrides
// export type FieldOverride = {
//   disabled?: boolean;
//   readOnly?: boolean;
//   /** Hide from displaying on the UI. However, the value passed to the Form submission. */
//   hidden?: boolean;
//   /** Widgets allow the styling of defaultInputs to be changed based on the FieldKind and FieldWidget */
//   widget?: FieldWidget;
// };

export type FieldOverride<
  R extends WidgetRegistry | undefined = typeof defaultWidgetsRegistry,
  K extends FieldKind = FieldKind
> = {
  disabled?: boolean;
  readOnly?: boolean;
  hidden?: boolean;
  // widget name: narrow if R known
  widget?: R extends WidgetRegistry ? WidgetNamesForKind<R, K> : undefined;
  widgetProps?: any;
  showIf?: ShowIf<ZodObject<any>, string>;
};

type UnwrapZod<T> =
  // ZodOptional / ZodNullable / ZodDefault / ZodEffects / ZodPromise etc.
  T extends z.ZodOptional<infer U>
    ? UnwrapZod<U>
    : T extends z.ZodNullable<infer U>
    ? UnwrapZod<U>
    : T extends z.ZodDefault<infer U>
    ? UnwrapZod<U>
    : T extends z.ZodEffects<infer U>
    ? UnwrapZod<U>
    : T extends z.ZodBranded<infer U, any>
    ? UnwrapZod<U>
    : T extends z.ZodPipeline<infer U, any>
    ? UnwrapZod<U>
    : T extends z.ZodTypeAny
    ? T
    : unknown;

/* ---------------------------
   Map a Zod type class to FieldKind
   --------------------------- */
type KindFromZodType<T> =
  // look at concrete Zod classes first
  T extends z.ZodString
    ? "string"
    : T extends z.ZodNumber
    ? "number"
    : T extends z.ZodBoolean
    ? "boolean"
    : T extends z.ZodDate
    ? "date"
    : T extends z.ZodEnum<any>
    ? "enum"
    : T extends z.ZodNativeEnum<any>
    ? "enum"
    : T extends z.ZodArray<any>
    ? "array"
    : T extends z.ZodObject<any>
    ? "object"
    : // fallback for other Zod primitives / unions / unknowns
      "unknown";

/* ---------------------------
   Extract shape from ZodObject
   --------------------------- */
type ZodShape<S> = S extends z.ZodObject<infer Shape> ? Shape : never;

/* ---------------------------
   small utility types
   --------------------------- */

// Convert a union of object types (A | B | C) into an intersection (A & B & C)
type UnionToIntersection<U> = (U extends any ? (k: U) => void : never) extends (
  k: infer I
) => void
  ? I
  : never;

// Prefix keys of a mapping type with `P.`
// Example: PrefixKeys<'parent', { a: 'x', b: 'y' }> => { 'parent.a': 'x'; 'parent.b': 'y' }
type PrefixKeys<P extends string, M> = {
  [K in keyof M as `${P}.${K & string}`]: M[K];
};

/* top-level map */
type BaseMap<S extends z.ZodObject<any>> = {
  [K in keyof ZodShape<S> & string]: KindFromZodType<UnwrapZod<ZodShape<S>[K]>>;
};

/* ---------- Helper: Kind from an inferred TS type ---------- */
/**
 * - string literal unions -> "enum" (we detect this by `string extends T` false)
 * - plain string -> "string"
 * - arrays -> "array"
 * - objects -> "object"
 * - Date -> "date"
 */
type KindFromType<T> =
  // number and boolean are straightforward
  T extends number
    ? "number"
    : T extends boolean
    ? "boolean"
    : T extends Date
    ? "date"
    : // arrays
    T extends readonly any[]
    ? "array"
    : // strings: decide between string-literal union (enum) and plain string
    T extends string
    ? string extends T
      ? "string"
      : "enum"
    : // objects
    T extends object
    ? "object"
    : "unknown";

/* ---------- Recursive flattening over a plain TS type T ---------- */
/**
 * Produces an object type where:
 *  - each top-level key becomes "prefix + key": KindFromType<T[key]>
 *  - if T[key] is an object, recurse and prefix nested keys with "prefix + key + '.'"
 *
 * Example:
 *   type T = { a: string; b: { x: number } }
 *   FlattenFieldKinds<T> -> { "a": "string"; "b": "object"; "b.x": "number" }
 */
export type FlattenFieldKinds<T, P extends string = ""> =
  // top-level entries for current T
  {
    [K in keyof T & string as `${P}${K}`]: KindFromType<T[K]>;
  } & UnionToIntersection<
    {
      [K in keyof T & string]: T[K] extends object // only recurse if T[K] is a non-function object (guard against functions)
        ? FlattenFieldKinds<T[K], `${P}${K}.`>
        : {};
    }[keyof T & string]
  >;

/* ---------------------------
   Recursive FieldKindMap
   --------------------------- */

/**
 * For a ZodObject S, produce an object type mapping:
 *  - top-level keys -> FieldKind (KindFromZodType)
 *  - plus nested keys for any z.ZodObject fields, prefixed with "parent.child"
 *
 * Implementation strategy:
 *  - Build the base map of top-level keys (BaseMap)
 *  - For each key whose type is a ZodObject, recursively compute FieldKindMap for the inner object,
 *    then PrefixKeys<key, InnerMap>.
 *  - Union the prefix-maps for all keys and turn into an intersection, then intersect with BaseMap.
 */
/* ---------- Public API: FieldKindMap from ZodObject S via z.infer<S> ---------- */
export type FieldKindMap<S extends z.ZodObject<any>> = FlattenFieldKinds<
  z.infer<S>
>;

/* ---------------------------
   FieldKindMap: map each key to its FieldKind
   - We unwrap wrapper types then map to KindFromZodType
   --------------------------- */
// export type FieldKindMap<S extends z.ZodObject<any>> = {
//   [K in keyof ZodShape<S>]: KindFromZodType<UnwrapZod<ZodShape<S>[K]>>;
// };

export type FieldPropsByKindMap<
  S extends z.ZodObject<any>,
  F extends Record<string, FieldKind>,
  R extends WidgetRegistry
> = {
  [P in keyof F as F[P] extends "object" ? never : P]?: {
    /** Flag to disable the field. Disabled fields will not carry the value during form submission. */
    disabled?: boolean;
    /** Flag to set the field to readOnly. Read only fields will not take any user input. */
    readOnly?: boolean;
    /** Flag to set the field to hidden. Hidden fields may hold data and carry the value during form submission. */
    hidden?: boolean;
    /** Select a widget for the field. */
    widget?: WidgetNamesForKind<R, F[P]>;
    /** Allows widgets to define dynamic behavior based on current form values. */
    widgetProps?: any;
    /** Specifies which fields trigger that dynamic behavior. */
    widgetPropsDeps?: string[];
    /** Show field based on conditions. If not provided, shows by default, else evaluates visibility. */
    showIf?: ShowIf<S, Extract<P, string>>;
  };
};

// FieldProps keyed by dot-paths of the form values
export type FieldProps<TValues> = Partial<
  Record<DotPaths<TValues>, FieldOverride>
>;

type BaseRendererProps<TValue> = {
  field: FieldDef;
  controlProps: {
    name: string;
    value: TValue;
    onChange: (v: TValue) => void;
    onBlur: () => void;
  };
  error?: string;
};

/** Narrowed controlProps value types based on FieldKind  */
export type KindRendererProps<K extends FieldKind> = K extends "string"
  ? BaseRendererProps<string | undefined>
  : K extends "number"
  ? BaseRendererProps<number | undefined>
  : K extends "boolean"
  ? BaseRendererProps<boolean | undefined>
  : K extends "date"
  ? BaseRendererProps<Date | string | undefined>
  : K extends "enum"
  ? BaseRendererProps<string | undefined>
  : K extends "array"
  ? BaseRendererProps<any[] | undefined>
  : BaseRendererProps<any>;

/** Allow per-type and per-field custom renderers */
export type FieldRendererProps<
  TFieldValues extends Record<string, any>,
  TName extends keyof TFieldValues = keyof TFieldValues
> = {
  field: FieldDef;
  controlProps: {
    name: TName;
    value: TFieldValues[TName];
    onChange: (v: TFieldValues[TName]) => void;
    onBlur: () => void;
  };
  error?: string;
};

export type KindRendererFn<K extends FieldKind> = (
  p: KindRendererProps<K>
) => React.ReactNode;

export type FieldRendererFn<
  TValues extends Record<string, any>,
  K extends keyof TValues
> = (p: FieldRendererProps<TValues, K>) => React.ReactNode;

export type KindRendererMap = Partial<{
  [K in FieldKind]: KindRendererFn<K>;
}>;

export type FieldRendererMap<TValues extends Record<string, any>> = Partial<{
  [K in keyof TValues]: FieldRendererFn<TValues, K>;
}>;

// PathValue: resolves T["a"]["b"] for P = "a.b"
type PathValue<T, P extends string> = P extends `${infer K}.${infer Rest}`
  ? K extends keyof T
    ? PathValue<T[K], Rest>
    : unknown
  : P extends keyof T
  ? T[P]
  : unknown;

type FieldRendererForPath<TValues, P extends DotPaths<TValues>> = (props: {
  field: FieldDef;
  controlProps: {
    name: string;
    value: PathValue<TValues, P>;
    onChange: (v: PathValue<TValues, P>) => void;
    onBlur: () => void;
  };
  error?: string;
}) => React.ReactNode;

/***********************************************************************************/
/** Implementation of Conditional Fields */
/***********************************************************************************/

// Comparable values allowed in comparisons
export type Comparable = string | number | boolean | null | undefined | RegExp;

/** A comparison operator */
export type ComparisonOperator =
  | { $eq: Comparable }
  | { $ne: Comparable }
  | { $gt: number }
  | { $gte: number }
  | { $lt: number }
  | { $lte: number }
  | { $in: Comparable[] }
  | { $nin: Comparable[] };

export type FieldComparison<S extends ZodObject<any>, K extends string> = {
  field: Exclude<DotPaths<z.infer<S>>, K>;
} & ComparisonOperator;

/** A Logical Operator */
export type LogicalOperator<S extends z.ZodObject<any>, K extends string> =
  | { $and: ShowIf<S, K>[] }
  | { $or: ShowIf<S, K>[] }
  | { $not: ShowIf<S, K> };

export type ShowIf<S extends z.ZodObject<any>, K extends string> =
  | FieldComparison<S, K>
  | LogicalOperator<S, K>;
