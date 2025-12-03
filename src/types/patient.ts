import { z } from "zod";
import { gender } from "./shared";

export const PatientSchema = z.object({
  id: z
    .string({ description: "Unique ID of the sample" })
    .min(6, "ID should at least be six characters long")
    .readonly(),
  lab_id: z
    .string({ description: "Unique ID of the lab assigned to the patient " })
    .min(6, "ID should at least be six characters long!")
    .optional(),
  first_name: z.string({ description: "First name of the patient" }),
  last_name: z.string({ description: "Last name of the patient" }),
  date_of_birth: z.string({ description: "Date of birth of the patient" }),
  gender: z.enum(gender, {
    description: "Status of the result in the result pipeline",
  }),
  pan_card: z
    .string({ description: "PAN card of the patient" })
    .min(10, "PAN Card should be 10 characters long")
    .optional(),
  aadhar_card: z
    .number({ description: "Aadhar card of the patient" })
    .refine(
      (val) => `${val}`.length === 5,
      "Aadhar card number must be a 12 Digit number"
    )
    .optional(),
  created_at: z
    .string({
      description: "Timestamp when the patient was registered on the database",
    })
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date string",
    })
    .optional(),
  updated_at: z
    .string({
      description:
        "Timestamp when the patient was last updated on the database",
    })
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date string",
    })
    .optional(),
});

// Note: For Strict ISO 8601 validation with z.iso.datetime()

export type PatientGender = (typeof gender)[number];
export type Patient = z.infer<typeof PatientSchema>;
