import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluateSchool, filterSchools, sortSchools, deadlineStatus, summarize } from "../js/eligibility.js";

function dates(partial = {}) {
  return {
    entryYear: 2027,
    earlyDecision: null,
    applicationDeadline: "2027-01-15",
    priorityDate: null,
    rolling: false,
    financialAid: "2027-01-15",
    decision: "2027-03-10",
    reply: null,
    verified: true,
    sourceUrl: "https://example.edu/admission",
    lastChecked: "2026-12-01",
    yearBasis: null,
    ...partial,
  };
}

function school(partial = {}) {
  return {
    id: partial.id || "example",
    name: partial.name || "Example School",
    city: partial.city || "Exeter",
    state: partial.state || "NH",
    aliases: partial.aliases || [],
    genderPolicy: partial.genderPolicy === undefined ? "coed" : partial.genderPolicy,
    boardingGrades: partial.boardingGrades || ["9", "10", "11", "12", "PG"],
    boardingPattern: partial.boardingPattern || "7-day",
    residencyStates: partial.residencyStates || null,
    ageRules: partial.ageRules || null,
    testPolicy: partial.testPolicy || { 9: { mode: "required", anyOf: ["SSAT", "ISEE"] } },
    dates: partial.dates || dates(),
    types: partial.types || ["independent"],
  };
}

const today = "2026-12-01";

function student(partial = {}) {
  return {
    enteringGrade: "9",
    dateOfBirth: "2012-04-02",
    gender: "girl",
    state: "MA",
    tests: ["SSAT"],
    ...partial,
  };
}

describe("deadline status", () => {
  it("keeps the deadline day open and closes the next day", () => {
    const openSchool = school();
    assert.equal(deadlineStatus(openSchool, "2027-01-15"), "closing_soon");
    assert.equal(deadlineStatus(openSchool, "2027-01-16"), "closed");
  });

  it("marks a date inside two weeks as coming up", () => {
    assert.equal(deadlineStatus(school(), "2027-01-05"), "closing_soon");
    assert.equal(deadlineStatus(school(), today), "open");
  });

  it("does not treat an early-decision date as the last date", () => {
    const later = school({
      dates: dates({ earlyDecision: "2026-12-01", applicationDeadline: "2027-01-15" }),
    });
    assert.equal(deadlineStatus(later, today), "open");
  });
});

describe("eligibility", () => {
  it("matches a grade 9 student with an SSAT at an open coed school", () => {
    const verdict = evaluateSchool(student(), school(), today);
    assert.equal(verdict.status, "meets");
  });

  it("says a missing required test can still be finished while the window is open", () => {
    const verdict = evaluateSchool(student({ tests: [] }), school(), today);
    assert.equal(verdict.status, "can_finish");
    assert.match(verdict.reason, /SSAT or ISEE/);
    assert.match(verdict.reason, /January 15, 2027/);
  });

  it("rejects a grade the school does not board", () => {
    const verdict = evaluateSchool(student({ enteringGrade: "7" }), school(), today);
    assert.equal(verdict.status, "does_not_meet");
    assert.match(verdict.reason, /grade 7/);
  });

  it("rejects a student who does not match a single-sex school", () => {
    const verdict = evaluateSchool(student({ gender: "boy" }), school({ genderPolicy: "girls" }), today);
    assert.equal(verdict.status, "does_not_meet");
    assert.equal(verdict.reason, "This school boards girls.");
  });

  it("asks for a gender when a single-sex school is checked without one", () => {
    const verdict = evaluateSchool(student({ gender: "unlisted" }), school({ genderPolicy: "girls" }), today);
    assert.equal(verdict.status, "not_enough");
    assert.match(verdict.reason, /Choose girl or boy/);
  });

  it("lets an unlisted gender through a coed school", () => {
    const verdict = evaluateSchool(student({ gender: "unlisted" }), school(), today);
    assert.equal(verdict.status, "meets");
  });

  it("does not invent a deadline", () => {
    const verdict = evaluateSchool(
      student(),
      school({ dates: dates({ verified: false, applicationDeadline: null, financialAid: null, decision: null }) }),
      today,
    );
    assert.equal(verdict.status, "not_enough");
    assert.match(verdict.reason, /not verified yet/);
  });

  it("closes a school the day after the last date", () => {
    const verdict = evaluateSchool(student({ tests: [] }), school(), "2027-01-16");
    assert.equal(verdict.status, "does_not_meet");
    assert.match(verdict.reason, /closed on January 15, 2027/);
  });

  it("applies a published age cutoff", () => {
    const limited = school({
      ageRules: [{ grade: "9", min: 13, max: 15, asOf: "2027-09-01" }],
    });
    const verdict = evaluateSchool(student({ dateOfBirth: "2008-01-01" }), limited, today);
    assert.equal(verdict.status, "does_not_meet");
    assert.match(verdict.reason, /age range/);
  });

  it("applies a published residency rule", () => {
    const verdict = evaluateSchool(student(), school({ residencyStates: ["NC"] }), today);
    assert.equal(verdict.status, "does_not_meet");
    assert.match(verdict.reason, /residency/);
  });

  it("accepts an optional test when the student has not taken one", () => {
    const verdict = evaluateSchool(
      student({ tests: [] }),
      school({ testPolicy: { 9: { mode: "optional", anyOf: ["SSAT"] } } }),
      today,
    );
    assert.equal(verdict.status, "meets");
  });

  it("counts a passed early deadline as still open when the last date is ahead", () => {
    const verdict = evaluateSchool(
      student(),
      school({ dates: dates({ earlyDecision: "2026-11-01" }) }),
      today,
    );
    assert.equal(verdict.status, "meets");
  });
});

describe("filters", () => {
  const openMA = school({ id: "open-ma", state: "MA", boardingGrades: ["9"] });
  const closedMA = school({
    id: "closed-ma",
    state: "MA",
    boardingGrades: ["9"],
    dates: dates({ applicationDeadline: "2026-11-01" }),
  });
  const openNH = school({ id: "open-nh", state: "NH", boardingGrades: ["9"] });
  const unverified = school({
    id: "unknown",
    state: "MA",
    boardingGrades: ["9"],
    dates: dates({ verified: false, applicationDeadline: null, financialAid: null, decision: null }),
  });
  const older = school({ id: "grade-10", state: "MA", boardingGrades: ["10"] });
  const all = [openMA, closedMA, openNH, unverified, older];

  it("filters by state, grade, and a deadline that is still open", () => {
    const found = filterSchools(all, { state: "MA", grade: "9", deadline: "open" }, today);
    assert.deepEqual(found.map((item) => item.id), ["open-ma"]);
  });

  it("sorts schools with no verified date after schools that have one", () => {
    const sorted = sortSchools([unverified, closedMA, openMA], "deadline", today);
    assert.deepEqual(sorted.map((item) => item.id), ["open-ma", "closed-ma", "unknown"]);
  });

  it("summarizes the four results", () => {
    const counts = summarize([
      { status: "meets" },
      { status: "can_finish" },
      { status: "does_not_meet" },
      { status: "not_enough" },
      { status: "not_enough" },
    ]);
    assert.deepEqual(counts, { meets: 1, can_finish: 1, does_not_meet: 1, not_enough: 2 });
  });
});
