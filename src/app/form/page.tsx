"use client";

import { z } from "zod";
import { FieldKindMap, FormBuilder } from "@/components/FormBuilder";
import { Page } from "@/components/sections/Page";
import { Switch } from "@/components/ui";
import { DefaultWidgetsRegistry } from "@/components/FormBuilder/widgets";
import { Patient } from "@/types";
import { useEffect, useState } from "react";
import { entitySelectProps } from "@/components/FormBuilder/widgets/components/select";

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
  patient: z.string().uuid("Invalid Patient ID"),
  sample_type: z.enum(sampleTypes),
  sample_status: z.enum(sampleStatus),
  archived: z.boolean().describe("This sample will be archived"),
  consent: z.boolean().describe("Patient consent to send sample for research"),
  nominees: z.array(z.string()),
  organization_id: z.string().uuid("Invalid Organization ID"),
  branch_id: z.string().uuid("Invalid Branch ID"),
  // test_object: z.object({
  //   branch_id: z.string().uuid("Invalid Branch ID"),
  // }),
  // test_strarray: z.array(z.string()),
});

type SampleSchema = typeof sampleSchema;
export type Sample = z.infer<SampleSchema>;

type SampleFieldKinds = FieldKindMap<SampleSchema>;

// const ProductSchema = z.object({
//   name: z.string().min(2, "Name is too short"),
//   price: z.number().nonnegative("Price must be >= 0"),
//   status: z.enum(["draft", "active", "archived"]),
//   launchDate: z.date().optional(),
//   tags: z.array(z.string()).default([]),
//   // nested object example
//   shipping: z.object({
//     weightKg: z.number().positive("Weight must be > 0"),
//     fragile: z.boolean().default(false),
//   }),
// });

type PatientNestedTest = Patient & { nested_field: { nested_field_1: string } };

async function getPatients(): Promise<PatientNestedTest[]> {
  // Fetch data from your API here.
  return new Promise((resolve) => {
    // simulate network delay
    setTimeout(
      () =>
        resolve([
          {
            id: "d1c896b9-156b-411e-99b9-f655419a9a23",
            first_name: "Jayanta",
            last_name: "Samaddar",
            date_of_birth: "11-09-1991",
            gender: "male",
            pan_card: "EFSPS2659Q",
            nested_field: {
              nested_field_1: "something for Jayanta",
            },
            aadhar_card: 351828523502,
            created_at: "2025-06-11T10:30:29.637Z",
            updated_at: "2025-06-12T10:30:29.637Z",
          },
          {
            id: "ea801eed-64c8-4c23-bbf8-5c837b9b1e35",
            first_name: "Soumojit",
            last_name: "Ghosh",
            date_of_birth: "18-05-1991",
            gender: "male",
            pan_card: "EFSPS2659Q",
            nested_field: {
              nested_field_1: "something for Soumojit",
            },
            aadhar_card: 351828523502,
            created_at: "2025-06-11T10:30:29.637Z",
            updated_at: "2025-06-12T10:30:29.637Z",
          },
          {
            id: "279276f2-c2ae-4fb9-88f9-687addaedb83",
            first_name: "Nupur",
            last_name: "Samaddar",
            date_of_birth: "13-08-1965",
            gender: "female",
            pan_card: "EFSPS2659Q",
            nested_field: {
              nested_field_1: "something for Nupur",
            },
            aadhar_card: 351828523502,
            created_at: "2025-06-11T10:30:29.637Z",
            updated_at: "2025-06-12T10:30:29.637Z",
          },
          // ...
        ]),
      1000
    );
  });
}

export default function NewSamplePage() {
  const [patients, setPatients] = useState<PatientNestedTest[]>([]);
  const [patientsLoading, setPatientsLoading] = useState<boolean>(false);

  useEffect(() => {
    (async () => {
      try {
        setPatientsLoading(true);
        const data = await getPatients();
        setPatients(data);
        setPatientsLoading(false);
        if (data !== undefined) throw new Error("Samples data not found!");
      } catch (e) {
        return;
      }
    })();
  }, [getPatients, setPatientsLoading]);

  return (
    <Page heading="New Sample">
      <FormBuilder<
        SampleSchema,
        FieldKindMap<SampleSchema>,
        DefaultWidgetsRegistry
      >
        schema={sampleSchema}
        defaultValues={{
          archived: false,
          organization_id: "8b735d02-6ec7-4700-a27d-ceec056c983f",
          branch_id: "75b218c1-7180-4cd6-b9a2-b100a08786e7",
          nominees: [],
        }}
        fieldProps={{
          organization_id: {
            hidden: true,
          },
          branch_id: {
            hidden: true,
          },
          patient: {
            widget: "entity-select",
            widgetProps: entitySelectProps<PatientNestedTest>({
              options: patients,
              loading: patientsLoading,
              valueKey: "id",
              label: (p) => `${p.first_name} ${p.last_name}`,
              placeholder: "Select patient...",
            }),
          },
          sample_type: {
            showIf: {
              field: "patient",
              $ne: undefined,
            },
          },
          sample_status: {
            showIf: {
              $and: [
                { field: "sample_type", $ne: undefined },
                { field: "organization_id", $ne: undefined },
              ],
            },
          },
        }}
        // kindRenderers={{
        //   boolean: ({ field: f, controlProps: p }) => {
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
          const parsedData = {
            ...data,
            patient_id: data.patient,
            patient: undefined,
            nominees: data.nominees.filter((d) => d !== ""),
          };
          alert(JSON.stringify(parsedData, null, 2));
        }}
        submitLabel="Save Sample"
      />
    </Page>
  );
}
