import { z } from "zod";

export const GRADES = ["6", "7", "8", "9", "10", "11", "12", "PG"] as const;
export const TESTS = ["SSAT", "ISEE", "PSAT", "SAT", "PreACT", "ACT"] as const;
export const SCHOOL_TYPES = ["independent", "religious", "military", "arts", "public"] as const;

export const checkSchema = z.object({
  livesInUs: z.boolean(),
  enteringGrade: z.enum(GRADES),
  dateOfBirth: z.string().optional(),
  gender: z.enum(["girl", "boy", "unlisted"]),
  usState: z.string().min(2, "Choose a state"),
  tests: z.array(z.string()),
  gpa: z.string().optional(),
  gpaScale: z.string().optional(),
  preferredStates: z.array(z.string()).optional(),
  boardingPreference: z.enum(["5-day", "7-day", "either"]).optional(),
  schoolTypes: z.array(z.string()).optional(),
  interests: z.string().optional(),
  activities: z.string().optional(),
  sports: z.string().optional(),
  annualBudget: z.string().optional(),
  wantsAid: z.boolean().optional(),
});

export type CheckInput = z.infer<typeof checkSchema>;
