/* Job Hunt Command Center — pure logic (browser + Node). No network, no tracking. */
(function (global) {
  "use strict";

  var STAGES = ["saved", "applied", "interview", "offer", "rejected"];
  var STAGE_LABELS = { saved: "Saved", applied: "Applied", interview: "Interview", offer: "Offer", rejected: "Rejected" };
  var WORK_MODES = ["remote", "hybrid", "onsite"];

  var STOPWORDS = new Set(("a an the and or of to in for with on at by from as is are be will you your we our " +
    "this that it its who can have has had not but they them their he she his her do does did should would " +
    "about into over under more most other some such only own same so than too very just also per via etc " +
    "job role work working team years year experience required requirements responsibilities candidate ideal " +
    "looking join help ensure including include includes day days week month strong good excellent ability able").split(" "));

  // Canonical skill -> aliases. Extraction only reports what the text actually contains.
  var SKILLS = {
    "javascript": ["javascript", "js", "ecmascript"], "typescript": ["typescript"],
    "python": ["python"], "react": ["react", "reactjs"], "node.js": ["node.js", "nodejs", "node"],
    "html": ["html", "html5"], "css": ["css", "css3"], "sql": ["sql", "mysql", "postgresql"],
    "git": ["git", "github"], "wordpress": ["wordpress"], "figma": ["figma"],
    "customer support": ["customer support", "customer service", "support agent"],
    "live chat": ["live chat", "chat support"], "email support": ["email support"],
    "communication": ["communication", "communicator"], "english": ["english"],
    "urdu": ["urdu"], "punjabi": ["punjabi"], "hindi": ["hindi"],
    "data entry": ["data entry"], "excel": ["excel", "microsoft excel"],
    "google sheets": ["google sheets", "sheets"], "crm": ["crm"],
    "zendesk": ["zendesk"], "freshdesk": ["freshdesk"], "intercom": ["intercom"],
    "virtual assistant": ["virtual assistant", "va"], "seo": ["seo"],
    "content writing": ["content writing", "copywriting"], "social media": ["social media"],
    "graphic design": ["graphic design", "canva", "photoshop"],
    "video editing": ["video editing", "premiere", "capcut"],
    "sales": ["sales"], "marketing": ["marketing"], "tutoring": ["tutoring", "teaching"],
    "physics": ["physics"], "mathematics": ["mathematics", "maths", "math"],
    "problem solving": ["problem solving", "problem-solving"],
    "time management": ["time management"], "remote work": ["remote", "work from home", "wfh"],
    "api": ["api", "rest api", "restful"], "testing": ["testing", "qa", "quality assurance"],
    "ai tools": ["ai tools", "chatgpt", "prompt engineering"], "automation": ["automation", "n8n", "zapier"]
  };

  function normalize(text) {
    return String(text == null ? "" : text).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9+#. ]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function tokenize(text) {
    return normalize(text).split(" ").map(function (w) { return w.replace(/^\.+|\.+$/g, ""); })
      .filter(function (w) { return w.length > 2 && !STOPWORDS.has(w) && !/^\d+$/.test(w); });
  }
  function countWords(tokens) {
    var m = {}; tokens.forEach(function (t) { m[t] = (m[t] || 0) + 1; }); return m;
  }
  function extractSkills(text) {
    var hay = " " + normalize(text) + " ";
    var found = [];
    Object.keys(SKILLS).forEach(function (skill) {
      var hit = SKILLS[skill].some(function (alias) {
        var a = normalize(alias);
        // word-boundary-ish check so "va" does not match inside other words
        return hay.indexOf(" " + a + " ") !== -1 || hay.indexOf(" " + a + ".") !== -1;
      });
      if (hit) found.push(skill);
    });
    return found.sort();
  }

  /* ATS-style keyword check. This is a local heuristic, not any employer's real ATS. */
  function atsCheck(cvText, jobText, limit) {
    limit = limit || 30;
    if (!String(cvText || "").trim() || !String(jobText || "").trim()) {
      return { ok: false, error: "Paste both your CV text and the job description.", matchPercent: 0, matched: [], missing: [], cvSkills: [], jobSkills: [], missingSkills: [] };
    }
    var jobCounts = countWords(tokenize(jobText));
    var cvSet = new Set(tokenize(cvText));
    // Also treat multi-word skills in the CV as covering their words.
    extractSkills(cvText).forEach(function (s) { s.split(" ").forEach(function (w) { cvSet.add(w); }); });
    var keywords = Object.keys(jobCounts)
      .sort(function (a, b) { return jobCounts[b] - jobCounts[a] || a.localeCompare(b); })
      .slice(0, limit);
    var totalWeight = 0, matchedWeight = 0, matched = [], missing = [];
    keywords.forEach(function (k) {
      totalWeight += jobCounts[k];
      if (cvSet.has(k)) { matchedWeight += jobCounts[k]; matched.push(k); } else missing.push(k);
    });
    var cvSkills = extractSkills(cvText), jobSkills = extractSkills(jobText);
    var missingSkills = jobSkills.filter(function (s) { return cvSkills.indexOf(s) === -1; });
    return {
      ok: true,
      matchPercent: totalWeight ? Math.round((matchedWeight / totalWeight) * 100) : 0,
      matched: matched, missing: missing, keywords: keywords,
      cvSkills: cvSkills, jobSkills: jobSkills, missingSkills: missingSkills,
      tip: missingSkills.length
        ? "Only add a missing skill to your CV if you genuinely have it — keyword stuffing backfires in interviews."
        : "No recognised skills are missing. Check the missing keywords list for wording you can honestly mirror."
    };
  }

  function validateApplication(app) {
    var errors = [];
    if (!app || typeof app !== "object") return ["Application must be an object."];
    if (!String(app.title || "").trim()) errors.push("Job title is required.");
    if (!String(app.company || "").trim()) errors.push("Company is required.");
    if (STAGES.indexOf(app.stage) === -1) errors.push("Stage must be one of: " + STAGES.join(", ") + ".");
    if (app.workMode && WORK_MODES.indexOf(app.workMode) === -1) errors.push("Work mode must be remote, hybrid, or onsite.");
    if (app.salaryPKR != null && app.salaryPKR !== "" && (!isFinite(Number(app.salaryPKR)) || Number(app.salaryPKR) < 0))
      errors.push("Salary must be a number of 0 or more (PKR / month).");
    ["appliedDate", "followUpDate"].forEach(function (f) {
      if (app[f] && !/^\d{4}-\d{2}-\d{2}$/.test(app[f])) errors.push(f + " must be a date (YYYY-MM-DD).");
    });
    if (app.url && !/^https?:\/\/\S+$/i.test(String(app.url).trim())) errors.push("Job link must start with http:// or https://.");
    [app.shiftStart, app.shiftEnd].forEach(function (h) {
      if (h != null && h !== "" && (!Number.isInteger(Number(h)) || Number(h) < 0 || Number(h) > 23))
        errors.push("Shift hours must be whole hours from 0 to 23 (PKT).");
    });
    return errors;
  }

  function cleanApplication(app, id) {
    return {
      id: String(app.id || id || ("app-" + Date.now().toString(36))),
      title: String(app.title || "").trim(), company: String(app.company || "").trim(),
      stage: STAGES.indexOf(app.stage) !== -1 ? app.stage : "saved",
      workMode: WORK_MODES.indexOf(app.workMode) !== -1 ? app.workMode : "remote",
      location: String(app.location || "").trim(),
      salaryPKR: app.salaryPKR === "" || app.salaryPKR == null ? null : Number(app.salaryPKR),
      shiftStart: app.shiftStart === "" || app.shiftStart == null ? null : Number(app.shiftStart),
      shiftEnd: app.shiftEnd === "" || app.shiftEnd == null ? null : Number(app.shiftEnd),
      url: String(app.url || "").trim(), source: String(app.source || "").trim(),
      appliedDate: app.appliedDate || "", followUpDate: app.followUpDate || "",
      followUpDone: !!app.followUpDone, notes: String(app.notes || "").trim()
    };
  }

  function shiftHours(start, end) {
    if (start == null || end == null) return [];
    var hours = [], h = Number(start);
    for (var i = 0; i < 24; i++) { hours.push(h); if (h === Number(end)) break; h = (h + 1) % 24; }
    return hours;
  }

  /* Fit scorer tuned for: remote-first, evening/night PKT, mornings kept free (e.g. university).
     Every input is editable in the UI; the score is a planning aid, not a promise. */
  function scoreFit(input) {
    input = input || {};
    var target = Number(input.targetSalaryPKR) > 0 ? Number(input.targetSalaryPKR) : 120000;
    var salary = Number(input.salaryPKR) || 0;
    var reasons = [], score = 0;

    var salaryPts = salary <= 0 ? 0 : Math.min(40, Math.round((salary / target) * 40));
    score += salaryPts;
    reasons.push(salary <= 0 ? "Salary unknown — ask before investing hours (+0/40)."
      : "Salary PKR " + salary.toLocaleString("en-PK") + " vs target " + target.toLocaleString("en-PK") + " (+" + salaryPts + "/40).");

    var modePts = input.workMode === "remote" ? 25 : input.workMode === "hybrid" ? 12 : 4;
    score += modePts;
    reasons.push((input.workMode === "remote" ? "Fully remote — no commute, works from Lahore or home village"
      : input.workMode === "hybrid" ? "Hybrid — some commuting cost/time"
      : "Onsite — check commute and relocation cost") + " (+" + modePts + "/25).");

    var hours = shiftHours(input.shiftStart, input.shiftEnd);
    var shiftPts = 10, shiftNote = "Shift hours unknown — confirm the PKT timing (+10/35).";
    if (hours.length) {
      var eveningNight = hours.filter(function (h) { return h >= 16 || h < 7; }).length;
      var morningClash = hours.filter(function (h) { return h >= 8 && h < 13; }).length;
      var ratio = eveningNight / hours.length;
      shiftPts = Math.round(ratio * 35) - morningClash * 4;
      shiftPts = Math.max(0, Math.min(35, shiftPts));
      shiftNote = "Shift " + fmtHour(input.shiftStart) + "–" + fmtHour(input.shiftEnd) + " PKT: " +
        Math.round(ratio * 100) + "% evening/night" +
        (morningClash ? ", but " + morningClash + "h clashes with 8am–1pm commitments" : ", mornings stay free") +
        " (+" + shiftPts + "/35).";
    }
    score += shiftPts; reasons.push(shiftNote);
    score = Math.max(0, Math.min(100, score));
    var grade = score >= 80 ? "Excellent fit" : score >= 65 ? "Good fit" : score >= 45 ? "Possible — check the gaps" : "Weak fit";
    return { score: score, grade: grade, reasons: reasons };
  }
  function fmtHour(h) {
    h = Number(h); if (!isFinite(h)) return "?";
    var suffix = h >= 12 ? "pm" : "am", hr = h % 12 === 0 ? 12 : h % 12;
    return hr + suffix;
  }

  function computeStats(apps) {
    var byStage = {}; STAGES.forEach(function (s) { byStage[s] = 0; });
    var remote = 0, fitSum = 0, fitCount = 0;
    (apps || []).forEach(function (a) {
      if (byStage[a.stage] != null) byStage[a.stage]++;
      if (a.workMode === "remote") remote++;
      if (a.salaryPKR || a.shiftStart != null) { fitSum += scoreFit(a).score; fitCount++; }
    });
    var sent = byStage.applied + byStage.interview + byStage.offer + byStage.rejected;
    var responses = byStage.interview + byStage.offer;
    return {
      total: (apps || []).length, byStage: byStage, remote: remote,
      responseRate: sent ? Math.round((responses / sent) * 100) : 0,
      averageFit: fitCount ? Math.round(fitSum / fitCount) : null
    };
  }

  function addDays(iso, days) {
    var d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }
  /* Follow-up plan: explicit dates first; applied jobs without one get a +7 day suggestion. */
  function followUpPlan(apps, todayISO) {
    var today = todayISO || new Date().toISOString().slice(0, 10);
    var items = [];
    (apps || []).forEach(function (a) {
      if (a.followUpDone || a.stage === "rejected" || a.stage === "offer") return;
      var due = a.followUpDate || (a.stage === "applied" && a.appliedDate ? addDays(a.appliedDate, 7) : "");
      if (!due) return;
      var status = due < today ? "overdue" : due === today ? "due-today" : "upcoming";
      items.push({ id: a.id, title: a.title, company: a.company, stage: a.stage, due: due, status: status,
        suggested: !a.followUpDate,
        message: "Aoa, I applied for the " + a.title + " role at " + a.company +
          " and wanted to politely check on the status of my application. I remain very interested and am available for an interview at your convenience. Thank you for your time." });
    });
    return items.sort(function (x, y) { return x.due.localeCompare(y.due); });
  }

  function filterApplications(apps, query, stage, workMode) {
    var q = normalize(query || "");
    return (apps || []).filter(function (a) {
      if (stage && stage !== "all" && a.stage !== stage) return false;
      if (workMode && workMode !== "all" && a.workMode !== workMode) return false;
      if (!q) return true;
      return normalize([a.title, a.company, a.location, a.source, a.notes].join(" ")).indexOf(q) !== -1;
    });
  }

  /* Honest opener: uses ONLY what the user typed. Empty fields stay as [brackets]. */
  function coverOpener(input) {
    input = input || {};
    var name = String(input.name || "").trim() || "[your name]";
    var role = String(input.role || "").trim() || "[role title]";
    var company = String(input.company || "").trim() || "[company]";
    var skill = String(input.skill || "").trim();
    var proof = String(input.proof || "").trim();
    var availability = String(input.availability || "").trim();
    var lines = [
      "Aoa, I am " + name + " and I am applying for the " + role + " position at " + company + ".",
      skill ? "My most relevant strength for this role is " + skill + "." : "[Add your most relevant skill — only one you genuinely have.]",
      proof ? "As evidence: " + proof + "." : "[Add one honest proof point: a project, course, or past role.]",
      availability ? "I am available " + availability + " (Pakistan time) and can start with a short trial task if that helps you assess my work."
        : "I am based in Pakistan (PKT) and happy to do a short trial task so you can assess my work directly.",
      "Thank you for considering my application — I would welcome the chance to discuss how I can help " + company + "."
    ];
    return lines.join(" ");
  }

  var CSV_FIELDS = ["id", "title", "company", "stage", "workMode", "location", "salaryPKR", "shiftStart", "shiftEnd", "url", "source", "appliedDate", "followUpDate", "followUpDone", "notes"];
  function csvEscape(v) {
    var s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCSV(apps) {
    var rows = [CSV_FIELDS.join(",")];
    (apps || []).forEach(function (a) { rows.push(CSV_FIELDS.map(function (f) { return csvEscape(a[f]); }).join(",")); });
    return rows.join("\n") + "\n";
  }
  function parseCSV(text) {
    var rows = [], row = [], cell = "", quoted = false, s = String(text || "");
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (quoted) {
        if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') quoted = false; else cell += c;
      } else if (c === '"') quoted = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && s[i + 1] === "\n") i++;
        row.push(cell); cell = ""; if (row.some(function (x) { return x !== ""; })) rows.push(row); row = [];
      } else cell += c;
    }
    row.push(cell); if (row.some(function (x) { return x !== ""; })) rows.push(row);
    if (!rows.length) return [];
    var header = rows[0].map(function (h) { return h.trim(); });
    return rows.slice(1).map(function (r) {
      var obj = {}; header.forEach(function (h, idx) { obj[h] = r[idx] != null ? r[idx] : ""; });
      obj.followUpDone = String(obj.followUpDone).toLowerCase() === "true";
      return cleanApplication(obj);
    });
  }

  function sampleData(todayISO) {
    var today = todayISO || new Date().toISOString().slice(0, 10);
    return [
      cleanApplication({ id: "sample-1", title: "Remote Customer Support Representative", company: "Sample: SupportWorks (fictional)", stage: "applied", workMode: "remote", location: "Remote (Pakistan)", salaryPKR: 110000, shiftStart: 18, shiftEnd: 2, source: "Sample data", appliedDate: addDays(today, -5), followUpDate: addDays(today, 2), notes: "Sample entry — replace with a real application." }),
      cleanApplication({ id: "sample-2", title: "Junior Web Developer", company: "Sample: WebStudio (fictional)", stage: "interview", workMode: "remote", location: "Remote", salaryPKR: 140000, shiftStart: 16, shiftEnd: 0, source: "Sample data", appliedDate: addDays(today, -12), followUpDate: today, notes: "Sample entry — interview stage example." }),
      cleanApplication({ id: "sample-3", title: "Virtual Assistant (Evening Shift)", company: "Sample: OpsHelp (fictional)", stage: "saved", workMode: "remote", location: "Remote", salaryPKR: 90000, shiftStart: 20, shiftEnd: 4, source: "Sample data", notes: "Sample entry — saved, not yet applied." }),
      cleanApplication({ id: "sample-4", title: "Onsite Sales Executive", company: "Sample: CitySales (fictional)", stage: "saved", workMode: "onsite", location: "Lahore", salaryPKR: 70000, shiftStart: 9, shiftEnd: 17, source: "Sample data", notes: "Sample entry — low fit on purpose, to show the scorer." })
    ];
  }

  var api = { STAGES: STAGES, STAGE_LABELS: STAGE_LABELS, WORK_MODES: WORK_MODES, SKILLS: SKILLS,
    normalize: normalize, tokenize: tokenize, extractSkills: extractSkills, atsCheck: atsCheck,
    validateApplication: validateApplication, cleanApplication: cleanApplication,
    scoreFit: scoreFit, fmtHour: fmtHour, computeStats: computeStats,
    addDays: addDays, followUpPlan: followUpPlan, filterApplications: filterApplications,
    coverOpener: coverOpener, toCSV: toCSV, parseCSV: parseCSV, sampleData: sampleData };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.JobHuntCore = api;
})(typeof window !== "undefined" ? window : globalThis);
