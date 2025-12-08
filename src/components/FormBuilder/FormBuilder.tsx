import React from "react";
import {
  useForm,
  Controller,
  UseFormReturn,
  useController,
} from "react-hook-form";
import z, {
  ZodArray,
  ZodBoolean,
  ZodDate,
  ZodEffects,
  ZodEnum,
  ZodNativeEnum,
  ZodNumber,
  ZodObject,
  ZodString,
  ZodTypeAny,
} from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Button,
  Checkbox,
  Input,
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
  Switch,
  Text,
} from "../ui";

import type {
  FieldKind,
  FieldDef,
  FieldOverride,
  FieldProps,
  DotPaths,
  KindRendererMap,
  FieldRendererMap,
  FieldRendererProps,
  FieldPropsByKindMap,
  FieldName,
  FieldKindMap,
  FieldRendererFn,
} from "./types";
import {
  defaultWidgetsRegistry,
  useWidgetRegistry,
  WidgetRegistry,
} from "./widgets";
import {
  mergeFieldProps,
  extractFields,
  toDateInput,
  getError,
  evaluateShowIf,
} from "./helpers";
import { PrimitiveArrayEditor } from "./widgets/components/PrimitiveArrayEditor";

type Primitive =
  | ZodString
  | ZodNumber
  | ZodBoolean
  | ZodDate
  | ZodEnum<[string, ...string[]]>
  | ZodNativeEnum<any>;

type CommonHandlers<T> = {
  onSubmit: (data: T) => void | Promise<void>;
  onChange?: (name: string, value: any, all: T) => void;
  onSelect?: (name: string, value: any, all: T) => void; // useful for enums/selects
};

/**
 * Props for the FormBuilder
 *
 * @export
 * @typedef {FormBuilderProps}
 * @template {ZodObject<any>} S
 * @template {Record<DotPaths<z.infer<S>>, FieldKind>} F
 * @template {WidgetRegistry} [R=typeof defaultWidgetsRegistry]
 */
export type FormBuilderProps<
  S extends ZodObject<any>,
  F extends Record<DotPaths<z.infer<S>>, FieldKind>,
  R extends WidgetRegistry = typeof defaultWidgetsRegistry
> = {
  form?: UseFormReturn<z.infer<S>>;
  schema: S | ZodEffects<S>;
  defaultValues?: Partial<z.infer<S>>;
  kindRenderers?: KindRendererMap;
  fieldRenderers?: FieldRendererMap<z.infer<S>>;
  widgets?: R;
  submitLabel?: string;
  fieldProps?: FieldPropsByKindMap<S, F, R>;
} & CommonHandlers<z.infer<S>>;

/*************************************************************************************/
// MAIN COMPONENT
/*************************************************************************************/

// Form Builder is a component that helps build forms seamlessly by supplying a
export const FormBuilder = <
  S extends ZodObject<any>,
  F extends Record<DotPaths<z.infer<S>>, FieldKind>,
  R extends WidgetRegistry = typeof defaultWidgetsRegistry
>({
  form: externalForm,
  ...props
}: FormBuilderProps<S, F, R>) => {
  const raw = props.schema;
  const resolvedSchema =
    raw instanceof ZodEffects ? (raw as any)._def.schema : raw;

  const fields = mergeFieldProps(
    extractFields(resolvedSchema),
    props.fieldProps
  );

  const form =
    externalForm ??
    useForm<z.infer<S>>({
      resolver: zodResolver(props.schema as any),
      defaultValues: props.defaultValues as any,
      mode: "onChange",
    });

  const {
    handleSubmit,
    control,
    formState: { errors },
    watch,
  } = form;

  // ---------- Build list of dependencies used by showIf across all fields ----------
  const showIfDepsPerField = React.useMemo(() => {
    const map: Record<string, string[]> = {};
    function collectFromCond(cond: any, acc: Set<string>) {
      if (!cond) return;
      if (cond.$and)
        return cond.$and.forEach((c: any) => collectFromCond(c, acc));
      if (cond.$or)
        return cond.$or.forEach((c: any) => collectFromCond(c, acc));
      if (cond.$not) return collectFromCond(cond.$not, acc);
      // field comparison
      if (cond.field) acc.add(String(cond.field));
    }

    for (const f of fields) {
      const acc = new Set<string>();
      collectFromCond(f.showIf, acc);
      map[f.name] = Array.from(acc);
    }
    return map;
  }, [fields]);

  // union of all deps for watch subscription
  const allShowIfDeps = React.useMemo(() => {
    const s = new Set<string>();
    for (const arr of Object.values(showIfDepsPerField)) {
      for (const p of arr) s.add(p);
    }
    return Array.from(s);
  }, [showIfDepsPerField]);

  const allValues = watch();
  const watchedShowIfValues = watch(allShowIfDeps as any[]);

  // Create a small map of the watched values (path -> value)
  const watchedValuesMap = React.useMemo(() => {
    const m: Record<string, any> = {};
    for (let i = 0; i < allShowIfDeps.length; i++) {
      m[allShowIfDeps[i]] = watchedShowIfValues?.[i];
    }
    return m;
    // We use watchedShowIfValues as dependency (it changes when relevant fields change)
  }, [JSON.stringify(watchedShowIfValues ?? []), allShowIfDeps.join("|")]);

  // ---------- Compute visibility map using memoization ----------
  // Use the watched subset as the trigger; evaluator receives full allValues so it can access any field if needed.
  const visibilityMap = React.useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const f of fields) {
      try {
        const cond = f.showIf;
        // evaluateShowIf accepts generic S but runtime we just pass the values object
        // We pass full allValues so widgetProps can use any field; memoization is driven by watchedShowIfValues above.
        map[f.name] = cond
          ? evaluateShowIf(cond, allValues as Record<string, any>, f.name)
          : true;
      } catch (err) {
        // In non-production environments: emit errors
        if (process.env.NODE_ENV !== "production") {
          console.error("Error evaluating showIf for field", f.name, err);
        }
        // In production: Hide on error (Fail-safe)
        map[f.name] = false;
      }
    }
    return map;
    // Dependencies: when watchedShowIfValues changes, re-evaluate
  }, [
    JSON.stringify(watchedShowIfValues ?? []),
    fields,
    JSON.stringify(allValues ?? {}),
  ]);

  // ---------- Resolve dynamic widgetProps & options (memoized) ----------
  // These run when allValues changes (safe fallback). If you want more granular deps you can provide widgetPropsDeps in overrides.
  const resolvedFieldRuntimeProps = React.useMemo(() => {
    const map: Record<
      string,
      { widgetProps?: any; options?: { label: string; value: string }[] }
    > = {};
    for (const f of fields) {
      const wprops = (f as any).widgetProps;
      const opts = (f as any).options;
      const resolvedWidgetProps =
        typeof wprops === "function"
          ? wprops(allValues as Record<string, any>)
          : wprops;
      const resolvedOptions =
        typeof opts === "function"
          ? opts(allValues as Record<string, any>)
          : opts;
      map[f.name] = {
        widgetProps: resolvedWidgetProps,
        options: resolvedOptions,
      };
    }
    return map;
  }, [JSON.stringify(allValues ?? {}), fields]);

  console.log(allValues);

  const { registry } = useWidgetRegistry();

  const renderField = (f: FieldDef) => {
    // If showIf resolved to false, do not render
    // console.log({
    //   allShowIfDeps,
    //   watchedValuesMap,
    //   watchedShowIfValues,
    //   visibilityMap,
    // });
    if (!visibilityMap[f.name]) return null;

    // Use resolved runtime widgetProps/options (if any)
    // const runtime = resolvedFieldRuntimeProps[f.name] || {};
    // const mergedField: FieldDef = {
    //   ...f,
    //   widgetProps: runtime.widgetProps ?? f.widgetProps,
    //   options: runtime.options ?? f.options,
    // };

    // Precedence of render
    // 1. FieldRenderer
    // 2. Widget
    // 3. KindRenderer
    // 4. Default
    const Widget = f.widget
      ? (registry?.[f.kind]?.[f.widget] as React.ComponentType<any>)
      : undefined;
    const renderer =
      props.fieldRenderers?.[f.name] ||
      (!Boolean(Widget) && props.kindRenderers?.[f.kind]);

    // -----------------------------------------------------------------------
    // HANDLE ARRAYS BEFORE THE DEFAULT Controller PATH
    // -----------------------------------------------------------------------
    if (f.kind === "array") {
      return <PrimitiveArrayEditor key={f.name} field={f} form={form} />;
      // precedence: 1) fieldRenderer 2) widget (array widget) 3) array editors (primitive/object) 4) fallback (primitive editor)
      if (renderer) {
        // fieldRenderer expects controlProps signature — we need to synthesize controlProps for the whole array
        // use useController to get accessors. We'll render via a small wrapper component so hooks aren't conditional in the top-level function.
        return <PrimitiveArrayEditor key={f.name} field={f} form={form} />;
      }
    }

    return (
      <Controller
        key={f.name}
        name={f.name as any}
        control={control}
        render={({ field }) => {
          const error = getError(errors, f.name);
          const controlProps = {
            value: field.value,
            onChange: (v: any) => {
              field.onChange(v);
              props.onChange?.(f.name, v, {
                ...(allValues as any),
                [f.name]: v,
              });
              if (f.kind === "enum")
                props.onSelect?.(f.name, v, allValues as any);
            },
            onBlur: field.onBlur,
            name: field.name,
          };

          if (renderer) {
            return (
              <FieldWrapper field={f} error={error}>
                {renderer({ field: f, controlProps, error })}
              </FieldWrapper>
            );
          }

          // Render widgets
          if (Widget) {
            const widgetProps =
              (f as any).widgetProps ??
              (props.fieldProps as any)?.[f.name as string]?.widgetProps ??
              undefined;

            return (
              <FieldWrapper field={f} error={error}>
                <Widget
                  field={f}
                  controlProps={controlProps}
                  error={error}
                  widgetProps={widgetProps}
                />
              </FieldWrapper>
            );
          }

          // Default Renderers
          return (
            <FieldWrapper field={f} error={error}>
              {defaultInputFor(f, controlProps)}
            </FieldWrapper>
          );
        }}
      />
    );
  };

  return (
    <form onSubmit={handleSubmit(props.onSubmit)} noValidate>
      {fields.map(renderField)}
      <Button type="submit">{props.submitLabel}</Button>
    </form>
  );
};

/*************************************************************************************/
// Helpers
/*************************************************************************************/

function FieldWrapper({
  field: f,
  error,
  children,
}: {
  field: FieldDef;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col" style={{ marginBottom: 12 }}>
      <Label
        className={`${
          f.hidden ? "hidden" : "inline-flex gap-2 items-center"
        } font-bold pb-2`}
      >
        <span>{f.label}</span>
        {f.required && <span className="text-red-500">*</span>}
      </Label>
      {children}
      {error && <div style={{ color: "crimson", fontSize: 12 }}>{error}</div>}
    </div>
  );
}

// function ArrayField({
//   field: f,
//   error,
//   children,
// }: {
//   field: FieldDef;
//   error?: string;
//   children: React.ReactNode;
// }) {
//   return (
//     <FieldWrapper field={f} error={error}>
//       <Input
//           name={p.name.toString()}
//           type="text"
//           disabled={f.disabled}
//           readOnly={f.readOnly}
//           hidden={f.hidden}
//           value={p.value ?? ""}
//           onChange={(e) => p.onChange(e.target.value)}
//           onBlur={p.onBlur}
//         />
//     </FieldWrapper>
//   )
// }

// ---------- default inputs ----------
function defaultInputFor(
  f: FieldDef,
  p: FieldRendererProps<any>["controlProps"]
) {
  switch (f.kind) {
    case "string":
      return (
        <Input
          name={p.name.toString()}
          type="text"
          disabled={f.disabled}
          readOnly={f.readOnly}
          hidden={f.hidden}
          value={p.value ?? ""}
          onChange={(e) => p.onChange(e.target.value)}
          onBlur={p.onBlur}
        />
      );
    case "number":
      return (
        <Input
          name={p.name.toString()}
          type="number"
          inputMode="decimal"
          disabled={f.disabled}
          readOnly={f.readOnly}
          hidden={f.hidden}
          value={p.value ?? ""}
          onChange={(e) =>
            p.onChange(
              e.target.value === "" ? undefined : Number(e.target.value)
            )
          }
          onBlur={p.onBlur}
        />
      );
    case "boolean":
      let markup: React.JSX.Element;
      switch (f.widget) {
        case "switch": {
          markup = (
            <Switch
              name={p.name.toString()}
              disabled={f.disabled}
              hidden={f.hidden}
              checked={!!p.value}
              onCheckedChange={(state) => p.onChange(state)}
              onBlur={p.onBlur}
            />
          );
          return f.description ? (
            <div className="flex items-center gap-2">
              {markup}
              {f.description}
            </div>
          ) : (
            markup
          );
        }
        default: {
          markup = (
            <Checkbox
              name={p.name.toString()}
              disabled={f.disabled}
              hidden={f.hidden}
              checked={!!p.value}
              onCheckedChange={(state) => p.onChange(state)}
              onBlur={p.onBlur}
            />
          );
          return f.description ? (
            <div className="flex items-center gap-2">
              {markup}
              {f.description}
            </div>
          ) : (
            markup
          );
        }
      }

    case "date":
      return (
        <Input
          type="date"
          name={p.name.toString()}
          disabled={f.disabled}
          readOnly={f.readOnly}
          hidden={f.hidden}
          value={p.value ? toDateInput(p.value) : ""}
          onChange={(e) =>
            p.onChange(e.target.value ? new Date(e.target.value) : undefined)
          }
          onBlur={p.onBlur}
        />
      );
    case "enum":
      return (
        <Select
          name={p.name.toString()}
          disabled={f.disabled}
          onValueChange={(v) => p.onChange(v)}
          value={p.value ?? ""}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Select..." />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup onBlur={p.onBlur}>
              {/* <SelectLabel>Fruits</SelectLabel> */}
              {f.options?.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      );
    //   return (
    //     <select
    //       name={p.name.toString()}
    //       value={p.value ?? ""}
    //       onChange={(e) => p.onChange(e.target.value)}
    //       onBlur={p.onBlur}
    //     >
    //       <option value="" disabled>
    //         Select…
    //       </option>
    //       {f.options?.map((o) => (
    //         <option key={o.value} value={o.value}>
    //           {o.label}
    //         </option>
    //       ))}
    //     </select>
    //   );
    case "array":
      // by default: simple comma-separated editor (override via renderers in real apps)
      return (
        <Input
          type="text"
          name={p.name.toString()}
          disabled={f.disabled}
          readOnly={f.readOnly}
          hidden={f.hidden}
          value={Array.isArray(p.value) ? p.value.join(", ") : ""}
          onChange={(e) =>
            p.onChange(
              e.target.value
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean)
            )
          }
          onBlur={p.onBlur}
          placeholder="a, b, c"
        />
      );
    default:
      return (
        <Input
          name={p.name.toString()}
          type="text"
          disabled={f.disabled}
          readOnly={f.readOnly}
          hidden={f.hidden}
          value={p.value ?? ""}
          onChange={(e) => p.onChange(e.target.value)}
          onBlur={p.onBlur}
        />
      );
  }
}

function ArrayFieldRendererWrap({
  field,
  form,
  renderer,
}: {
  field: FieldDef;
  form: UseFormReturn<any>;
  renderer: FieldRendererFn<typeof field, any>;
}) {
  const { control } = form;
  const { field: vf } = useController({ name: field.name as any, control });
  const error = getError(form.formState.errors, field.name);
  const controlProps = {
    value: vf.value,
    onChange: (v: any) => vf.onChange(v),
    onBlur: vf.onBlur,
    name: vf.name,
  };
  return (
    <FieldWrapper field={field} error={error}>
      {renderer({ field, controlProps, error })}
    </FieldWrapper>
  );
}
