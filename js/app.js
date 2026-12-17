import { exclusions, schools } from "./schools.js";
import {
  deadlineStatus,
  evaluateCatalog,
  evaluateSchool,
  filterSchools,
  sortSchools,
  summarize,
} from "./eligibility.js";
import {
  DISCLAIMER,
  GRADES,
  STATES,
  TESTS,
  US_ONLY_MESSAGE,
  deadlineLabel,
  escapeHtml,
  formatDate,
  formatGradeList,
  formatTestRule,
  genderLabel,
  patternLabel,
  resultLabel,
  todayISO,
} from "./format.js";

const STUDENT_KEY = "boardcheck-student";
const main = document.querySelector("#main");
const TYPE_LABELS = {
  independent: "Independent",
  military: "Military",
  specialized: "Specialized",
  tribal: "Tribal residential",
  "public-residential": "Public residential",
};

function loadStudent() {
  try {
    const raw = sessionStorage.getItem(STUDENT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveStudent(student) {
  sessionStorage.setItem(STUDENT_KEY, JSON.stringify(student));
}

function parseHash() {
  const raw = (location.hash || "#/").replace(/^#/, "");
  const [path, query] = raw.split("?");
  const parts = path.split("/").filter(Boolean);
  return { parts, params: new URLSearchParams(query || "") };
}

function filtersFromParams(params) {
  return {
    query: params.get("q") || "",
    state: params.get("state") || "",
    grade: params.get("grade") || "",
    genderPolicy: params.get("gender") || "",
    deadline: params.get("deadline") || "",
    testMode: params.get("test") || "",
    boardingPattern: params.get("boarding") || "",
    type: params.get("type") || "",
    sort: params.get("sort") || "deadline",
  };
}

function stateName(code) {
  return STATES.find(([value]) => value === code)?.[1] || code || "";
}

function typeLabel(type) {
  return TYPE_LABELS[type] || type;
}

function safeUrl(url) {
  return /^https:\/\//i.test(url || "") ? url : "";
}

function options(items, selected) {
  return items
    .map(([value, label]) => {
      const on = value === selected ? " selected" : "";
      return `<option value="${escapeHtml(value)}"${on}>${escapeHtml(label)}</option>`;
    })
    .join("");
}

function pill(status) {
  return `<span class="pill" data-status="${escapeHtml(status)}">${escapeHtml(deadlineLabel(status))}</span>`;
}

function headline(school, today) {
  const status = deadlineStatus(school, today);
  if (status === "not_verified") return { status, text: "Not verified yet" };
  if (status === "rolling") return { status, text: "Rolling" };
  return { status, text: formatDate(school.dates.applicationDeadline) };
}

function knownFacts(school) {
  const bits = [];
  if (school.genderPolicy) bits.push(genderLabel(school.genderPolicy));
  if (school.boardingGrades?.length) bits.push(`Boards ${formatGradeList(school.boardingGrades)}`);
  if (school.boardingPattern) bits.push(patternLabel(school.boardingPattern));
  if (school.types?.length) bits.push(school.types.map(typeLabel).join(", "));
  return bits.length ? bits.join(" · ") : "Eligibility rules not verified yet";
}

function tags(school) {
  if (!school.types?.length) return "";
  return `<div class="tags">${school.types.map((type) => `<span class="tag">${escapeHtml(typeLabel(type))}</span>`).join("")}</div>`;
}

function verifiedCount() {
  return schools.filter((school) => school.dates.verified).length;
}

function homePage() {
  const today = todayISO();
  return `
    <p class="kicker">Fall 2027 · United States</p>
    <h1>The last date, and the rules.</h1>
    <p class="lede">BoardCheck lists US boarding schools, shows who can apply, and gives the application last date when the school has published one.</p>
    <div class="actions">
      <a class="button" href="#/schools">Browse schools</a>
      <a class="button secondary" href="#/check">Check eligibility</a>
    </div>
    <form id="home-search" class="search" role="search">
      <label class="sr" for="home-q">Search schools</label>
      <input id="home-q" name="q" type="search" placeholder="Search by school or city" />
      <button type="submit">Search</button>
    </form>
    <div class="stats">
      <div class="stat"><b>${schools.length}</b><span>Schools on the list</span></div>
      <div class="stat"><b>${verifiedCount()}</b><span>Dates checked on the school site</span></div>
      <div class="stat"><b>${formatDate(today)}</b><span>Today, used for open or closed</span></div>
    </div>
  `;
}

function listPage(params) {
  const today = todayISO();
  const filters = filtersFromParams(params);
  const filtered = sortSchools(filterSchools(schools, filters, today), filters.sort, today);
  const typeChoices = [...new Set(schools.flatMap((school) => school.types || []))].sort();
  const cards = filtered
    .map((school) => {
      const date = headline(school, today);
      return `<a class="card" href="#/schools/${escapeHtml(school.id)}">
        <p class="place">${escapeHtml(school.city ? `${school.city}, ` : "")}${escapeHtml(stateName(school.state))}</p>
        <h2>${escapeHtml(school.name)}</h2>
        <p class="meta">${escapeHtml(knownFacts(school))}</p>
        <p class="date-label">Application last date · Fall 2027</p>
        <p class="date-value">${escapeHtml(date.text)}</p>
        ${pill(date.status)}
      </a>`;
    })
    .join("");
  return `
    <div class="list-head">
      <div>
        <p class="kicker">Catalog</p>
        <h1>Schools</h1>
      </div>
      <p class="muted">${filtered.length} of ${schools.length}</p>
    </div>
    <div class="layout">
      <form id="filters" class="filters">
        <label><span>Search</span><input id="q" name="q" type="search" value="${escapeHtml(filters.query)}" /></label>
        <label><span>State</span><select name="state"><option value="">All states</option>${options(STATES, filters.state)}</select></label>
        <label><span>Entering grade</span><select name="grade"><option value="">Any grade</option>${options(GRADES.map((grade) => [grade, grade === "PG" ? "Postgraduate" : `Grade ${grade}`]), filters.grade)}</select></label>
        <label><span>Who boards</span><select name="gender"><option value="">Any</option>${options([["coed", "Coed"], ["girls", "Girls"], ["boys", "Boys"]], filters.genderPolicy)}</select></label>
        <label><span>Deadline</span><select name="deadline"><option value="">Any</option>${options([["open", "Still open"], ["closing_soon", "Coming up"], ["closed", "Closed"], ["rolling", "Rolling"], ["not_verified", "Not verified yet"]], filters.deadline)}</select></label>
        <label><span>Test rule</span><select name="test"><option value="">Any</option>${options([["required", "Test required"], ["optional", "Test optional"], ["not_required", "Test not required"], ["unverified", "Test rule not verified"]], filters.testMode)}</select></label>
        <label><span>Boarding schedule</span><select name="boarding"><option value="">Any</option>${options([["7-day", "Seven-day"], ["5-day", "Five-day"], ["both", "Five-day and seven-day"]], filters.boardingPattern)}</select></label>
        <label><span>Type</span><select name="type"><option value="">Any</option>${options(typeChoices.map((type) => [type, typeLabel(type)]), filters.type)}</select></label>
        <label><span>Sort</span><select name="sort">${options([["deadline", "Soonest last date"], ["name", "Name"], ["state", "State"]], filters.sort)}</select></label>
        <a href="#/schools">Clear filters</a>
      </form>
      <div class="cards">
        ${cards || `<div class="panel empty"><p>No school matched. Clear the filters to see the full list.</p></div>`}
      </div>
    </div>
  `;
}

function dateRows(school) {
  const rows = [
    ["Early decision", school.dates.earlyDecision],
    ["Priority date", school.dates.priorityDate],
    ["Financial aid deadline", school.dates.financialAid],
    ["Decision date", school.dates.decision],
    ["Reply date", school.dates.reply],
  ];
  return rows
    .filter(([, value]) => value)
    .map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(formatDate(value))}</dd></div>`)
    .join("");
}

function testList(school) {
  if (!school.testPolicy) return "<p>Test rule: not verified yet.</p>";
  const items = GRADES.filter((grade) => school.testPolicy[grade])
    .map((grade) => {
      const label = grade === "PG" ? "PG" : `Grade ${grade}`;
      return `<li><strong>${label}.</strong> ${escapeHtml(formatTestRule(school.testPolicy[grade]))}</li>`;
    })
    .join("");
  return `<ul class="clean">${items}</ul>`;
}

function verdictBanner(school) {
  const student = loadStudent();
  if (!student?.livesInUS) return "";
  const verdict = evaluateSchool(student, school, todayISO());
  return `<div class="banner" data-status="${escapeHtml(verdict.status)}">
    <strong>${escapeHtml(resultLabel(verdict.status))}</strong>
    <p>${escapeHtml(verdict.reason)}</p>
    <p><a href="#/results">Back to all results</a></p>
  </div>`;
}

function schoolPage(id) {
  const school = schools.find((item) => item.id === id);
  if (!school) {
    return `<h1>School not found</h1><p><a href="#/schools">Back to the list</a></p>`;
  }
  const today = todayISO();
  const date = headline(school, today);
  const link = safeUrl(school.admissionsUrl);
  const closedNote = date.status === "closed" ? `<p>Applications for Fall 2027 are closed.</p>` : "";
  const soonNote = date.status === "closing_soon" ? `<p>The deadline is coming up.</p>` : "";
  const extra = dateRows(school);
  return `
    <p class="kicker">${escapeHtml(school.city ? `${school.city}, ` : "")}${escapeHtml(stateName(school.state))}</p>
    <h1>${escapeHtml(school.name)}</h1>
    ${tags(school)}
    ${verdictBanner(school)}
    <section class="school-hero panel">
      <p class="date-label">Application last date · Fall 2027</p>
      <p class="date-value">${escapeHtml(date.text)}</p>
      ${pill(date.status)}
      ${closedNote}
      ${soonNote}
    </section>
    <div class="split">
      <section class="panel school-copy">
        <h2>Who can apply</h2>
        <dl>
          <div><dt>Who boards</dt><dd>${escapeHtml(genderLabel(school.genderPolicy))}</dd></div>
          <div><dt>Boarding grades</dt><dd>${school.boardingGrades?.length ? escapeHtml(formatGradeList(school.boardingGrades)) : "Not verified yet"}</dd></div>
          <div><dt>Schedule</dt><dd>${escapeHtml(patternLabel(school.boardingPattern))}</dd></div>
          <div><dt>Type</dt><dd>${school.types?.length ? escapeHtml(school.types.map(typeLabel).join(", ")) : "Not verified yet"}</dd></div>
          <div><dt>Residency</dt><dd>${school.residencyStates?.length ? escapeHtml(school.residencyStates.join(", ")) : "No published residency rule on file"}</dd></div>
        </dl>
        <h2>Tests</h2>
        ${testList(school)}
        ${school.profileNote ? `<p class="note">${escapeHtml(school.profileNote)}</p>` : ""}
      </section>
      <section class="panel">
        <h2>Dates</h2>
        <dl>
          <div><dt>Application last date</dt><dd>${escapeHtml(date.text)}</dd></div>
          ${extra || `<div><dt>Other dates</dt><dd>None verified yet.</dd></div>`}
        </dl>
        ${school.dates.yearBasis ? `<p class="note">${escapeHtml(school.dates.yearBasis)}</p>` : ""}
        <p>${school.portal ? `Apply through ${escapeHtml(school.portal)}.` : "Application portal not on file yet."}</p>
        <p>${link ? `<a href="${escapeHtml(link)}" target="_blank" rel="noreferrer">Official admissions page</a>` : "Official admissions page not on file yet."}</p>
        <p class="muted">${school.dates.lastChecked ? `Checked ${escapeHtml(formatDate(school.dates.lastChecked))}.` : "This date has not been checked on the school site yet."}</p>
      </section>
    </div>
    <p class="disclaimer">${escapeHtml(DISCLAIMER)}</p>
  `;
}

function checkPage() {
  const student = loadStudent();
  const yes = Boolean(student?.livesInUS);
  const tests = new Set(student?.tests || []);
  const testBoxes = TESTS.map((test) => {
    const checked = tests.has(test) ? " checked" : "";
    return `<label><input type="checkbox" name="tests" value="${test}"${checked} /> ${test}</label>`;
  }).join("");
  const noneChecked = student && tests.size === 0 ? " checked" : "";
  return `
    <p class="kicker">Eligibility check</p>
    <h1>Check a student</h1>
    <p class="lede">Answers stay in this browser tab. BoardCheck does not save an account.</p>
    <form id="check-form" class="form-grid">
      <fieldset>
        <legend>Does this student live in the United States?</legend>
        <div class="choices">
          <label><input type="radio" name="livesInUS" value="yes" ${yes ? "checked" : ""} required /> Yes</label>
          <label><input type="radio" name="livesInUS" value="no" /> No</label>
        </div>
      </fieldset>
      <div id="us-stop" class="note" hidden>
        <p>${escapeHtml(US_ONLY_MESSAGE)}</p>
        <p><a href="#/schools">Browse schools</a></p>
      </div>
      <div id="check-fields" ${yes ? "" : "hidden"}>
        <div class="field"><span>Entering grade for Fall 2027</span>
          <select name="grade" data-required ${yes ? "required" : ""}>
            <option value="">Choose a grade</option>
            ${options(GRADES.map((grade) => [grade, grade === "PG" ? "Postgraduate" : `Grade ${grade}`]), student?.enteringGrade || "")}
          </select>
        </div>
        <label class="field"><span>Date of birth</span><input name="dob" type="date" value="${escapeHtml(student?.dateOfBirth || "")}" data-required ${yes ? "required" : ""} /></label>
        <fieldset>
          <legend>Gender</legend>
          <div class="choices">
            ${["girl", "boy", "unlisted"].map((value) => {
              const label = value === "unlisted" ? "Not listed" : value[0].toUpperCase() + value.slice(1);
              const checked = student?.gender === value ? " checked" : "";
              return `<label><input type="radio" name="gender" value="${value}"${checked} data-required ${yes ? "required" : ""} /> ${label}</label>`;
            }).join("")}
          </div>
        </fieldset>
        <label class="field"><span>State</span>
          <select name="state" data-required ${yes ? "required" : ""}>
            <option value="">Choose a state</option>
            ${options(STATES, student?.state || "")}
          </select>
        </label>
        <fieldset>
          <legend>Tests taken or already scheduled</legend>
          <div class="choices">
            ${testBoxes}
            <label><input type="checkbox" name="tests" value="none"${noneChecked} /> None yet</label>
          </div>
        </fieldset>
        <p id="test-error" class="note" hidden>Choose the tests this student has taken or scheduled, or choose none yet.</p>
        <button type="submit">See matching schools</button>
      </div>
    </form>
  `;
}

function resultsPage() {
  const student = loadStudent();
  if (!student?.livesInUS) {
    return `<h1>Check a student first</h1><p>The results use the answers saved in this browser tab.</p><p><a class="button" href="#/check">Check eligibility</a></p>`;
  }
  const today = todayISO();
  const results = evaluateCatalog(student, schools, today);
  const counts = summarize(results);
  const order = ["meets", "can_finish", "does_not_meet", "not_enough"];
  const tests = student.tests.length ? student.tests.join(", ") : "no test yet";
  const gender = student.gender === "unlisted" ? "gender not listed" : student.gender;
  const groups = order
    .map((status) => {
      const items = results.filter((item) => item.status === status);
      if (!items.length) return "";
      const rows = items
        .map((item) => `<a class="result" href="#/schools/${escapeHtml(item.school.id)}"><b>${escapeHtml(item.school.name)}</b><span>${escapeHtml(item.school.city ? `${item.school.city}, ` : "")}${escapeHtml(stateName(item.school.state))}</span><span>${escapeHtml(item.reason)}</span></a>`)
        .join("");
      return `<section class="group" id="${status}"><h2>${escapeHtml(resultLabel(status))}</h2>${rows}</section>`;
    })
    .join("");
  const summary = order
    .map((status) => `<a href="#/results?group=${status}"><strong>${counts[status]}</strong> ${escapeHtml(resultLabel(status))}</a>`)
    .join("");
  return `
    <p class="kicker">Fall 2027 · ${escapeHtml(formatDate(today))}</p>
    <h1>Results</h1>
    <p class="lede">${escapeHtml(formatGradeList([student.enteringGrade]).replace(/^g/, "G"))} · ${escapeHtml(gender)} · ${escapeHtml(stateName(student.state))} · ${escapeHtml(tests)}</p>
    <div class="summary">${summary}</div>
    <p><a href="#/check">Edit answers</a></p>
    ${groups}
    <p class="disclaimer">${escapeHtml(DISCLAIMER)}</p>
  `;
}

function aboutPage() {
  return `
    <p class="kicker">How BoardCheck works</p>
    <h1>About the dates</h1>
    <p class="lede">The list has ${schools.length} open US boarding schools from the Wikipedia notable list. ${verifiedCount()} have a Fall 2027 application date read on the school’s own page. The rest say “Not verified yet.”</p>
    <div class="split">
      <section class="panel">
        <h2>When a date is shown</h2>
        <p>A full date printed on the school’s admissions page is used as written. If the page names Fall 2027 or the 2027-28 school year and gives a month and day in that same section, BoardCheck uses that day in 2027 and prints the school’s wording next to it.</p>
        <p>A month and day with no year and no entry year stays unverified. Dates from blogs and roundups are not shown as fact.</p>
        <h2>The four answers</h2>
        <ul class="clean">
          <li><strong>Meets published rules.</strong> The rules on file match, and the window is open. This is not an offer.</li>
          <li><strong>You can still finish this.</strong> A required test is still missing, and the window is open.</li>
          <li><strong>Does not meet a published rule.</strong> Grade, gender, age, residency, or a closed date.</li>
          <li><strong>Not enough information.</strong> A needed rule or date has not been verified.</li>
        </ul>
      </section>
      <section class="panel">
        <h2>What this site does not do</h2>
        <p>It does not submit an application, rank a student’s chances, or cover applicants living outside the United States.</p>
        <p><a href="#/exclusions">Schools kept off the list (${exclusions.length})</a></p>
      </section>
    </div>
    <p class="disclaimer">${escapeHtml(DISCLAIMER)}</p>
  `;
}

function exclusionsPage() {
  const groups = [
    ["closed", "Closed"],
    ["boarding_ended", "Still open, boarding ended"],
    ["not_a_school", "No longer a school"],
  ];
  const body = groups
    .map(([reason, label]) => {
      const items = exclusions.filter((item) => item.reason === reason);
      if (!items.length) return "";
      const rows = items
        .map((item) => `<li>${escapeHtml(item.name)}${item.city ? `, ${escapeHtml(item.city)}` : ""}</li>`)
        .join("");
      return `<section class="panel"><h2>${escapeHtml(label)} (${items.length})</h2><ul class="clean">${rows}</ul></section>`;
    })
    .join("");
  return `<p class="kicker">Exclusions</p><h1>Kept off the list</h1>${body}`;
}

function setNav(parts) {
  const page = parts[0] || "home";
  document.querySelectorAll("[data-nav]").forEach((link) => {
    const current =
      link.dataset.nav === page ||
      (page === "results" && link.dataset.nav === "check") ||
      (page === "exclusions" && link.dataset.nav === "about");
    if (current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

function render() {
  const { parts, params } = parseHash();
  const page = parts[0] || "home";
  setNav(parts);
  if (page === "schools" && parts[1]) main.innerHTML = schoolPage(decodeURIComponent(parts[1]));
  else if (page === "schools") main.innerHTML = listPage(params);
  else if (page === "check") main.innerHTML = checkPage();
  else if (page === "results") main.innerHTML = resultsPage();
  else if (page === "about") main.innerHTML = aboutPage();
  else if (page === "exclusions") main.innerHTML = exclusionsPage();
  else main.innerHTML = homePage();
  const group = params.get("group");
  if (group) document.getElementById(group)?.scrollIntoView();
}

function writeFilterHash(form) {
  const params = new URLSearchParams();
  for (const [key, value] of new FormData(form)) {
    const text = String(value).trim();
    if (text) params.set(key, text);
  }
  const next = `#/schools?${params.toString()}`;
  if (location.hash !== next) location.hash = next;
}

function bind() {
  main.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.id === "home-search") {
      event.preventDefault();
      const q = new FormData(form).get("q");
      location.hash = q ? `#/schools?q=${encodeURIComponent(String(q))}` : "#/schools";
      return;
    }
    if (form.id === "filters") {
      event.preventDefault();
      writeFilterHash(form);
      return;
    }
    if (form.id !== "check-form") return;
    event.preventDefault();
    const data = new FormData(form);
    if (data.get("livesInUS") !== "yes") return;
    const picked = data.getAll("tests").map(String);
    const error = form.querySelector("#test-error");
    if (picked.length === 0) {
      error.hidden = false;
      return;
    }
    error.hidden = true;
    saveStudent({
      livesInUS: true,
      enteringGrade: String(data.get("grade") || ""),
      dateOfBirth: String(data.get("dob") || ""),
      gender: String(data.get("gender") || ""),
      state: String(data.get("state") || ""),
      tests: picked.filter((test) => test !== "none"),
    });
    location.hash = "#/results";
  });

  main.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.form) return;
    if (target.form.id === "filters") writeFilterHash(target.form);
    if (target.name === "livesInUS") {
      const yes = target.value === "yes" && target.checked;
      const stop = document.querySelector("#us-stop");
      const fields = document.querySelector("#check-fields");
      if (stop) stop.hidden = yes || target.value !== "no";
      if (fields) fields.hidden = !yes;
      document.querySelectorAll("#check-fields [data-required]").forEach((field) => {
        field.required = yes;
      });
    }
    if (target.name === "tests" && target instanceof HTMLInputElement) {
      const none = target.form.querySelector('input[value="none"]');
      const others = [...target.form.querySelectorAll('input[name="tests"]')].filter((box) => box.value !== "none");
      if (target.value === "none" && target.checked) others.forEach((box) => (box.checked = false));
      if (target.value !== "none" && target.checked && none) none.checked = false;
    }
  });

  main.addEventListener("input", (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.id === "q" && target.form?.id === "filters") {
      writeFilterHash(target.form);
    }
  });
}

window.addEventListener("hashchange", () => {
  const activeId = document.activeElement?.id;
  const position = document.activeElement?.selectionStart;
  render();
  if (activeId === "q") {
    const field = document.querySelector("#q");
    if (field instanceof HTMLInputElement) {
      field.focus();
      if (typeof position === "number") field.setSelectionRange(position, position);
    }
  }
});

bind();
if (!location.hash) location.hash = "#/";
render();
