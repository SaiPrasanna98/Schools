const checked = "2026-12-01";

function dates(partial) {
  return {
    entryYear: 2027,
    earlyDecision: null,
    applicationDeadline: null,
    priorityDate: null,
    rolling: false,
    financialAid: null,
    decision: null,
    reply: null,
    verified: true,
    lastChecked: checked,
    yearBasis: null,
    sourceUrl: partial.sourceUrl,
    ...partial,
  };
}

const exeterTests = {
  9: { mode: "required", anyOf: ["SSAT", "ISEE"] },
  10: { mode: "required", anyOf: ["SSAT", "ISEE", "PSAT", "SAT", "PreACT", "ACT"] },
  11: { mode: "required", anyOf: ["SSAT", "ISEE", "PSAT", "SAT", "PreACT", "ACT"] },
  12: { mode: "required", anyOf: ["PSAT", "SAT", "PreACT", "ACT"] },
  PG: { mode: "required", anyOf: ["PSAT", "SAT", "PreACT", "ACT"] },
};

const andoverTest = { mode: "required", anyOf: ["SSAT", "ISEE", "PSAT", "SAT", "ACT"] };
const andoverTests = { 9: andoverTest, 10: andoverTest, 11: andoverTest, 12: andoverTest, PG: andoverTest };

const hotchkissTests = {
  9: { mode: "required", anyOf: ["SSAT", "ISEE"] },
  10: { mode: "required", anyOf: ["SSAT", "ISEE"] },
  11: { mode: "required", anyOf: ["SSAT", "ISEE", "PSAT", "SAT"] },
  12: { mode: "required", anyOf: ["PSAT", "SAT", "ACT"] },
  PG: { mode: "required", anyOf: ["PSAT", "SAT", "ACT"] },
};

const grotonUpper = { mode: "required", anyOf: ["SSAT", "ISEE", "PSAT", "SAT", "ACT"] };
const grotonTests = {
  8: { mode: "required", anyOf: ["SSAT", "ISEE"] },
  9: { mode: "required", anyOf: ["SSAT", "ISEE"] },
  10: grotonUpper,
  11: grotonUpper,
};

const miltonTest = { mode: "optional", anyOf: [] };
const miltonTests = { 9: miltonTest, 10: miltonTest, 11: miltonTest };

export const verified = [
  {
    match: "Phillips Exeter Academy",
    state: "NH",
    aliases: ["Exeter"],
    genderPolicy: "coed",
    boardingGrades: ["9", "10", "11", "12", "PG"],
    types: ["independent"],
    portal: "Gateway to Prep Schools",
    admissionsUrl: "https://exeter.edu/admissions/apply/",
    applicationUrl: "https://exeter.edu/admissions/apply/",
    testPolicy: exeterTests,
    profileNote: "Exeter’s page for the 2027-28 cycle gives January 15 as the deadline and March 10 as decision day. Grade 9 requires the SSAT or ISEE. Grades 10 and 11 require one of SSAT, ISEE, PSAT, SAT, PreACT, or ACT. Grade 12 and PG require one of PSAT, SAT, PreACT, or ACT.",
    dates: dates({
      sourceUrl: "https://exeter.edu/admissions/apply/",
      applicationDeadline: "2027-01-15",
      financialAid: "2027-01-15",
      decision: "2027-03-10",
      yearBasis: "The school says the 2027-28 cycle is underway, the deadline is January 15, decisions are released March 10, and financial aid is due January 15.",
    }),
  },
  {
    match: "Phillips Academy",
    state: "MA",
    aliases: ["Andover", "Phillips Academy Andover"],
    genderPolicy: "coed",
    boardingGrades: ["9", "10", "11", "12", "PG"],
    types: ["independent"],
    portal: "Gateway to Prep Schools",
    admissionsUrl: "https://www.andover.edu/admission/apply",
    applicationUrl: "https://www.andover.edu/admission/apply",
    testPolicy: andoverTests,
    profileNote: "Andover’s Fall 2027 page requires one of SSAT, ISEE, PSAT, SAT, or ACT. Families choose day or boarding when they apply.",
    dates: dates({
      sourceUrl: "https://www.andover.edu/admission/apply",
      applicationDeadline: "2027-02-01",
      financialAid: "2027-02-01",
    }),
  },
  {
    match: "Hotchkiss School",
    state: "CT",
    aliases: ["Hotchkiss"],
    genderPolicy: "coed",
    boardingGrades: ["9", "10", "11", "12", "PG"],
    types: ["independent"],
    portal: "Gateway to Prep Schools",
    admissionsUrl: "https://www.hotchkiss.org/admission/how-to-apply",
    applicationUrl: "https://www.hotchkiss.org/admission/how-to-apply",
    testPolicy: hotchkissTests,
    profileNote: "Grades 9 and 10 require the SSAT or ISEE. Grade 11 requires one of SSAT, ISEE, PSAT, or SAT. Grade 12 and PG require one of PSAT, SAT, or ACT.",
    dates: dates({
      sourceUrl: "https://www.hotchkiss.org/admission/how-to-apply",
      applicationDeadline: "2027-01-15",
      financialAid: "2027-01-15",
      decision: "2027-03-10",
      reply: "2027-04-10",
    }),
  },
  {
    match: "Groton School",
    state: "MA",
    aliases: ["Groton"],
    genderPolicy: "coed",
    boardingGrades: ["8", "9", "10", "11"],
    types: ["independent"],
    portal: "Gateway to Prep Schools",
    admissionsUrl: "https://www.groton.org/admission/how-to-visit-interview-and-apply",
    applicationUrl: "https://www.groton.org/admission/how-to-visit-interview-and-apply",
    testPolicy: grotonTests,
    profileNote: "Groton’s page describes applicants for Second Form (grade 8) through Fifth Form (grade 11). Grades 8 and 9 require the SSAT or ISEE. Grades 10 and 11 require one of SSAT, ISEE, PSAT, SAT, or ACT.",
    dates: dates({
      sourceUrl: "https://www.groton.org/admission/how-to-visit-interview-and-apply",
      applicationDeadline: "2027-01-15",
      financialAid: "2027-01-15",
    }),
  },
  {
    match: "Milton Academy",
    state: "MA",
    aliases: ["Milton"],
    genderPolicy: "coed",
    boardingGrades: ["9", "10", "11"],
    types: ["independent"],
    portal: "Gateway to Prep Schools or the Standard Application Online",
    admissionsUrl: "https://www.milton.edu/admission/how-to-apply",
    applicationUrl: "https://www.milton.edu/admission/how-to-apply",
    testPolicy: miltonTests,
    profileNote: "Milton welcomes new boarding students in grades 9, 10, and 11. A standardized test is not required.",
    dates: dates({
      sourceUrl: "https://www.milton.edu/admission/how-to-apply",
      applicationDeadline: "2027-01-15",
      financialAid: "2027-01-31",
      decision: "2027-03-10",
      reply: "2027-04-10",
    }),
  },
  {
    match: "St. Paul's School",
    state: "NH",
    aliases: ["SPS", "St Pauls", "Saint Paul's School"],
    genderPolicy: "coed",
    boardingGrades: ["9", "10", "11", "12"],
    boardingPattern: "7-day",
    types: ["independent"],
    portal: "Gateway to Prep Schools",
    admissionsUrl: "https://www.sps.edu/admission",
    applicationUrl: "https://www.sps.edu/admission",
    testPolicy: null,
    profileNote: "St. Paul’s describes itself as fully residential. The page checked for the 2027-28 cycle does not list which tests are required, so the checker will not call this a match until that rule is verified.",
    dates: dates({
      sourceUrl: "https://www.sps.edu/admission",
      applicationDeadline: "2027-01-15",
      financialAid: "2027-01-15",
      decision: "2027-03-10",
      yearBasis: "The school lists July 1 as the opening of the 2027-28 application, January 15 for the completed application and financial aid documents, and March 10 for decisions.",
    }),
  },
];
