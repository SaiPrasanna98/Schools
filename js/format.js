export const US_ONLY_MESSAGE =
  "This version checks students who already live in the United States. You can still browse schools and read each deadline.";

export const DISCLAIMER =
  "BoardCheck compares your answers with rules the school has published. It does not decide admission. Schools also read grades, recommendations, and interviews, and they can change a date. Confirm on the school’s site before you apply.";

export const ENTRY_YEAR = 2027;

export const GRADES = ["6", "7", "8", "9", "10", "11", "12", "PG"];

export const TESTS = ["SSAT", "ISEE", "PSAT", "PreACT", "SAT", "ACT"];

export const STATES = [
  ["AL", "Alabama"],
  ["AK", "Alaska"],
  ["AZ", "Arizona"],
  ["AR", "Arkansas"],
  ["CA", "California"],
  ["CO", "Colorado"],
  ["CT", "Connecticut"],
  ["DE", "Delaware"],
  ["DC", "District of Columbia"],
  ["FL", "Florida"],
  ["GA", "Georgia"],
  ["HI", "Hawaii"],
  ["ID", "Idaho"],
  ["IL", "Illinois"],
  ["IN", "Indiana"],
  ["IA", "Iowa"],
  ["KS", "Kansas"],
  ["KY", "Kentucky"],
  ["LA", "Louisiana"],
  ["ME", "Maine"],
  ["MD", "Maryland"],
  ["MA", "Massachusetts"],
  ["MI", "Michigan"],
  ["MN", "Minnesota"],
  ["MS", "Mississippi"],
  ["MO", "Missouri"],
  ["MT", "Montana"],
  ["NE", "Nebraska"],
  ["NV", "Nevada"],
  ["NH", "New Hampshire"],
  ["NJ", "New Jersey"],
  ["NM", "New Mexico"],
  ["NY", "New York"],
  ["NC", "North Carolina"],
  ["ND", "North Dakota"],
  ["OH", "Ohio"],
  ["OK", "Oklahoma"],
  ["OR", "Oregon"],
  ["PA", "Pennsylvania"],
  ["PR", "Puerto Rico"],
  ["RI", "Rhode Island"],
  ["SC", "South Carolina"],
  ["SD", "South Dakota"],
  ["TN", "Tennessee"],
  ["TX", "Texas"],
  ["UT", "Utah"],
  ["VT", "Vermont"],
  ["VA", "Virginia"],
  ["WA", "Washington"],
  ["WV", "West Virginia"],
  ["WI", "Wisconsin"],
  ["WY", "Wyoming"],
];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatDate(iso) {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

export function formatGrade(grade) {
  if (grade === "PG") return "the postgraduate year";
  return `grade ${grade}`;
}

export function formatGradeList(grades) {
  if (!grades || grades.length === 0) return "";
  const labels = grades.map((grade) => (grade === "PG" ? "PG" : grade));
  if (labels.length === 1) return labels[0] === "PG" ? "the postgraduate year" : `grade ${labels[0]}`;
  const last = labels[labels.length - 1];
  const lastLabel = last === "PG" ? "the postgraduate year" : last;
  return `${labels.slice(0, -1).join(", ")}, and ${lastLabel}`;
}

export function joinOr(items) {
  if (!items || items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} or ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, or ${items[items.length - 1]}`;
}

export function formatTestRule(rule) {
  if (!rule) return "Not verified yet.";
  if (rule.mode === "not_required") {
    return "This school does not require a standardized test for this grade.";
  }
  if (rule.mode === "optional") {
    const accepted = rule.anyOf?.length ? ` It accepts ${joinOr(rule.anyOf)}.` : "";
    return `A standardized test is optional.${accepted}`;
  }
  return `Required: ${joinOr(rule.anyOf)}.`;
}

export function deadlineLabel(status) {
  switch (status) {
    case "open":
      return "Open";
    case "closing_soon":
      return "Coming up";
    case "closed":
      return "Closed";
    case "rolling":
      return "Rolling";
    default:
      return "Not verified yet";
  }
}

export function resultLabel(status) {
  switch (status) {
    case "meets":
      return "Meets published rules";
    case "can_finish":
      return "You can still finish this";
    case "does_not_meet":
      return "Does not meet a published rule";
    default:
      return "Not enough information";
  }
}

export function genderLabel(policy) {
  switch (policy) {
    case "girls":
      return "Girls";
    case "boys":
      return "Boys";
    case "coed":
      return "Coed";
    default:
      return "Not verified yet";
  }
}

export function patternLabel(pattern) {
  switch (pattern) {
    case "5-day":
      return "Five-day boarding";
    case "7-day":
      return "Seven-day boarding";
    case "both":
      return "Five-day and seven-day boarding";
    default:
      return "Boarding schedule not verified yet";
  }
}

export function todayISO(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
