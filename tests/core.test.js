"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../core.js");

test("extractSkills finds real skills and avoids substring false positives", () => {
  const skills = core.extractSkills("I build with JavaScript, HTML and CSS. Customer support in English and Urdu.");
  assert.ok(skills.includes("javascript"));
  assert.ok(skills.includes("customer support"));
  assert.ok(skills.includes("urdu"));
  assert.ok(!core.extractSkills("available immediately").includes("virtual assistant"));
});

test("atsCheck reports match %, matched/missing keywords and missing skills", () => {
  const r = core.atsCheck(
    "JavaScript developer. Built web apps with HTML CSS and Git. English communication.",
    "We need a JavaScript developer with React, HTML, CSS and strong communication. React experience required."
  );
  assert.equal(r.ok, true);
  assert.ok(r.matchPercent > 0 && r.matchPercent < 100);
  assert.ok(r.matched.includes("javascript"));
  assert.ok(r.missing.includes("react"));
  assert.ok(r.missingSkills.includes("react"));
});

test("atsCheck rejects empty input with a helpful error", () => {
  assert.equal(core.atsCheck("", "job").ok, false);
  assert.equal(core.atsCheck("cv", "  ").ok, false);
});

test("validateApplication catches missing fields and bad values", () => {
  assert.ok(core.validateApplication({ title: "", company: "", stage: "saved" }).length >= 2);
  assert.ok(core.validateApplication({ title: "Dev", company: "X", stage: "hired" }).some(e => e.includes("Stage")));
  assert.ok(core.validateApplication({ title: "Dev", company: "X", stage: "saved", salaryPKR: -5 }).length);
  assert.ok(core.validateApplication({ title: "Dev", company: "X", stage: "saved", url: "notaurl" }).length);
  assert.deepEqual(core.validateApplication({ title: "Dev", company: "X", stage: "applied", workMode: "remote", salaryPKR: 100000, shiftStart: 18, shiftEnd: 2 }), []);
});

test("scoreFit rewards remote evening/night work at target salary", () => {
  const good = core.scoreFit({ salaryPKR: 130000, targetSalaryPKR: 120000, workMode: "remote", shiftStart: 18, shiftEnd: 2 });
  const weak = core.scoreFit({ salaryPKR: 60000, targetSalaryPKR: 120000, workMode: "onsite", shiftStart: 9, shiftEnd: 17 });
  assert.ok(good.score >= 90, `expected >=90, got ${good.score}`);
  assert.ok(weak.score < 45, `expected <45, got ${weak.score}`);
  assert.ok(good.reasons.length === 3);
});

test("scoreFit handles unknown salary/shift without crashing", () => {
  const r = core.scoreFit({ workMode: "remote" });
  assert.ok(r.score >= 0 && r.score <= 100);
  assert.ok(r.reasons[0].includes("unknown"));
});

test("computeStats counts stages and response rate", () => {
  const apps = core.sampleData("2026-12-24");
  const s = core.computeStats(apps);
  assert.equal(s.total, 4);
  assert.equal(s.byStage.saved, 2);
  assert.equal(s.remote, 3);
  assert.equal(s.responseRate, 50); // 1 interview of 2 sent
});

test("followUpPlan flags overdue/today and suggests +7 days", () => {
  const apps = [
    core.cleanApplication({ id: "a", title: "Support Rep", company: "A", stage: "applied", appliedDate: "2026-12-01" }),
    core.cleanApplication({ id: "b", title: "Dev", company: "B", stage: "interview", followUpDate: "2026-12-24" }),
    core.cleanApplication({ id: "c", title: "VA", company: "C", stage: "rejected", followUpDate: "2026-12-20" }),
    core.cleanApplication({ id: "d", title: "VA", company: "D", stage: "applied", appliedDate: "2026-12-20", followUpDone: true })
  ];
  const plan = core.followUpPlan(apps, "2026-12-24");
  assert.equal(plan.length, 2);
  assert.equal(plan[0].status, "overdue");
  assert.equal(plan[0].suggested, true);
  assert.equal(plan[0].due, "2026-12-08");
  assert.equal(plan[1].status, "due-today");
  assert.ok(plan[0].message.includes("Support Rep"));
});

test("filterApplications searches text and filters stage/mode", () => {
  const apps = core.sampleData("2026-12-24");
  assert.equal(core.filterApplications(apps, "support", "all", "all").length, 1);
  assert.equal(core.filterApplications(apps, "", "saved", "remote").length, 1);
  assert.equal(core.filterApplications(apps, "zzzz", "all", "all").length, 0);
});

test("coverOpener uses only supplied facts and brackets the gaps", () => {
  const full = core.coverOpener({ name: "Faheem", role: "Support Representative", company: "Acme", skill: "English customer support", proof: "I handled live-chat tickets for a US-based team" });
  assert.ok(full.includes("Faheem") && full.includes("Acme") && !full.includes("["));
  const empty = core.coverOpener({});
  assert.ok(empty.includes("[your name]") && empty.includes("genuinely"));
});

test("CSV export/import round-trips commas and quotes", () => {
  const apps = [core.cleanApplication({ id: "x1", title: "Dev, Junior", company: 'Say "Hi" Ltd', stage: "applied", salaryPKR: 100000, notes: "line one" })];
  const back = core.parseCSV(core.toCSV(apps));
  assert.equal(back.length, 1);
  assert.equal(back[0].title, "Dev, Junior");
  assert.equal(back[0].company, 'Say "Hi" Ltd');
  assert.equal(back[0].salaryPKR, 100000);
});

test("sampleData is clearly fictional and valid", () => {
  for (const app of core.sampleData("2026-12-24")) {
    assert.deepEqual(core.validateApplication(app), []);
    assert.ok(app.company.includes("fictional"));
  }
});
