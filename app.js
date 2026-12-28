"use strict";
(function () {
  var C = window.JobHuntCore;
  var LS_APPS = "jhcc.apps.v1", LS_THEME = "jhcc.theme", LS_TARGET = "jhcc.target";
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  var apps = load();
  var view = "kanban";

  function load() {
    try { var raw = JSON.parse(localStorage.getItem(LS_APPS) || "[]"); return Array.isArray(raw) ? raw.map(function (a) { return C.cleanApplication(a); }) : []; }
    catch (e) { return []; }
  }
  function save() { localStorage.setItem(LS_APPS, JSON.stringify(apps)); }
  function target() { return Number($("targetSalary").value) || 120000; }
  function fitOf(a) { return C.scoreFit(Object.assign({}, a, { targetSalaryPKR: target() })); }

  /* theme */
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    $("themeToggle").textContent = t === "dark" ? "☀️ Light" : "🌙 Dark";
    localStorage.setItem(LS_THEME, t);
  }
  applyTheme(localStorage.getItem(LS_THEME) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  $("themeToggle").addEventListener("click", function () {
    applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });
  var savedTarget = localStorage.getItem(LS_TARGET);
  if (savedTarget) { $("targetSalary").value = savedTarget; $("fitTarget").value = savedTarget; }

  /* tabs */
  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll(".tab").forEach(function (t) { t.classList.toggle("active", t === tab); t.setAttribute("aria-pressed", t === tab); });
      ["tracker", "ats", "fit", "follow", "cover", "data"].forEach(function (name) {
        $("panel-" + name).hidden = name !== tab.dataset.tab;
      });
      if (tab.dataset.tab === "follow") renderFollow();
    });
  });

  function renderStats() {
    var s = C.computeStats(apps.map(function (a) { return Object.assign({}, a); }));
    // average fit against the user's own target
    var scored = apps.filter(function (a) { return a.salaryPKR || a.shiftStart != null; });
    var avg = scored.length ? Math.round(scored.reduce(function (sum, a) { return sum + fitOf(a).score; }, 0) / scored.length) : null;
    var due = C.followUpPlan(apps).filter(function (f) { return f.status !== "upcoming"; }).length;
    $("stats").innerHTML = [
      [s.total, "applications tracked"], [s.byStage.applied + s.byStage.interview, "active (applied + interview)"],
      [s.responseRate + "%", "response rate (interview/offer)"], [s.remote, "remote roles"],
      [avg == null ? "—" : avg + "/100", "average fit score"], [due, "follow-ups due now"]
    ].map(function (x) { return '<div class="stat"><b>' + esc(x[0]) + "</b><span>" + esc(x[1]) + "</span></div>"; }).join("");
    var badge = $("followBadge");
    badge.hidden = due === 0; badge.textContent = due;
  }

  function jobCard(a) {
    var fit = fitOf(a);
    var cls = fit.score >= 65 ? "good" : fit.score >= 45 ? "mid" : "low";
    var shift = a.shiftStart != null && a.shiftEnd != null ? C.fmtHour(a.shiftStart) + "–" + C.fmtHour(a.shiftEnd) + " PKT" : "shift TBC";
    return '<article class="job"><h4>' + esc(a.title) + '</h4><p class="co">' + esc(a.company) + "</p>" +
      '<span class="pill">' + esc(a.workMode) + '</span><span class="pill ' + cls + '" title="' + esc(fit.reasons.join(" ")) + '">fit ' + fit.score + "/100</span>" +
      '<p class="meta">' + (a.salaryPKR ? "PKR " + Number(a.salaryPKR).toLocaleString("en-PK") + "/mo · " : "salary TBC · ") + esc(shift) + (a.location ? " · " + esc(a.location) : "") + "</p>" +
      (a.appliedDate ? '<p class="meta">Applied ' + esc(a.appliedDate) + "</p>" : "") +
      (a.followUpDate && !a.followUpDone ? '<p class="meta">⏰ Follow up ' + esc(a.followUpDate) + "</p>" : "") +
      (a.notes ? '<p class="meta">' + esc(a.notes) + "</p>" : "") +
      (a.url ? '<p class="meta"><a href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer">Job link ↗</a></p>' : "") +
      '<div class="actions"><label class="sr-only" for="stage-' + esc(a.id) + '">Move ' + esc(a.title) + ' to stage</label>' +
      '<select id="stage-' + esc(a.id) + '" data-move="' + esc(a.id) + '">' +
      C.STAGES.map(function (s) { return '<option value="' + s + '"' + (s === a.stage ? " selected" : "") + ">" + C.STAGE_LABELS[s] + "</option>"; }).join("") + "</select>" +
      '<button type="button" class="btn small ghost" data-edit="' + esc(a.id) + '">Edit</button>' +
      '<button type="button" class="btn small danger" data-del="' + esc(a.id) + '">Delete</button></div></article>';
  }

  function render() {
    renderStats();
    var visible = C.filterApplications(apps, $("search").value, $("filterStage").value, $("filterMode").value);
    $("countLine").textContent = "Showing " + visible.length + " of " + apps.length + " applications.";
    $("emptyState").hidden = apps.length !== 0;
    $("board").hidden = view !== "kanban";
    $("listView").hidden = view !== "list";
    if (view === "kanban") {
      $("board").innerHTML = C.STAGES.map(function (stage) {
        var col = visible.filter(function (a) { return a.stage === stage; });
        return '<section class="col" aria-label="' + C.STAGE_LABELS[stage] + '"><h3>' + C.STAGE_LABELS[stage] + ' <span class="n">' + col.length + "</span></h3>" +
          (col.length ? col.map(jobCard).join("") : '<p class="hint">Nothing here yet.</p>') + "</section>";
      }).join("");
    } else {
      $("listView").innerHTML = visible.length
        ? "<table><thead><tr><th>Role</th><th>Company</th><th>Stage</th><th>Mode</th><th>Salary</th><th>Fit</th><th>Actions</th></tr></thead><tbody>" +
          visible.map(function (a) {
            return "<tr><td>" + esc(a.title) + "</td><td>" + esc(a.company) + "</td><td>" + C.STAGE_LABELS[a.stage] + "</td><td>" + esc(a.workMode) +
              "</td><td>" + (a.salaryPKR ? "PKR " + Number(a.salaryPKR).toLocaleString("en-PK") : "—") + "</td><td>" + fitOf(a).score + "/100</td>" +
              '<td><button type="button" class="btn small ghost" data-edit="' + esc(a.id) + '">Edit</button> <button type="button" class="btn small danger" data-del="' + esc(a.id) + '">Delete</button></td></tr>';
          }).join("") + "</tbody></table>"
        : '<p class="empty">No applications match your search/filters.</p>';
    }
    bindCardActions();
    renderFollow();
  }

  function bindCardActions() {
    document.querySelectorAll("[data-move]").forEach(function (sel) {
      sel.addEventListener("change", function () {
        var a = apps.find(function (x) { return x.id === sel.dataset.move; });
        if (a) { a.stage = sel.value; if (a.stage === "applied" && !a.appliedDate) a.appliedDate = new Date().toISOString().slice(0, 10); save(); render(); }
      });
    });
    document.querySelectorAll("[data-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () { startEdit(btn.dataset.edit); });
    });
    document.querySelectorAll("[data-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var a = apps.find(function (x) { return x.id === btn.dataset.del; });
        if (a && confirm('Delete "' + a.title + '" at ' + a.company + "?")) {
          apps = apps.filter(function (x) { return x.id !== a.id; }); save(); render();
        }
      });
    });
  }

  /* form */
  function readForm() {
    return { id: $("f-id").value || undefined, title: $("f-title").value, company: $("f-company").value,
      stage: $("f-stage").value, workMode: $("f-workMode").value, salaryPKR: $("f-salaryPKR").value,
      location: $("f-location").value, shiftStart: $("f-shiftStart").value, shiftEnd: $("f-shiftEnd").value,
      appliedDate: $("f-appliedDate").value, followUpDate: $("f-followUpDate").value,
      url: $("f-url").value, source: $("f-source").value, notes: $("f-notes").value };
  }
  function resetForm() {
    $("appForm").reset(); $("f-id").value = ""; $("formTitle").textContent = "Add an application";
    $("saveBtn").textContent = "Add application"; $("cancelEdit").hidden = true; $("formError").hidden = true;
  }
  function startEdit(id) {
    var a = apps.find(function (x) { return x.id === id; }); if (!a) return;
    $("f-id").value = a.id; $("f-title").value = a.title; $("f-company").value = a.company;
    $("f-stage").value = a.stage; $("f-workMode").value = a.workMode;
    $("f-salaryPKR").value = a.salaryPKR == null ? "" : a.salaryPKR; $("f-location").value = a.location;
    $("f-shiftStart").value = a.shiftStart == null ? "" : a.shiftStart; $("f-shiftEnd").value = a.shiftEnd == null ? "" : a.shiftEnd;
    $("f-appliedDate").value = a.appliedDate; $("f-followUpDate").value = a.followUpDate;
    $("f-url").value = a.url; $("f-source").value = a.source; $("f-notes").value = a.notes;
    $("formTitle").textContent = "Edit application"; $("saveBtn").textContent = "Save changes"; $("cancelEdit").hidden = false;
    $("f-title").focus(); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  $("appForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var raw = readForm(), errors = C.validateApplication(raw);
    if (errors.length) { $("formError").textContent = errors.join(" "); $("formError").hidden = false; return; }
    var clean = C.cleanApplication(raw, "app-" + Date.now().toString(36));
    var idx = apps.findIndex(function (x) { return x.id === clean.id; });
    if (idx >= 0) { clean.followUpDone = apps[idx].followUpDone; apps[idx] = clean; } else apps.unshift(clean);
    save(); resetForm(); render();
  });
  $("cancelEdit").addEventListener("click", resetForm);
  ["search", "filterStage", "filterMode"].forEach(function (id) { $(id).addEventListener("input", render); });
  $("targetSalary").addEventListener("input", function () {
    localStorage.setItem(LS_TARGET, $("targetSalary").value); $("fitTarget").value = $("targetSalary").value; render();
  });
  $("viewKanban").addEventListener("click", function () { setView("kanban"); });
  $("viewList").addEventListener("click", function () { setView("list"); });
  function setView(v) {
    view = v;
    $("viewKanban").className = "btn " + (v === "kanban" ? "primary" : "ghost");
    $("viewList").className = "btn " + (v === "list" ? "primary" : "ghost");
    $("viewKanban").setAttribute("aria-pressed", v === "kanban"); $("viewList").setAttribute("aria-pressed", v === "list");
    render();
  }
  $("loadSample").addEventListener("click", function () {
    if (apps.length && !confirm("Replace current applications with sample data? Export first if you want a backup.")) return;
    apps = C.sampleData(); save(); render();
  });

  /* ATS */
  $("atsSample").addEventListener("click", function () {
    $("atsCv").value = "Faheem — developer and customer support specialist based in Lahore, Pakistan. JavaScript, HTML, CSS, Git and GitHub. English, Urdu and Punjabi communication. Built and published personal web apps. Live chat and email support experience with remote teams.";
    $("atsJob").value = "Remote Customer Support Representative (evening shift, Pakistan time). You will provide live chat and email support in English, use our CRM and Zendesk, and show strong communication and problem solving. JavaScript knowledge is a plus. Experience with Google Sheets and data entry required.";
  });
  $("atsRun").addEventListener("click", function () {
    var r = C.atsCheck($("atsCv").value, $("atsJob").value);
    if (!r.ok) { $("atsResult").innerHTML = '<p class="error" role="alert">' + esc(r.error) + "</p>"; return; }
    function chips(list, cls, empty) {
      return list.length ? '<div class="chips">' + list.map(function (k) { return '<span class="chip ' + cls + '">' + esc(k) + "</span>"; }).join("") + "</div>"
        : '<p class="hint">' + empty + "</p>";
    }
    $("atsResult").innerHTML =
      '<p class="big-score">' + r.matchPercent + '%</p><div class="meter" role="img" aria-label="Keyword match ' + r.matchPercent + ' percent"><i style="width:' + r.matchPercent + '%"></i></div>' +
      "<h3>Matched keywords (" + r.matched.length + ")</h3>" + chips(r.matched, "ok", "None yet.") +
      "<h3>Missing keywords (" + r.missing.length + ")</h3>" + chips(r.missing, "miss", "None — great coverage.") +
      "<h3>Skills found in job description</h3>" + chips(r.jobSkills, "", "No recognised skills detected.") +
      "<h3>Skills in the job but not your CV</h3>" + chips(r.missingSkills, "miss", "None.") +
      '<p class="hint">💡 ' + esc(r.tip) + "</p>";
  });

  /* fit scorer */
  function runFit() {
    var r = C.scoreFit({ salaryPKR: Number($("fitSalary").value) || 0, targetSalaryPKR: Number($("fitTarget").value) || 120000,
      workMode: $("fitMode").value, shiftStart: $("fitStart").value === "" ? null : Number($("fitStart").value),
      shiftEnd: $("fitEnd").value === "" ? null : Number($("fitEnd").value) });
    $("fitResult").innerHTML = '<p class="big-score">' + r.score + '<small style="font-size:1.1rem;color:var(--muted)">/100</small></p>' +
      '<div class="meter" role="img" aria-label="Fit score ' + r.score + ' of 100"><i style="width:' + r.score + '%"></i></div>' +
      "<h3>" + esc(r.grade) + "</h3><ul>" + r.reasons.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
  }
  $("fitRun").addEventListener("click", runFit);
  ["fitSalary", "fitTarget", "fitMode", "fitStart", "fitEnd"].forEach(function (id) { $(id).addEventListener("input", runFit); });
  runFit();

  /* follow-ups */
  function renderFollow() {
    var plan = C.followUpPlan(apps);
    $("followList").innerHTML = plan.length ? plan.map(function (f) {
      var label = f.status === "overdue" ? "🔴 Overdue" : f.status === "due-today" ? "🟠 Due today" : "🟢 Upcoming";
      return '<div class="follow-item ' + f.status + '"><div><strong>' + esc(f.title) + "</strong> · " + esc(f.company) +
        '<p class="meta hint">' + label + " — " + esc(f.due) + (f.suggested ? " (suggested: 7 days after applying)" : "") + " · stage: " + C.STAGE_LABELS[f.stage] + "</p>" +
        '<p class="hint">' + esc(f.message) + '</p></div><div class="row btns">' +
        '<button type="button" class="btn small ghost" data-copy="' + esc(f.id) + '">Copy message</button>' +
        '<button type="button" class="btn small primary" data-done="' + esc(f.id) + '">Mark done</button></div></div>';
    }).join("") : '<p class="empty">No follow-ups planned. Add a follow-up date to an application, or mark one as applied and a +7 day suggestion will appear here.</p>';
    document.querySelectorAll("[data-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var f = plan.find(function (x) { return x.id === btn.dataset.copy; });
        if (f && navigator.clipboard) navigator.clipboard.writeText(f.message).then(function () { btn.textContent = "Copied ✓"; });
      });
    });
    document.querySelectorAll("[data-done]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var a = apps.find(function (x) { return x.id === btn.dataset.done; });
        if (a) { a.followUpDone = true; save(); render(); }
      });
    });
  }

  /* cover opener */
  $("coverRun").addEventListener("click", function () {
    $("coverOut").value = C.coverOpener({ name: $("c-name").value, role: $("c-role").value, company: $("c-company").value,
      skill: $("c-skill").value, proof: $("c-proof").value, availability: $("c-availability").value });
    $("coverCopied").textContent = "";
  });
  $("coverCopy").addEventListener("click", function () {
    if (!$("coverOut").value) { $("coverCopied").textContent = "Generate an opener first."; return; }
    if (navigator.clipboard) navigator.clipboard.writeText($("coverOut").value).then(function () { $("coverCopied").textContent = "Copied ✓"; });
    else { $("coverOut").select(); document.execCommand("copy"); $("coverCopied").textContent = "Copied ✓"; }
  });

  /* export / import */
  function download(name, text, type) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 500);
  }
  $("exportJson").addEventListener("click", function () { download("job-hunt-applications.json", JSON.stringify(apps, null, 2), "application/json"); });
  $("exportCsv").addEventListener("click", function () { download("job-hunt-applications.csv", C.toCSV(apps), "text/csv"); });
  $("importFile").addEventListener("change", function () {
    var file = $("importFile").files[0]; if (!file) return;
    file.text().then(function (text) {
      var rows;
      try { rows = /\.csv$/i.test(file.name) ? C.parseCSV(text) : JSON.parse(text); }
      catch (e) { $("dataMsg").textContent = "Could not parse that file: " + e.message; return; }
      if (!Array.isArray(rows)) { $("dataMsg").textContent = "Import failed: expected a JSON array or CSV with a header row."; return; }
      var valid = [], problems = [];
      rows.forEach(function (r, i) {
        var errs = C.validateApplication(r);
        if (errs.length) problems.push("Row " + (i + 1) + ": " + errs.join(" "));
        else valid.push(C.cleanApplication(r, "app-import-" + i));
      });
      if (!valid.length) { $("dataMsg").textContent = "Nothing imported. " + problems.join(" "); return; }
      if (!confirm("Replace " + apps.length + " current applications with " + valid.length + " imported ones?")) return;
      apps = valid; save(); render();
      $("dataMsg").textContent = "Imported " + valid.length + " applications." + (problems.length ? " Skipped: " + problems.join(" ") : "");
    });
    $("importFile").value = "";
  });
  $("clearAll").addEventListener("click", function () {
    if (confirm("Delete ALL applications from this browser? This cannot be undone — export first if unsure.")) {
      apps = []; save(); resetForm(); render(); $("dataMsg").textContent = "All data deleted.";
    }
  });

  render();
})();
