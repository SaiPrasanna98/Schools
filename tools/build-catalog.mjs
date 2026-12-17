import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { verified } from "../data/verified.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source =
  process.argv[2] ||
  "C:\\Users\\vinod\\.cursor\\projects\\c-Users-vinod-Downloads-Projects\\agent-tools\\e6b25505-0012-47e1-ab50-dac1d3c37fa4.txt";

const STATE_ABBR = {
  Alabama: "AL",
  Alaska: "AK",
  Arizona: "AZ",
  Arkansas: "AR",
  California: "CA",
  Colorado: "CO",
  Connecticut: "CT",
  Delaware: "DE",
  "District of Columbia": "DC",
  Florida: "FL",
  Georgia: "GA",
  Hawaii: "HI",
  Idaho: "ID",
  Illinois: "IL",
  Indiana: "IN",
  Iowa: "IA",
  Kansas: "KS",
  Kentucky: "KY",
  Louisiana: "LA",
  Maine: "ME",
  Maryland: "MD",
  Massachusetts: "MA",
  Michigan: "MI",
  Minnesota: "MN",
  Mississippi: "MS",
  Missouri: "MO",
  Montana: "MT",
  Nebraska: "NE",
  Nevada: "NV",
  "New Hampshire": "NH",
  "New Jersey": "NJ",
  "New Mexico": "NM",
  "New York": "NY",
  "North Carolina": "NC",
  "North Dakota": "ND",
  Ohio: "OH",
  Oklahoma: "OK",
  Oregon: "OR",
  Pennsylvania: "PA",
  "Puerto Rico": "PR",
  "Rhode Island": "RI",
  "South Carolina": "SC",
  "South Dakota": "SD",
  Tennessee: "TN",
  Texas: "TX",
  Utah: "UT",
  Vermont: "VT",
  Virginia: "VA",
  Washington: "WA",
  "West Virginia": "WV",
  Wisconsin: "WI",
  Wyoming: "WY",
};

const PUBLIC_RESIDENTIAL = new Set([
  "Alabama School of Math and Science",
  "Arkansas School for Mathematics, Sciences, and the Arts",
  "Carol Martin Gatton Academy of Mathematics and Science in Kentucky",
  "Craft Academy for Excellence in Science and Mathematics",
  "Galena Interior Learning Academy",
  "Illinois Mathematics and Science Academy",
  "Indiana Academy for Science, Mathematics, and Humanities",
  "Kansas Academy of Mathematics and Science",
  "Louisiana School for Math, Science, and the Arts",
  "Maine School of Science and Mathematics",
  "Mississippi School for Mathematics and Science",
  "Mississippi School of the Arts",
  "Mt. Edgecumbe High School",
  "New Mexico School for the Arts",
  "North Carolina School of Science and Mathematics",
  "North Carolina School of the Arts",
  "Oklahoma School of Science and Mathematics",
  "South Carolina Governor's School for Agriculture at John de la Howe",
  "South Carolina Governor's School for Science and Mathematics",
  "South Carolina Governor's School for the Arts and Humanities",
  "Texas Academy of Leadership in the Humanities",
  "Texas Academy of Mathematics and Science",
  "The SEED School",
]);

function norm(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function slug(name, state) {
  const base = norm(name).replace(/\s+/g, "-");
  return `${base}-${String(state || "us").toLowerCase()}`;
}

function inferTypes(name) {
  const types = [];
  if (/military/i.test(name)) types.push("military");
  if (/deaf|blind|visually impaired/i.test(name)) types.push("specialized");
  if (/indian school|tribal/i.test(name)) types.push("tribal");
  if (PUBLIC_RESIDENTIAL.has(name)) types.push("public-residential");
  return types;
}

function cleanName(name) {
  return name.replace(/\s*\(formerly[^)]*\)/gi, "").trim();
}

function parseLine(raw) {
  raw = raw.replace(/\[\d+\]/g, "").replace(/\s{2,}/g, " ").trim();
  const formerly = raw.match(/formerly\s+([^)]+)/i);
  const aliases = formerly ? [formerly[1].trim()] : [];
  const match = raw.match(/^(.*)\(([^()]*)\)\s*$/);
  let name = raw.trim();
  let inside = "";
  if (match) {
    name = match[1].trim();
    inside = match[2].trim();
  }
  name = cleanName(name);
  if (name.includes(" - ")) {
    const [left, right] = name.split(/\s+-\s+/, 2);
    if (/boarding|closed|campus|public|dormitory|grades/i.test(right || "")) name = left.trim();
  }
  let city = "";
  let note = "";
  if (/^(only|a public|see |formerly|in the )/i.test(inside)) {
    note = inside;
  } else if (/^as of \d{4},/i.test(inside)) {
    city = inside.replace(/^as of \d{4},\s*/i, "").trim();
  } else if (inside) {
    city = inside.split("/")[0].split(",")[0].trim();
  }
  return { name, city, aliases, note };
}

const blankDates = {
  entryYear: 2027,
  earlyDecision: null,
  applicationDeadline: null,
  priorityDate: null,
  rolling: false,
  financialAid: null,
  decision: null,
  reply: null,
  verified: false,
  sourceUrl: null,
  lastChecked: null,
  yearBasis: null,
};

const text = fs.readFileSync(source, "utf8");
let section = "active";
let stateName = "";
let state = "";
const schools = [];
const exclusions = [];
const usedSlugs = new Set();

for (const line of text.split(/\r?\n/)) {
  if (line.startsWith("## Former boarding schools")) {
    section = "former";
    stateName = "";
    state = "";
    continue;
  }
  if (line.startsWith("Still open, dormitories closed")) {
    section = "boarding_ended";
    continue;
  }
  if (line.startsWith("Still boarding children")) {
    section = "not_a_school";
    continue;
  }
  if (line.startsWith("## References")) break;
  if (line.startsWith("### ")) {
    stateName = line.replace(/^###\s+/, "").trim();
    state = STATE_ABBR[stateName] || "";
    continue;
  }
  if (!line.startsWith("- ")) continue;
  const parsed = parseLine(line.slice(2).trim());
  if (!parsed.name) continue;

  if (section !== "active") {
    let exclusionState = state;
    let city = parsed.city;
    const place = line.match(/\(([^()]*)\)/);
    if (place && place[1].includes(",")) {
      const parts = place[1].split(",").map((part) => part.trim());
      city = parts[0];
      exclusionState = STATE_ABBR[parts[1]] || exclusionState;
    }
    exclusions.push({
      name: parsed.name,
      city,
      state: exclusionState,
      reason: section === "former" ? "closed" : section,
      note: line.replace(/^- /, "").trim(),
    });
    continue;
  }

  let id = slug(parsed.name, state);
  if (usedSlugs.has(id)) id = `${id}-2`;
  usedSlugs.add(id);
  schools.push({
    id,
    name: parsed.name,
    city: parsed.city,
    state,
    stateName,
    aliases: parsed.aliases,
    admissionsUrl: null,
    applicationUrl: null,
    portal: null,
    types: inferTypes(parsed.name),
    genderPolicy: null,
    boardingGrades: null,
    boardingPattern: null,
    residencyStates: null,
    ageRules: null,
    testPolicy: null,
    dates: { ...blankDates },
    profileNote: parsed.note || null,
    listSource: "Wikipedia notable list of open boarding schools in the United States",
  });
}

const matched = new Set();
for (const school of schools) {
  const overlay = verified.find((item) => norm(item.match) === norm(school.name) && item.state === school.state);
  if (!overlay) continue;
  matched.add(overlay);
  school.aliases = [...new Set([...(school.aliases || []), ...(overlay.aliases || [])])];
  school.admissionsUrl = overlay.admissionsUrl;
  school.applicationUrl = overlay.applicationUrl;
  school.portal = overlay.portal;
  school.types = overlay.types;
  school.genderPolicy = overlay.genderPolicy;
  school.boardingGrades = overlay.boardingGrades;
  school.boardingPattern = overlay.boardingPattern || null;
  school.residencyStates = overlay.residencyStates || null;
  school.ageRules = overlay.ageRules || null;
  school.testPolicy = overlay.testPolicy;
  school.dates = overlay.dates;
  school.profileNote = overlay.profileNote;
}

const unmatched = verified.filter((item) => !matched.has(item));
if (unmatched.length) {
  console.error("Unmatched verified schools:");
  for (const item of unmatched) console.error(`- ${item.match} (${item.state})`);
  process.exit(1);
}

schools.sort((a, b) => a.name.localeCompare(b.name));

const output = `// Generated by tools/build-catalog.mjs. Edit data/verified.js, then run npm run build:catalog.
export const catalogMeta = ${JSON.stringify(
  {
    entryYear: 2027,
    seed: "Open schools on the Wikipedia notable list of boarding schools in the United States",
    checkedOn: "2026-12-01",
  },
  null,
  2,
)};

export const schools = ${JSON.stringify(schools, null, 2)};

export const exclusions = ${JSON.stringify(exclusions, null, 2)};
`;

fs.mkdirSync(path.join(root, "js"), { recursive: true });
fs.writeFileSync(path.join(root, "js", "schools.js"), output);
console.log(`Wrote ${schools.length} schools and ${exclusions.length} exclusions.`);
