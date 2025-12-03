# FormBuilder

- [FormBuilder](#formbuilder)
- [Features](#features)
  - [Usage](#usage)
  - [Custom Rendering](#custom-rendering)
  - [Conditional Rendering](#conditional-rendering)
  - [Form Styling and Layout](#form-styling-and-layout)

The `FormBuilder` component provides a simple API to building and managing form-internals in React-powered front-ends by deriving form elements based on a `zod` schema.

One of the front-end bottlenecks to building enterprise level applications is the building and managing of multiple forms. This can easily take a lot of developer time just setting up these forms. Furthermore, any changes to the forms (adding and removing of fields), and the new form elements have to be manually added.
`FormBuilder` solves this by introducing a schema-first approach. A simple `zod` schema passed as a prop controls the rendering of the form elements.

**"Want a new form field?"** -> **Add a line to the `zod` schema**
**"Want to remove a form field?"** -> **Remove the line from the zod schema**

As simple as that.

You also get full control of the rendering of form elements, plugging into form field changes and submission.

---

# Features

1. Standardizes rendering of **Forms** in an application using a schema-first approach.
2. Custom Rendering of Form Elements:
   - FieldRenderer
   - Pluggable Widget Registry
   - KindRenderer
3. Conditional rendering of a form element on a per field basis using a `fieldProps.[field].showIf`.
   - numeric operators
   - string operators
   - membership
   - negation
   - nested logical expressions
   - dynamic option sets
   - conditional field visibility
   - conditional widget selection
4. Form Styling and Layout
5. Event Handling (`onChange`, `onBlur`, `onSubmit`)

---

## Usage

Standardized usage of the FormBuilder.

```tsx
"use client";
import { z } from "zod";
import { FormBuilder } from "@/components/FormBuilder";
import { Page } from "@/components/sections";
import { Switch } from "@/components/ui";

const sampleTypes = ["blood", "urine", "sputum", "tissue", "fluid"] as const;
const sampleStatus = [
  "pending", // Sample container given to customer and is pending collection
  "collected", // Sample is collected
  "accepted", // Sample is accepted by Department technician
  "processing", // Sample is being processed in-lab
  "in-review", // Sample processing is completed and is being evaluated for results
  "done", // Sample result is generated, and is considered done
] as const;
export type SampleType = (typeof sampleTypes)[number];
export type SampleStatus = (typeof sampleStatus)[number];

const sampleSchema = z.object({
  sample_type: z.enum(sampleTypes),
  sample_status: z.enum(sampleStatus),
  archived: z.boolean().describe("This sample will be archived"),
  consent: z.boolean().describe("Patient consent to send sample for research"),
  patient_id: z.string().uuid("Invalid Patient ID"),
  organization_id: z.string().uuid("Invalid Organization ID"),
  branch_id: z.string().uuid("Invalid Branch ID"),
});

export default function NewSamplePage() {
  return (
    <Page heading="New Sample">
      <FormBuilder
        schema={sampleSchema}
        defaultValues={{
          archived: false,
          patient_id: "65661481-eaa8-4855-8885-e65023fdb35c",
          organization_id: "8b735d02-6ec7-4700-a27d-ceec056c983f",
          branch_id: "75b218c1-7180-4cd6-b9a2-b100a08786e7",
        }}
        fieldProps={{
          organization_id: {
            hidden: true,
          },
          branch_id: {
            hidden: true,
          },
        }}
        onChange={(name, value, all) => {
          // cross-field logic? do it here
          // console.log("changed", name, value, all);
        }}
        onSelect={(name, value) => {
          // special handling for selects
          // console.log("select", name, value);
        }}
        onSubmit={async (data) => {
          // call API; server expects ISO date for launchDate
          // const payload = { ...data, launchDate: data.launchDate?.toISOString() ?? null };
          // await api.createProduct(payload);
          alert(JSON.stringify(data, null, 2));
        }}
        // fieldRenderers={{
        //   archived: ({ field: f, controlProps: p }) => {
        //     const markup = (
        //       <Switch
        //         name={p.name}
        //         disabled={f.disabled}
        //         hidden={f.hidden}
        //         checked={!!p.value}
        //         onCheckedChange={(state) => p.onChange(state)}
        //         onBlur={p.onBlur}
        //       />
        //     );
        //     return f.description ? (
        //       <div className="flex items-center gap-2">
        //         {markup}
        //         {f.description}
        //       </div>
        //     ) : (
        //       markup
        //     );
        //   },
        // }}
        kindRenderers={{
          boolean: ({ field: f, controlProps: p }) => {
            const markup = (
              <Switch
                name={p.name}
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
          },
        }}
        submitLabel="Save Sample"
      />
    </Page>
  );
}
```

---

## Custom Rendering

Rendering of form elements is set at two levels:

1. Global level, provided by `FormProvider`.
2. Component level, provided by each individual `FormBuilder` component, specific to the particular form.

The rendering of form elements occurs in the following order:

1. **FieldRenderer**: A `FieldRenderer` supplied by the `fieldRenderer` prop at the component level. Since this is field specific, setting `fieldRenderers` for specific fields, overrides form elements for that field.
2. **Widget**: If a `widget` is specified in the `fieldProps` prop at the component level,

// Precedence of render
// 1. FieldRenderer
// 2. Widget
// 3. KindRenderer
// 4. Default

1. The `defaultWidgetRegistry`

---

## Conditional Rendering

---

## Form Styling and Layout

---
