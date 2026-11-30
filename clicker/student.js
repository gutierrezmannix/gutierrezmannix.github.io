// Student phone page: join with name + student ID (+ room code), answer, see right or wrong.
import { getStore, DEMO, AUTH_OFF } from "./store.js?v=6";
import { LETTERS, autoMark, phoneScore, randomId, fmtPts, pts, timeLeft, clock, MAX_TEXT, ms, clockSync } from "./scoring.js?v=6";
import { TEACHER_NAME } from "./config.js?v=6";
import { dialHtml, updateDials } from "./aztec.js?v=6";

// Who is answering (name, ID, sign-in, answers) is kept only for this browser tab
// (sessionStorage), and forgotten when the quiz is switched off, so the next person
// on a shared phone or lab computer starts fresh.
const LS = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } },
  keys() { try { return Object.keys(sessionStorage); } catch (e) { return []; } }
};
// Earlier versions kept names, IDs and answers in localStorage for good. Remove them.
function forgetOld() {
  try { Object.keys(localStorage).filter(k => k === "clicker.me" || k.startsWith("clicker.run.")).forEach(k => localStorage.removeItem(k)); } catch (e) { /* ignore */ }
}
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const plural = (n, w) => fmtPts(n) + " " + w + (Number(n) === 1 ? "" : "s");
const first = name => String(name || "").split(/\s+/)[0];

// A random number for this browser (no name in it), so Results can flag two names
// joining from one phone. In the demo each tab is its own phone.
let memDevice = null;
function device() {
  try {
    const box = DEMO ? sessionStorage : localStorage;
    let d = JSON.parse(box.getItem("clicker.device"));
    if (typeof d !== "string" || !/^[A-Za-z0-9]{8,40}$/.test(d)) { d = randomId(20); box.setItem("clicker.device", JSON.stringify(d)); }
    return d;
  } catch (e) { return memDevice || (memDevice = randomId(20)); }
}
// Everything a phone remembers about one run: who joined and what they answered.
const recKey = runId => "clicker.run." + runId;
const GRACE = 2000; // a phone whose clock estimate is a little off doesn't lock early
const CUT = 280;    // long written answers show this many characters until "Show all"

export async function mountStudent(root) {
  forgetOld();
  const store = await getStore("student");
  const clk = clockSync();
  let live = null, loadErr = null, screen = "", joinErr = "", busy = false, flash = "", wasUp = false;
  let uid = null, authErr = null, authBusy = true, resumed = false, firstLive = true, lastStamp = 0, notmeArmed = 0;
  const mem = {}; // fallback when sessionStorage is blocked
  const rec = () => {
    if (!live || !live.runId || !uid) return null;
    const r = LS.get(recKey(live.runId)) || mem[live.runId] || null;
    return r && r.sid === uid ? r : null;
  };
  const saveRec = r => { mem[live.runId] = r; LS.set(recKey(live.runId), r); };

  // Screen-reader announcements: one polite live region that stays put across screens.
  const say = document.createElement("div");
  say.className = "sr-only"; say.id = "stSay"; say.setAttribute("role", "status"); say.setAttribute("aria-live", "polite");
  document.body.appendChild(say);
  let sayT;
  const announce = msg => { if (!msg) return; clearTimeout(sayT); say.textContent = ""; sayT = setTimeout(() => { say.textContent = msg; }, 80); };

  // Anonymous sign-in for this tab: the student's id in the run is its uid.
  function signIn() {
    authBusy = true; authErr = null;
    const p = store.studentSignIn().then(u => { uid = u; authBusy = false; resume(); render(); return u; },
      e => { console.info("Student sign-in failed:", e && e.code); authErr = e || new Error("sign-in failed"); authBusy = false; render(); throw e; });
    p.catch(() => {});
    return p;
  }
  const authOff = e => !!e && AUTH_OFF.includes(e.code);

  function forgetRuns(keep) {
    LS.keys().filter(k => k.startsWith("clicker.run.") && k !== recKey(keep)).forEach(k => LS.del(k));
    Object.keys(mem).forEach(k => { if (k !== keep) delete mem[k]; });
    if (!keep) LS.del("clicker.me");
  }

  store.watchLive((l, meta) => {
    live = l || { active: false };
    loadErr = null;
    // Clock offset from the server time on the live doc (fresh changes only, not the first read).
    const st = ms(live.updatedAt);
    if (!firstLive && meta && !meta.pending && !meta.fromCache && st && st !== lastStamp) clk.add(st, Date.now());
    if (!meta || !meta.pending) lastStamp = st;
    firstLive = false;
    if (!live.active) forgetRuns(null); else if (live.runId) forgetRuns(live.runId);
    resume();
    render();
  }, e => { loadErr = e; render(); });
  signIn();
  render();

  function frame(inner, r, foot) {
    const course = live && live.active && live.course ? `<small>${esc(live.course)}</small>` : "";
    return (DEMO ? `<div class="demo-bar">Demo mode: answers stay in this browser. Teacher side: <a href="./?demo#teacher" target="_blank" rel="noopener">open it in a new tab</a>.</div>` : "") +
      `<div class="st"><header class="st-top"><span class="st-brand">Clicker${course}</span><span class="st-me">${r ? esc(r.name) : ""}</span></header>` +
      `<main class="st-main" id="stMain">${inner}</main>` +
      `<footer class="st-foot">${foot && r ? notmeBtn(r) : ""}<span>${esc(TEACHER_NAME)}</span></footer></div>`;
  }
  const notmeBtn = r => `<button class="linkbtn" type="button" data-act="notme">Not ${esc(r.name)}? Join again</button>`;

  function keyFor() {
    if (loadErr) return "err";
    if (!live) return "load";
    if (!live.active) return "none";
    if (authBusy) return "load";
    const r = rec();
    if (!r) {
      if (live.phase === "ended") return "over";
      return authErr ? "auth" : "join:" + live.runId;
    }
    if (live.phase === "lobby" || live.q < 0) return "lobby:" + live.runId;
    return live.phase + ":" + live.runId + ":" + live.q;
  }

  function render(force) {
    const k = keyFor();
    if (k === screen && !force) return;
    const changed = k !== screen;
    if (changed) { flash = ""; notmeArmed = 0; }
    screen = k;
    const r = rec();
    let html = "", foot = true;
    if (k === "err") {
      html = `<div class="card"><h2>Can't reach the clicker</h2><p>Check your internet connection and reload the page.</p>
        <p class="muted" style="font-size:.85rem">${esc(loadErr && loadErr.code === "permission-denied" ? "The clicker isn't switched on yet." : "")}</p>
        <button class="btn" type="button" data-act="reload">Reload</button></div>`;
    } else if (k === "load") {
      html = `<div class="card"><p class="muted">Connecting…</p><div class="waiting"><i></i><i></i><i></i></div></div>`;
    } else if (k === "none") {
      html = `<div class="card"><h2>No quiz right now</h2><p>Keep this page open. It changes by itself when ${esc(TEACHER_NAME)} activates a quiz.</p><div class="waiting" aria-hidden="true"><i></i><i></i><i></i></div></div>`;
    } else if (k === "over") {
      html = `<div class="card"><h2>${esc(live.title)}</h2><p>This quiz has ended. Wait here for the next one.</p></div>`;
    } else if (k === "auth") {
      html = authHtml();
    } else if (k.startsWith("join:")) {
      html = joinHtml();
    } else if (k.startsWith("lobby:")) {
      foot = false;
      html = `<div class="card"><span class="eyebrow">${esc(live.title)}</span><h2>You're in, ${esc(first(r.name))}!</h2>
        <p>Wait for the first question. Keep this page open.</p><div class="waiting" aria-hidden="true"><i></i><i></i><i></i></div>
        ${notmeBtn(r)}</div>`;
    } else if (live.phase === "open" || live.phase === "closed") {
      html = questionHtml(r, live.phase === "closed");
    } else if (live.phase === "revealed") {
      html = revealHtml(r);
    } else if (live.phase === "ended") {
      html = endHtml(r);
    }
    root.innerHTML = frame(html, r, foot);
    updateDials(root, live, clk.now(), timeLeft);
    wire();
    if (changed) announce(sayFor(k, r));
  }

  // What a screen reader hears when the screen changes.
  function sayFor(k, r) {
    if (k === "err") return "Can't reach the clicker.";
    if (k === "none") return "No quiz right now.";
    if (k === "over") return "This quiz has ended.";
    if (k === "auth") return authOff(authErr) ? "The teacher needs to turn on student sign-in." : "Couldn't sign in.";
    if (k.startsWith("lobby:")) return "You're in. Wait for the first question.";
    if (!r || !live) return "";
    if (live.phase === "open") return `Question ${live.q + 1} of ${live.total}. Voting is open.`;
    if (live.phase === "closed") return "Voting closed.";
    if (live.phase === "revealed") {
      const key = (live.keys || {})[live.q] || live.reveal || {};
      const m = autoMark(key, (r.answers || {})[live.q]);
      if (m.status === "right") return `Correct! Plus ${plural(m.points, "point")}.`;
      if (m.status === "wrong") return `Oops! The correct answer is ${key.label || ""}.`;
      if (m.status === "counted") return `Counted. Opinion question, plus ${plural(m.points, "point")}.`;
      if (m.status === "pending") return "Answer saved. It will be graded by hand.";
      return "Missed this one.";
    }
    if (live.phase === "ended") { const s = phoneScore(live.keys || {}, r.answers || {}); return `Quiz over. You got ${fmtPts(s.got)} of ${plural(s.max, "point")}.`; }
    return "";
  }

  function authHtml() {
    const off = authOff(authErr);
    return `<div class="card"><h2>${off ? "Student sign-in is off" : "Can't sign in"}</h2>
      <p>${off ? `The teacher needs to turn on student sign-in. Let ${esc(TEACHER_NAME)} know.` : "Couldn't sign in to the quiz. Check your internet connection and try again."}</p>
      <button class="btn" type="button" data-act="retry">Try again</button></div>`;
  }

  function joinHtml() {
    const me = LS.get("clicker.me") || {};
    return `<form class="card" id="joinForm" novalidate>
      <h2>${esc(live.title || "Join the quiz")}</h2>
      <div class="field"><label for="jName">Your name (first and last)</label>
        <input id="jName" name="name" autocomplete="name" autocapitalize="words" maxlength="60" required value="${esc(me.name || "")}"></div>
      <div class="field"><label for="jId">Student ID</label>
        <input id="jId" name="sid" inputmode="numeric" autocomplete="off" maxlength="20" required></div>
      ${live.needCode ? `<div class="field"><label for="jCode">Room code (on the screen)</label>
        <input id="jCode" name="code" class="code-in" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="4" required></div>` : ""}
      <div class="err" id="jErr" role="alert" ${joinErr ? "" : "hidden"}>${esc(joinErr)}</div>
      <button class="big-btn" type="submit" id="jGo">Join</button>
    </form>`;
  }

  // A long written answer shows its start, with a button to see all of it.
  function longText(s) {
    s = String(s == null ? "" : s);
    if (s.length <= CUT) return esc(s);
    return `<span class="longtext"><span data-lt="short">${esc(s.slice(0, CUT).trimEnd())}…</span><span data-lt="full" hidden>${esc(s)}</span>` +
      ` <button type="button" class="linkbtn" data-act="more" aria-expanded="false">Show all (${s.length.toLocaleString()} characters)</button></span>`;
  }

  function qInfo() {
    const q = live.question || {};
    return { q, n: live.q + 1, of: live.total, p: pts(q) };
  }

  function questionHtml(r, closed) {
    const { q, n, of, p } = qInfo();
    const mine = (r.answers || {})[live.q];
    const dial = !closed && live.timer ? dialHtml("timer", "az-phone") : "";
    const text = live.showText && q.text ? `<p class="qtext">${esc(q.text)}</p>` : `<p class="note" style="text-align:left">Look at the screen for the question.</p>`;
    const head = `<div class="qtop"><div class="qtop-text"><div class="qhead"><span>Question ${n} of ${of} · ${plural(p, "point")}${q.opinion ? " · opinion" : ""}</span></div>${text}</div>${dial}</div>`;
    let body = "";
    if (q.type === "text") {
      if (closed) {
        body = `<div class="card"><p class="muted" style="font-size:.85rem">Your answer</p><p class="qtext">${mine && mine.text ? longText(mine.text) : "<span class='muted'>No answer</span>"}</p></div>`;
      } else {
        body = `<form class="card textans" id="textForm"><div class="field"><label for="tAns">Your answer</label>
          <textarea id="tAns" maxlength="${MAX_TEXT}" autocapitalize="sentences">${esc(mine && mine.text || "")}</textarea><span class="hint" id="tCount" hidden></span></div>
          <button class="big-btn" type="submit" id="tGo">${mine && mine.text ? "Send again" : "Send"}</button></form>`;
      }
    } else {
      const opts = q.options || [];
      const withText = live.showText && opts.some(o => o);
      body = `<div class="tiles${closed ? " locked" : ""}" style="--rows:${Math.max(1, Math.ceil(opts.length / 2))}" role="group" aria-label="Answers">` +
        opts.map((o, i) => `<button type="button" class="tile" data-choice="${i}" aria-pressed="${mine && mine.choice === i ? "true" : "false"}" ${closed ? "disabled" : ""}><b>${LETTERS[i]}</b>${withText && o ? `<small>${esc(o)}</small>` : ""}</button>`).join("") +
        `</div>`;
    }
    const yours = mine ? ` Your answer: <b>${q.type === "text" ? "sent" : LETTERS[mine.choice]}</b>` : " You didn't answer this one.";
    let status = "";
    if (flash) status = `<div class="err">${esc(flash)}</div>`;
    else if (closed) status = `<p class="note">Voting closed.${yours}</p>`;
    else if (timeUp()) status = `<p class="note"><b>Time's up.</b>${yours}</p>`;
    else if (mine && mine.sending) status = `<p class="note">Sending…</p>`;
    else if (mine) status = q.type === "text"
      ? `<p class="note">Sent ✓. You can edit it and send again until voting closes.</p>`
      : `<p class="note">Sent ✓ <b>${LETTERS[mine.choice]}</b>. You can change it until voting closes.</p>`;
    else status = `<p class="note">${q.type === "text" ? "Type your answer and press Send." : "Tap your answer."}</p>`;
    return head + body + `<div id="stStatus">${status}</div>`;
  }

  function soFar(r) {
    const s = phoneScore(live.keys || {}, r.answers || {});
    return `${fmtPts(s.got)} of ${plural(s.max, "point")} so far`;
  }

  // A friendly line under a wrong answer; changes from question to question.
  function cheer(q) {
    const lines = ["You'll get the next one!", "Good try. Keep going!", "Almost there. Stay with it!", "No worries, on to the next one!"];
    return lines[Math.abs(Number(q) || 0) % lines.length];
  }

  function revealHtml(r) {
    const key = (live.keys || {})[live.q] || live.reveal || {};
    const mine = (r.answers || {})[live.q];
    const m = autoMark(key, mine);
    const label = esc(key.label || "");
    const yours = mine ? (key.type === "text" ? `“${longText(mine.text)}”` : LETTERS[mine.choice]) : "";
    let html;
    if (m.status === "right") html = `<div class="screen ok"><div class="ring" aria-hidden="true">✓</div><div class="big">Correct!</div><div class="key">${label}</div><div class="so">+${plural(m.points, "point")} · ${soFar(r)}</div></div>`;
    else if (m.status === "wrong") html = `<div class="screen no"><div class="big">Oops!</div><div class="ans">The correct answer is</div><div class="key">${label}</div><div class="ans soft">You answered ${yours}. ${cheer(live.q)}</div><div class="so">${soFar(r)}</div></div>`;
    else if (m.status === "counted") html = `<div class="screen info"><div class="ring" aria-hidden="true">✓</div><div class="big">Counted</div><div class="ans">Opinion question: every answer gets the points.</div><div class="so">+${plural(m.points, "point")} · ${soFar(r)}</div></div>`;
    else if (m.status === "pending") html = `<div class="screen info"><div class="ring" aria-hidden="true">✎</div><div class="big">Answer saved</div><div class="ans">${esc(TEACHER_NAME)} will grade this one.</div><div class="so">${soFar(r)}</div></div>`;
    else html = `<div class="screen wait"><div class="big">Missed this one</div>${key.opinion ? `<div class="ans">This was an opinion question.</div>` : `<div class="ans">The correct answer is</div><div class="key">${label}</div>`}<div class="ans soft">Be ready for the next one!</div><div class="so">${soFar(r)}</div></div>`;
    const last = live.q + 1 >= live.total;
    const next = live.advance ? `<p class="note" data-cd="advance">${last ? "Final score" : "Next question"} in <b class="cd-n">${clock(timeLeft(live.advance, clk.now()))}</b></p>` : `<p class="note">Wait for the next question.</p>`;
    return `<div class="qhead"><span>Question ${live.q + 1} of ${live.total}</span><span>${plural(pts(key), "point")}</span></div>` + html + next;
  }

  function endHtml(r) {
    const keys = live.keys || {};
    const s = phoneScore(keys, r.answers || {});
    const dots = Object.keys(keys).sort((a, b) => a - b).map(k => {
      const m = autoMark(keys[k], (r.answers || {})[k]);
      return `<i class="${m.status}" title="Question ${Number(k) + 1}">${Number(k) + 1}</i>`;
    }).join("");
    return `<div class="card" style="text-align:center;justify-items:center"><span class="eyebrow">${esc(live.title)}</span>
      <div class="score-big">${fmtPts(s.got)} / ${fmtPts(s.max)}</div><p>points. Nice work, ${esc(first(r.name))}. Your answers are saved.</p>
      ${s.pending ? `<p class="muted" style="font-size:.9rem">Up to ${plural(s.pending, "more point")} once ${esc(TEACHER_NAME)} grades your written answers.</p>` : ""}
      <div class="dotsq">${dots}</div><p class="muted" style="font-size:.85rem">You can close this page.</p></div>`;
  }

  function setStatus() {
    const el = document.getElementById("stStatus");
    const r = rec();
    if (!el || !r) return;
    const tmp = document.createElement("div");
    tmp.innerHTML = questionHtml(r, live.phase === "closed");
    const s = tmp.querySelector("#stStatus");
    if (s) el.innerHTML = s.innerHTML;
    const mine = (r.answers || {})[live.q];
    document.querySelectorAll(".tile[data-choice]").forEach(b => {
      b.setAttribute("aria-pressed", mine && mine.choice === Number(b.dataset.choice) ? "true" : "false");
    });
  }

  async function send(payload) {
    const runId = live.runId, q = live.q;
    const r = rec();
    if (!r) return;
    const before = (r.answers || {})[q];
    r.answers = { ...(r.answers || {}), [q]: { ...payload, sending: true } };
    saveRec(r);
    flash = "";
    setStatus();
    const load = () => LS.get(recKey(runId)) || mem[runId] || r;
    const keep = r2 => { mem[runId] = r2; LS.set(recKey(runId), r2); };
    try {
      await store.answer(runId, r.sid, q, payload);
      const r2 = load();
      if (r2.answers && r2.answers[q]) delete r2.answers[q].sending;
      keep(r2);
      if (live.runId === runId && live.q === q) announce(payload.text != null ? "Sent. You can edit it and send again until voting closes." : `Sent: ${LETTERS[payload.choice]}. You can change it until voting closes.`);
    } catch (e) {
      const r2 = load();
      r2.answers = { ...(r2.answers || {}) };
      if (before && !before.sending) r2.answers[q] = before; else delete r2.answers[q];
      keep(r2);
      flash = e && e.code === "permission-denied" ? "Voting closed before your answer arrived." : "Your answer didn't go through. Check your connection and tap again.";
      announce(flash);
    }
    if (live.runId === runId && live.q === q && (live.phase === "open" || live.phase === "closed")) setStatus();
    else render(true);
  }

  // After a reload, an answer still marked "sending" was never confirmed by the server.
  // Send it again while its question is open; otherwise drop it so the phone doesn't count it.
  function resume() {
    if (resumed || !live || !live.active || !uid) return;
    resumed = true;
    const r = rec();
    if (!r || !r.answers) return;
    let again = null;
    for (const k of Object.keys(r.answers)) {
      const a = r.answers[k];
      if (!a || !a.sending) continue;
      if (live.phase === "open" && Number(k) === live.q) { const { sending, ...p } = a; again = p; }
      delete r.answers[k];
    }
    saveRec(r);
    if (again) send(again);
  }

  // Time is up a couple of seconds after the deadline, by this device's estimate of server time.
  function timeUp() {
    if (!live || live.phase !== "open" || !live.timer || live.timer.paused) return false;
    return clk.now() - Number(live.timer.endsAt) > GRACE;
  }
  setInterval(() => {
    if (!live || !live.active) return;
    const now = clk.now();
    root.querySelectorAll("[data-cd]").forEach(el => {
      const t = live[el.dataset.cd];
      if (!t) return;
      const left = timeLeft(t, now);
      const n = el.querySelector(".cd-n") || el;
      if (n.classList.contains("cd-n")) n.textContent = clock(left);
      el.classList.toggle("low", left <= 5000 && !t.paused);
      el.classList.toggle("paused", !!t.paused);
    });
    updateDials(root, live, now, timeLeft);
    const up = timeUp();
    if (up !== wasUp) {
      wasUp = up;
      root.querySelectorAll(".tile[data-choice]").forEach(b => { b.disabled = up; });
      const tiles = root.querySelector(".tiles");
      if (tiles) tiles.classList.toggle("locked", up);
      const tf = document.getElementById("textForm");
      if (tf) tf.querySelectorAll("textarea, button").forEach(x => { x.disabled = up; });
      if (rec() && live.phase === "open") { setStatus(); if (up) announce("Time's up."); }
    }
  }, 250);

  // "Join again": forget this tab's student and sign in afresh (a new uid).
  async function joinAgain() {
    if (!live) return;
    const runId = live.runId;
    delete mem[runId]; LS.del(recKey(runId)); LS.del("clicker.me");
    uid = null; joinErr = ""; flash = "";
    authBusy = true;
    render(true);
    try { await store.studentSignOut(); } catch (e) { /* ignore */ }
    signIn();
  }

  function wire() {
    wasUp = false;
    root.querySelectorAll("[data-act=reload]").forEach(b => b.addEventListener("click", () => location.reload()));
    root.querySelectorAll("[data-act=retry]").forEach(b => b.addEventListener("click", () => { signIn(); render(); }));
    root.querySelectorAll("[data-act=more]").forEach(b => b.addEventListener("click", () => {
      const box = b.closest(".longtext"), full = box.querySelector("[data-lt=full]");
      const open = b.getAttribute("aria-expanded") !== "true";
      box.querySelector("[data-lt=short]").hidden = open;
      full.hidden = !open;
      b.setAttribute("aria-expanded", open ? "true" : "false");
      b.textContent = open ? "Show less" : "Show all (" + full.textContent.length.toLocaleString() + " characters)";
    }));
    // With answers already given, "Join again" asks for a second tap first.
    root.querySelectorAll("[data-act=notme]").forEach(b => b.addEventListener("click", () => {
      const r = rec();
      const gave = r && Object.keys(r.answers || {}).length > 0;
      if (gave && Date.now() - notmeArmed > 5000) {
        notmeArmed = Date.now();
        const was = b.textContent;
        b.textContent = "Tap again to leave and join as someone else";
        announce(b.textContent);
        setTimeout(() => { if (b.isConnected && Date.now() - notmeArmed >= 5000) b.textContent = was; }, 5100);
        return;
      }
      joinAgain();
    }));
    const jf = document.getElementById("joinForm");
    if (jf) {
      const codeIn = document.getElementById("jCode");
      if (codeIn) codeIn.addEventListener("input", () => { codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z]/g, ""); });
      jf.addEventListener("submit", async e => {
        e.preventDefault();
        if (busy) return;
        const name = document.getElementById("jName").value.trim().replace(/\s+/g, " ");
        const studentId = document.getElementById("jId").value.trim();
        const code = codeIn ? codeIn.value.trim().toUpperCase() : "";
        const errEl = document.getElementById("jErr");
        const sayErr = m => { joinErr = m; errEl.textContent = m; errEl.hidden = !m; };
        if (name.length < 2) return sayErr("Type your first and last name.");
        if (!studentId) return sayErr("Type your student ID.");
        if (live.needCode && code.length !== 4) return sayErr("Type the 4-letter room code from the screen.");
        if (!uid) return sayErr("Still connecting. Try again in a moment.");
        busy = true;
        const btn = document.getElementById("jGo");
        btn.disabled = true; btn.textContent = "Joining…";
        const me = uid;
        const data = { name, studentId, device: device() };
        if (live.needCode) data.code = code;
        try {
          await store.join(live.runId, me, data);
          LS.set("clicker.me", { name });
          saveRec({ sid: me, name, studentId, answers: {} });
          joinErr = "";
          busy = false;
          render(true);
        } catch (err) {
          busy = false;
          btn.disabled = false; btn.textContent = "Join";
          if (err && err.code === "permission-denied") sayErr(live.needCode ? "That code doesn't match the one on the screen. Check it and try again." : "Couldn't join. The quiz may have just been turned off.");
          else sayErr("Couldn't join. Check your connection and try again.");
        }
      });
    }
    root.querySelectorAll(".tile[data-choice]").forEach(b => b.addEventListener("click", () => {
      const r = rec();
      if (!r || live.phase !== "open" || timeUp()) return;
      const i = Number(b.dataset.choice);
      const mine = (r.answers || {})[live.q];
      if (mine && mine.choice === i && !mine.sending) return;
      send({ choice: i });
    }));
    const tf = document.getElementById("textForm");
    const ta = document.getElementById("tAns"), tc = document.getElementById("tCount");
    // Show a counter only when a long answer gets close to the limit.
    if (ta && tc) ta.addEventListener("input", () => {
      const n = ta.value.length;
      tc.hidden = n < MAX_TEXT - 2000;
      tc.textContent = n.toLocaleString() + " of " + MAX_TEXT.toLocaleString() + " characters";
    });
    if (tf) tf.addEventListener("submit", e => {
      e.preventDefault();
      if (timeUp()) return;
      const t = document.getElementById("tAns").value.trim().slice(0, MAX_TEXT);
      if (!t) { flash = "Type an answer first."; setStatus(); announce(flash); return; }
      send({ text: t }).then(() => { const b = document.getElementById("tGo"); if (b) b.textContent = "Send again"; });
    });
  }
}
