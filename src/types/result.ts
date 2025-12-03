import { z } from "zod";
import { PatientSchema } from "./patient";
import { SampleSchema } from "./sample";

export const resultStatus = [
  "Draft",
  "Processing",
  "Submitted",
  "Marked for Revalidation",
  "Validated",
  "Revalidated",
] as const;

export const ResultSchema = z.object({
  id: z
    .string({ description: "Unique ID of the result" })
    .min(6, "ID should at least be six characters long!")
    .readonly(),
  //   sample: z.object({
  //     id: z.string({ description: "Unique ID of the patient" }).min(6, "ID should at least be six characters long!").readonly(),
  //     first_name: z.string({ description: "First name of the patient" }).optional(),
  //     last_name: z.string({ description: "Last name of the patient" }).optional(),
  //     gender: z.enum(["male", "female", "other"], { description: "Status of the result in the result pipeline" }).optional()
  //   }, { description: "The object representing the sample" }),
  sample: SampleSchema.omit({ patient: true }).extend({
    patient: PatientSchema.pick({
      id: true,
      first_name: true,
      last_name: true,
      gender: true,
    })
      .partial({ first_name: true, last_name: true, gender: true })
      .strict(),
  }),
  patient: PatientSchema,
  status: z
    .enum(resultStatus, {
      description: "Status of the result in the result pipeline",
    })
    .optional(),
  processed_at: z.coerce
    .string({
      description:
        "Timestamp indicating the time when the result was processed",
    })
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date string",
    })
    .optional(),
  validated_at: z
    .string({
      description:
        "Timestamp indicating the time when the result was validated",
    })
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date string",
    })
    .optional(),
  revalidated_at: z
    .string({
      description:
        "Timestamp indicating the time when the result was revalidated",
    })
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date string",
    })
    .optional(),
  revalidate_reason: z
    .boolean({ description: "Reason for revalidation" })
    .optional(),
  created_at: z
    .string({
      description: "Timestamp when the result was registered on the database",
    })
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date string",
    })
    .optional(),
  updated_at: z
    .string({
      description: "Timestamp when the result was last updated on the database",
    })
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date string",
    })
    .optional(),
});

export type ResultStatus = (typeof resultStatus)[number];
export type Result = z.infer<typeof ResultSchema>;

// export interface Result {
//   /** Unique ID of the sample */
//   id: string;
//   /** The sample */
//   sample: Omit<Sample, "patient"> & {
//     patient?: Partial<Pick<Patient, "first_name" | "last_name" | "gender">> &
//       Pick<Patient, "id">;
//   };
//   /** The patient */
//   patient: Patient;
//   /** Status of the result in the result pipeline */
//   status: ResultStatus;
//   /** Sampling process completed at */
//   processed_at?: string;
//   /** Result validated at */
//   validated_at?: string;
//   /** Result revalidated at */
//   revalidated_at?: string;
//   /** Reason behind revalidation */
//   revalidate_reason?: string;
//   /** Timestamp when this result was created */
//   created_at?: string;
//   /** Timestamp when this result was last updated */
//   updated_at?: string;
// }
