import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluateSchool } from "../js/eligibility.js";
import { schools, exclusions } from "../js/schools.js";

const today = "2026-12-01";
const gradeNine = {
  enteringGrade: "9",
  dateOfBirth: "2012-04-02",
  gender: "girl",
  state: "MA",
  tests: ["SSAT"],
};

function byName(name) {
  const found = schools.find((school) => school.name === name);
  assert.ok(found, name);
  return found;
}

describe("catalog", () => {
  it("covers open schools and keeps closed schools off the list", () => {
    assert.ok(schools.length > 200);
    assert.ok(exclusions.length > 20);
    assert.equal(schools.some((school) => school.name === "Phillips Exeter Academy"), true);
    assert.equal(exclusions.some((school) => school.reason === "closed"), true);
  });

  it("never shows a deadline that was not verified on a school page", () => {
    for (const school of schools) {
      if (school.dates.verified) {
        assert.ok(school.dates.sourceUrl.startsWith("https://"));
        assert.equal(school.dates.lastChecked, "2026-12-01");
        assert.ok(school.dates.applicationDeadline);
      } else {
        assert.equal(school.dates.applicationDeadline, null);
        assert.equal(school.dates.financialAid, null);
        assert.equal(school.dates.decision, null);
      }
    }
  });

  it("checks the sample grade 9 student against the verified schools", () => {
    assert.equal(evaluateSchool(gradeNine, byName("Phillips Exeter Academy"), today).status, "meets");
    assert.equal(evaluateSchool(gradeNine, byName("Phillips Academy"), today).status, "meets");
    assert.equal(evaluateSchool(gradeNine, byName("Hotchkiss School"), today).status, "meets");
    assert.equal(evaluateSchool(gradeNine, byName("Groton School"), today).status, "meets");
    assert.equal(evaluateSchool(gradeNine, byName("Milton Academy"), today).status, "meets");
    assert.equal(evaluateSchool(gradeNine, byName("St. Paul's School"), today).status, "not_enough");
    assert.equal(
      evaluateSchool({ ...gradeNine, tests: [] }, byName("Hotchkiss School"), today).status,
      "can_finish",
    );
    assert.equal(
      evaluateSchool({ ...gradeNine, enteringGrade: "12" }, byName("Milton Academy"), today).status,
      "does_not_meet",
    );
  });
});
