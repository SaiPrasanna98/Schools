import { formatDate, formatGrade, joinOr } from "./format.js";

export function daysUntil(today, deadline) {
  const toUtc = (iso) => {
    const [year, month, day] = iso.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtc(deadline) - toUtc(today)) / 86400000);
}

export function ageOn(dob, asOf) {
  const [birthYear, birthMonth, birthDay] = dob.split("-").map(Number);
  const [asOfYear, asOfMonth, asOfDay] = asOf.split("-").map(Number);
  let age = asOfYear - birthYear;
  if (asOfMonth < birthMonth || (asOfMonth === birthMonth && asOfDay < birthDay)) age -= 1;
  return age;
}

export function deadlineStatus(school, today) {
  const dates = school.dates;
  if (!dates?.verified) return "not_verified";
  if (dates.rolling && !dates.applicationDeadline) return "rolling";
  if (!dates.applicationDeadline) return "not_verified";
  if (today > dates.applicationDeadline) return "closed";
  if (daysUntil(today, dates.applicationDeadline) <= 14) return "closing_soon";
  return "open";
}

function result(status, reason, school, today) {
  return {
    status,
    reason,
    deadlineStatus: deadlineStatus(school, today),
    schoolId: school.id,
  };
}

function ageRuleFor(school, grade) {
  return (school.ageRules || []).find((rule) => rule.grade === grade) || null;
}

function testRuleFor(school, grade) {
  return school.testPolicy?.[grade] || null;
}

export function evaluateSchool(student, school, today) {
  const grade = student.enteringGrade;
  const grades = school.boardingGrades;

  if (Array.isArray(grades) && grades.length > 0 && !grades.includes(grade)) {
    return result(
      "does_not_meet",
      `Boarding is not offered for ${formatGrade(grade)}.`,
      school,
      today,
    );
  }

  if (school.genderPolicy === "girls" || school.genderPolicy === "boys") {
    const expected = school.genderPolicy === "girls" ? "girl" : "boy";
    const who = school.genderPolicy === "girls" ? "girls" : "boys";
    if (student.gender === "girl" || student.gender === "boy") {
      if (student.gender !== expected) {
        return result("does_not_meet", `This school boards ${who}.`, school, today);
      }
    }
  }

  const ageRule = ageRuleFor(school, grade);
  if (ageRule && student.dateOfBirth) {
    const age = ageOn(student.dateOfBirth, ageRule.asOf);
    if (age < ageRule.min || age > ageRule.max) {
      return result(
        "does_not_meet",
        `The published age range for ${formatGrade(grade)} is ${ageRule.min} to ${ageRule.max} on ${formatDate(ageRule.asOf)}.`,
        school,
        today,
      );
    }
  }

  if (school.residencyStates?.length && !school.residencyStates.includes(student.state)) {
    return result(
      "does_not_meet",
      "This school publishes a residency rule that does not include the student’s state.",
      school,
      today,
    );
  }

  const status = deadlineStatus(school, today);
  if (status === "closed") {
    return result(
      "does_not_meet",
      `Applications for Fall ${school.dates.entryYear} closed on ${formatDate(school.dates.applicationDeadline)}.`,
      school,
      today,
    );
  }

  if ((school.genderPolicy === "girls" || school.genderPolicy === "boys") && student.gender === "unlisted") {
    const who = school.genderPolicy === "girls" ? "girls" : "boys";
    return result(
      "not_enough",
      `This school boards ${who}. Choose girl or boy to check this rule.`,
      school,
      today,
    );
  }

  if (!Array.isArray(grades) || grades.length === 0) {
    return result("not_enough", "The grades that can board are not verified yet.", school, today);
  }

  if (status === "not_verified") {
    return result("not_enough", `The Fall ${school.dates?.entryYear || 2027} application date is not verified yet.`, school, today);
  }

  const testRule = testRuleFor(school, grade);
  if (!testRule) {
    return result("not_enough", `The test rule for ${formatGrade(grade)} is not verified yet.`, school, today);
  }

  if (ageRule && !student.dateOfBirth) {
    return result("not_enough", "A date of birth is needed to check the published age rule.", school, today);
  }

  if (testRule.mode === "required") {
    const taken = student.tests || [];
    const hasTest = testRule.anyOf.some((test) => taken.includes(test));
    if (!hasTest) {
      const when =
        school.dates.applicationDeadline && !school.dates.rolling
          ? ` Take or schedule one before ${formatDate(school.dates.applicationDeadline)}.`
          : " The application window is still open.";
      return result(
        "can_finish",
        `${joinOr(testRule.anyOf)} is required for ${formatGrade(grade)}.${when}`,
        school,
        today,
      );
    }
  }

  return result("meets", "The published rules on file match this student, and the application window is still open.", school, today);
}

export function evaluateCatalog(student, schools, today) {
  return schools.map((school) => ({
    ...evaluateSchool(student, school, today),
    school,
  }));
}

export function summarize(results) {
  return {
    meets: results.filter((item) => item.status === "meets").length,
    can_finish: results.filter((item) => item.status === "can_finish").length,
    does_not_meet: results.filter((item) => item.status === "does_not_meet").length,
    not_enough: results.filter((item) => item.status === "not_enough").length,
  };
}

export function filterSchools(schools, filters, today) {
  const query = (filters.query || "").trim().toLowerCase();
  return schools.filter((school) => {
    if (query) {
      const haystack = [school.name, school.city, ...(school.aliases || [])].join(" ").toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (filters.state && school.state !== filters.state) return false;
    if (filters.grade) {
      if (!school.boardingGrades?.includes(filters.grade)) return false;
    }
    if (filters.genderPolicy && school.genderPolicy !== filters.genderPolicy) return false;
    if (filters.boardingPattern && school.boardingPattern !== filters.boardingPattern) return false;
    if (filters.type && !(school.types || []).includes(filters.type)) return false;
    if (filters.testMode) {
      const rules = filters.grade
        ? [school.testPolicy?.[filters.grade]].filter(Boolean)
        : Object.values(school.testPolicy || {});
      const modes = rules.map((rule) => rule.mode);
      if (filters.testMode === "unverified") {
        if (modes.length > 0) return false;
      } else if (!modes.includes(filters.testMode)) {
        return false;
      }
    }
    if (filters.deadline) {
      const status = deadlineStatus(school, today);
      if (filters.deadline === "open") {
        if (status !== "open" && status !== "closing_soon" && status !== "rolling") return false;
      } else if (status !== filters.deadline) {
        return false;
      }
    }
    return true;
  });
}

export function sortSchools(schools, sort, today) {
  const copy = [...schools];
  if (sort === "state") {
    copy.sort((a, b) => a.state.localeCompare(b.state) || a.name.localeCompare(b.name));
    return copy;
  }
  if (sort === "name") {
    copy.sort((a, b) => a.name.localeCompare(b.name));
    return copy;
  }
  const rank = (school) => {
    const status = deadlineStatus(school, today);
    const deadline = school.dates?.applicationDeadline || "9999-99-99";
    if (status === "open" || status === "closing_soon") return [0, deadline];
    if (status === "rolling") return [1, "9999-99-99"];
    if (status === "closed") return [2, deadline];
    return [3, "9999-99-99"];
  };
  copy.sort((a, b) => {
    const [rankA, dateA] = rank(a);
    const [rankB, dateB] = rank(b);
    if (rankA !== rankB) return rankA - rankB;
    if (dateA !== dateB) return rankA === 2 ? dateB.localeCompare(dateA) : dateA.localeCompare(dateB);
    return a.name.localeCompare(b.name);
  });
  return copy;
}
