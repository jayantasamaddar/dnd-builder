import { z } from "zod";
import { PatientSchema } from "./patient";

export const sampleStatus = [
  "Pending",
  "Accepted",
  "Processing",
  "In-Review",
  "Completed",
] as const;
export const sampleType = ["Blood", "Urine"] as const;

export const SampleSchema = z.object({
  id: z
    .string({ description: "Unique ID of the sample" })
    .min(6, "ID should at least be six characters long!")
    .readonly(),
  type: z.enum(sampleType, { description: "Type of the sample" }),
  status: z.enum(sampleStatus, {
    description: "Status of the sample in the sampling pipeline",
  }),
  patient: PatientSchema,
  collected_at: z
    .string({
      description:
        "Timestamp indicating the time when the sample was collected",
    })
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date string",
    })
    .optional(),
  processed_at: z
    .string({
      description:
        "Timestamp indicating the time when the sample was processed",
    })
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date string",
    })
    .optional(),
  completed_at: z
    .string({
      description:
        "Timestamp indicating the time when the sampling pipeline was completed",
    })
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date string",
    })
    .optional(),
});

export type SampleStatus = (typeof sampleStatus)[number];
export type SampleType = (typeof sampleType)[number];
export type Sample = z.infer<typeof SampleSchema>;

// export interface Sample {
//   /** Unique ID of the sample */
//   id: string;
//   /** Type of the sample */
//   type: SampleType;
//   /** Status of the sample in the sampling pipeline */
//   status: SampleStatus;
//   /** Full name of the patient */
//   patient: Patient;
//   /** Sample collection done at */
//   collected_at?: string;
//   /** Sampling process completed at */
//   processed_at?: string;
//   /** Overall sampling process finished at */
//   completed_at?: string;
// }
