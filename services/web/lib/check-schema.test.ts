import { describe, expect, it } from "vitest";
import { checkSchema } from "./check-schema";

describe("check form", () => {
  it("accepts a student who lives in the United States", () => {
    const parsed = checkSchema.parse({
      livesInUs: true,
      enteringGrade: "9",
      dateOfBirth: "2012-04-02",
      gender: "girl",
      usState: "NH",
      tests: ["SSAT"],
      preferredStates: ["NH", "MA"],
      boardingPreference: "either",
    });
    expect(parsed.enteringGrade).toBe("9");
    expect(parsed.preferredStates).toContain("MA");
  });

  it("rejects a profile with no state", () => {
    const parsed = checkSchema.safeParse({
      livesInUs: true,
      enteringGrade: "9",
      gender: "girl",
      usState: "",
      tests: [],
    });
    expect(parsed.success).toBe(false);
  });
});
