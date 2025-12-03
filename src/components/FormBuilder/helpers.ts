import z, {
  ZodArray,
  ZodBoolean,
  ZodDate,
  ZodEffects,
  ZodEnum,
  ZodNativeEnum,
  ZodNumber,
  ZodString,
  type ZodObject,
  type ZodTypeAny,
} from "zod";
import type {
  FieldDef,
  FieldKind,
  FieldOverride,
  FieldProps,
  FieldName,
  Comparable,
  FieldComparison,
  ShowIf,
} from "./types";

// Helpers — unwrap effects/optionals/nullables for inspection
export function unwrap(schema: ZodTypeAny): ZodTypeAny {
  let cur = schema;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    if (cur instanceof ZodEffects) {
      cur = (cur as any)._def.schema;
      continue;
    }
    // @ts-ignore
    if (
      cur?._def?.typeName === "ZodOptional" ||
      cur?._def?.typeName === "ZodNullable"
    ) {
      // @ts-ignore
      cur = cur._def.innerType;
      continue;
    }
    break;
  }
  return cur;
}

// Generate Field Kind Map
export function generateFieldKindMap<S extends ZodObject<any>>(
  schema: S | ZodEffects<S>
): Record<FieldName<S>, FieldKind> {
  const resolvedSchema =
    schema instanceof ZodEffects ? (schema as any)._def.schema : schema;
  const shape = resolvedSchema.shape;
  const obj: Record<string, FieldKind> = {};
  for (const k in shape) {
    const zod = shape[k];
    const kind = mapZodToKind(zod);
    obj[k] = kind;
  }
  return obj as Record<FieldName<S>, FieldKind>;
}

export function mapZodToKind(schema: ZodTypeAny): FieldKind {
  const base = unwrap(schema);
  // Many zod classes expose constructor.name/typeName, use instance checks where possible
  // Instance checks:
  // @ts-ignore
  if (base instanceof z.ZodBoolean) return "boolean";
  // @ts-ignore
  if (base instanceof z.ZodNumber) return "number";
  // @ts-ignore
  if (base instanceof z.ZodString) return "string";
  // @ts-ignore
  if (base instanceof z.ZodDate) return "date";
  // @ts-ignore
  if (base instanceof z.ZodEnum || base instanceof z.ZodNativeEnum)
    return "enum";
  // @ts-ignore
  if (base instanceof z.ZodArray) return "array";
  // @ts-ignore
  if (base instanceof z.ZodObject) return "object";

  // Fallback to checking _def.typeName (less robust but helpful)
  // @ts-ignore
  const tname = (base as any)?._def?.typeName;
  if (typeof tname === "string") {
    if (tname.includes("String")) return "string";
    if (tname.includes("Number")) return "number";
    if (tname.includes("Boolean")) return "boolean";
    if (tname.includes("Date")) return "date";
    if (tname.includes("Enum")) return "enum";
    if (tname.includes("Array")) return "array";
    if (tname.includes("Object")) return "object";
  }

  return "unknown";
}

export function toDateInput(d: Date | string) {
  const date = typeof d === "string" ? new Date(d) : d;
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function getError(errors: any, path: string): string | undefined {
  const parts = path.split(".");
  let cur = errors;
  for (const p of parts) {
    if (!cur) return;
    cur = cur[p];
  }
  return cur?.message || undefined;
}

export function toKind(t: ZodTypeAny): FieldKind {
  const u = unwrap(t);
  if (u instanceof ZodString) return "string";
  if (u instanceof ZodNumber) return "number";
  if (u instanceof ZodBoolean) return "boolean";
  if (u instanceof ZodDate) return "date";
  if (u instanceof ZodEnum || u instanceof ZodNativeEnum) return "enum";
  if (u instanceof ZodArray) return "array";
  // objects handled recursively
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if ((u as any)?._def?.typeName === "ZodObject") return "object";
  return "unknown";
}

export function labelize(s: string) {
  return s
    .replaceAll(/[_\-\.]/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
}

// Extract flat field list from a ZodObject (dot paths for nested)
export function extractFields(schema: ZodObject<any>, prefix = ""): FieldDef[] {
  const shape = schema.shape;
  const fields: FieldDef[] = [];

  for (const [key, zod] of Object.entries<ZodTypeAny>(shape)) {
    const path = prefix ? `${prefix}.${key}` : key;
    const k = toKind(zod);
    const u = unwrap(zod);

    // Optional or Nullable anywhere in the chain
    const required = !(zod.isOptional() || zod.isNullable());

    // If k is object recursively call extractFields and continue for the rest
    if (k === "object") {
      fields.push(...extractFields(u as ZodObject<any>, path));
      continue;
    }

    const def: FieldDef = {
      name: path,
      kind: k,
      zod,
      label: labelize(key),
      description: zod.description,
      required,
    };

    if (k === "enum") {
      const values =
        u instanceof ZodEnum
          ? (u.options as [string, ...string[]])
          : Object.values((u as ZodNativeEnum<any>)._def.values).filter(
              (v) => typeof v === "string"
            );
      def.options = values.map((v) => ({ label: labelize(v), value: v }));
    }

    fields.push(def);
  }

  return fields;
}

export function mergeFieldProps<S extends ZodTypeAny>(
  fields: FieldDef[],
  fieldProps?: FieldProps<S>
): FieldDef[] {
  if (!fieldProps) return fields;

  // cast once for indexing
  const propsIndexable = fieldProps as Record<string, FieldOverride>;

  // merge user-provided fieldProps into fields (optional)
  return fields.map((f) => {
    const overrides = propsIndexable?.[f.name];
    if (!overrides) return f;
    return {
      ...f,
      disabled: overrides.disabled ?? f.disabled,
      readOnly: overrides.readOnly ?? f.readOnly,
      hidden: overrides.hidden ?? f.hidden,
      widget: overrides.widget ?? f.widget,
      widgetProps: overrides.widgetProps ?? f.widgetProps,
      showIf: overrides.showIf ?? f.showIf,
    };
  });
}

function getValueByDotPath(obj: Record<string, any>, path: string): any {
  const parts = path.split(".");
  let cur: any = obj;
  for (const p of parts) {
    if (cur == null) return undefined;
    cur = cur[p];
  }
  return cur;
}

/** Safe check if a value is RegExp */
function isRegExp(v: any): v is RegExp {
  return Object.prototype.toString.call(v) === "[object RegExp]";
}

/** Compare a single value with a Comparable comparator (supports RegExp for strings) */
function compareComparable(
  val: any,
  comp: Comparable | undefined,
  op: "$eq" | "$ne"
): boolean {
  //   if (comp === undefined) return true; // no comparator applied
  if (isRegExp(comp)) {
    // only meaningful for string-like values
    const s = val == null ? "" : String(val);
    const matched = comp.test(s);
    return op === "$eq" ? matched : !matched;
  } else {
    // normal strict equality
    return op === "$eq" ? val === comp : val !== comp;
  }
}

/** Check membership where candidates may be RegExp */
function arrayIncludesComparable(arr: Comparable[], val: any): boolean {
  for (const candidate of arr) {
    if (isRegExp(candidate)) {
      if (candidate.test(String(val ?? ""))) return true;
    } else {
      if (val === candidate) return true;
    }
  }
  return false;
}

/** Evaluate a single FieldComparison for given values */
export function evaluateShowIf<S extends z.ZodObject<any>>(
  showIf: ShowIf<S, string>,
  values: Record<string, any>,
  currentField: string
): boolean {
  // Logical operators
  if ("$and" in showIf) {
    return showIf.$and.every((c) => evaluateShowIf(c, values, currentField));
  }
  if ("$or" in showIf) {
    return showIf.$or.some((c) => evaluateShowIf(c, values, currentField));
  }
  if ("$not" in showIf) {
    return !evaluateShowIf(showIf.$not, values, currentField);
  }

  // Field comparison
  const { field } = showIf;

  // Do not evaluate if field to evaluate is current field (i.e. a field cannot set a condition against itself)
  // Typescript provides compile-time protection already. This is for runtime protection as a fail-safe (for e.g. if TS is not used).
  if (field === currentField) return true;

  const val = getValueByDotPath(values, String(field));

  if ("$eq" in showIf) {
    if (!compareComparable(val, showIf.$eq, "$eq")) return false;
  }
  if ("$ne" in showIf) {
    if (!compareComparable(val, showIf.$ne, "$ne")) return false;
  }

  if ("$gt" in showIf && showIf.$gt !== undefined) {
    if (!(Number(val) > showIf.$gt)) return false;
  }
  if ("$gte" in showIf && showIf.$gte !== undefined) {
    if (!(Number(val) >= showIf.$gte)) return false;
  }
  if ("$lt" in showIf && showIf.$lt !== undefined) {
    if (!(Number(val) < showIf.$lt)) return false;
  }
  if ("$lte" in showIf && showIf.$lte !== undefined) {
    if (!(Number(val) <= showIf.$lte)) return false;
  }

  if ("$in" in showIf && Array.isArray(showIf.$in)) {
    if (!arrayIncludesComparable(showIf.$in, val)) return false;
  }
  if ("$nin" in showIf && Array.isArray(showIf.$nin)) {
    if (arrayIncludesComparable(showIf.$nin, val)) return false;
  }

  return true;
}
