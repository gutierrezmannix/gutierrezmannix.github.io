// Scoring rules shared by the teacher page and the student phones.
// Pure functions only, so they can be tested with node.

export const LETTERS = "ABCDEFGHIJ";

// Longest text answer: the most characters one Excel cell can hold, so a
// written answer always fits whole in the downloaded spreadsheet.
export const MAX_TEXT = 32767;

// Text answers are compared after this cleanup: no capitals, no accents,
// no punctuation, single spaces. "Tenth  Amendment!" == "tenth amendment".
export function norm(s) {
  return String(s == null ? "" : s)
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function acceptedList(q) {
  return (q.accepted || []).map(a => String(a).trim()).filter(a => norm(a));
}

// How a question is graded: "key" (automatic), "opinion" (any answer earns
// the points) or "manual" (text question with no accepted answers).
export function kindOf(q) {
  if (q.opinion) return "opinion";
  if (q.type === "text" && !acceptedList(q).length) return "manual";
  return "key";
}

export function pts(q) {
  const p = Number(q && q.points);
  return Number.isFinite(p) && p >= 0 ? p : 1;
}

// Is this a real answer to question q? A choice counts only on a multiple-choice
// question and only among its options; text only on a text question. Anything else
// (a stray or out-of-range value) is treated as no answer.
export function answered(ans, q) {
  if (!ans) return false;
  const type = q && q.type;
  if (type !== "text" && ans.choice != null && ans.choice !== "") {
    const c = Number(ans.choice);
    if (!Number.isInteger(c) || c < 0 || c >= LETTERS.length) return false;
    if (q && Array.isArray(q.options) && c >= q.options.length) return false;
    return true;
  }
  if (type === "mc") return false;
  return typeof ans.text === "string" && ans.text.trim() !== "";
}

// status: right | wrong | missing | counted (opinion) | pending (needs hand grading)
export function autoMark(q, ans) {
  const full = pts(q);
  if (!answered(ans, q)) return { status: "missing", points: 0 };
  if (q.opinion) return { status: "counted", points: full };
  if (q.type === "text") {
    const acc = acceptedList(q).map(norm);
    if (!acc.length) return { status: "pending", points: 0 };
    return acc.includes(norm(ans.text)) ? { status: "right", points: full } : { status: "wrong", points: 0 };
  }
  return Number(ans.choice) === Number(q.correct) ? { status: "right", points: full } : { status: "wrong", points: 0 };
}

// A teacher override is a number of points for one student on one question.
export function mark(q, ans, override) {
  const a = autoMark(q, ans);
  if (override == null || override === "") return a;
  const p = Number(override);
  const full = pts(q);
  const status = p >= full && full > 0 ? "right" : p > 0 ? "partial" : "wrong";
  return { status, points: p, overridden: true };
}

export function maxPoints(questions) {
  return (questions || []).reduce((s, q) => s + pts(q), 0);
}

export function fmtPts(n) {
  const r = Math.round(Number(n) * 100) / 100;
  return Number.isInteger(r) ? String(r) : String(r);
}

// What the class sees as the right answer after Reveal.
export function keyText(q) {
  const k = kindOf(q);
  if (k === "opinion") return "Opinion (no right answer)";
  if (q.type === "text") return k === "manual" ? "Graded by hand" : acceptedList(q).join(" / ");
  const i = Number(q.correct);
  return LETTERS[i] + " · " + ((q.options || [])[i] || "");
}

export function answerText(q, ans) {
  if (!answered(ans, q)) return "";
  if (q.type === "text") return String(ans.text);
  return LETTERS[Number(ans.choice)];
}

// The answer in words for the teacher: "B · Tenth Amendment" or the text.
export function answerLong(q, ans) {
  if (!answered(ans, q)) return "";
  if (q.type === "text") return String(ans.text);
  const c = Number(ans.choice);
  const o = (q.options || [])[c];
  return LETTERS[c] + (o ? " · " + o : "");
}

export function nameKey(s) { return norm(s); }

// Milliseconds from a Firestore Timestamp, Date, ISO string or number (0 if unknown).
export function ms(ts) {
  if (ts == null || ts === "") return 0;
  if (typeof ts === "number") return ts;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.seconds === "number") return ts.seconds * 1000 + Math.floor((Number(ts.nanoseconds) || 0) / 1e6);
  const d = Date.parse(ts);
  return Number.isFinite(d) ? d : 0;
}

// A student ID compared loosely: no spaces, no capitals. Blank IDs never match.
export function idKey(studentId) {
  return String(studentId == null ? "" : studentId).trim().toLowerCase().replace(/\s+/g, "");
}

// One group per person: phones that joined with the same student ID are the
// same student (for example after "Join again" or a closed tab). Newest join first.
export function groupStudents(students) {
  const map = new Map(), out = [];
  for (const s of students || []) {
    const k = idKey(s.studentId);
    const key = k ? "id:" + k : "doc:" + s.id;
    let g = map.get(key);
    if (!g) { g = { key, members: [] }; map.set(key, g); out.push(g); }
    g.members.push(s);
  }
  out.forEach(g => g.members.sort((a, b) => ms(b.joinedAt) - ms(a.joinedAt)));
  return out;
}

function answersBySid(answers) {
  const bySid = {};
  for (const a of answers || []) if (a && a.sid != null) (bySid[a.sid] ||= {})[a.q] = a;
  return bySid;
}

// One answer per student per question: the one they gave, or the latest if they
// answered from two joins. `sid` is the join that answer (and any override) belongs to.
function pickAnswer(q, i, g, bySid, overrides) {
  let ans = null, sid = null;
  for (const s of g.members) {
    const a = (bySid[s.id] || {})[i];
    if (!answered(a, q)) continue;
    if (!ans || ms(a.at) > ms(ans.at)) { ans = a; sid = s.id; }
  }
  const set = v => v != null && v !== "";
  let ov = sid ? overrides[sid + "_" + i] : undefined;
  if (!sid) {
    sid = g.members[0].id;
    for (const s of g.members) if (set(overrides[s.id + "_" + i])) { ov = overrides[s.id + "_" + i]; sid = s.id; break; }
  }
  return { ans, sid, ov };
}

// The answers counted for question i (one per student), e.g. for the projector.
export function latestAnswers(questions, students, answers, i) {
  const q = (questions || [])[i];
  if (!q) return [];
  const bySid = answersBySid(answers);
  return groupStudents(students).map(g => pickAnswer(q, i, g, bySid, {}).ans).filter(Boolean);
}

export function countStudents(students) { return groupStudents(students).length; }

// Build the results table for one run.
// students: [{id, name, studentId, device, joinedAt}]
// answers:  [{sid, q, choice?, text?, at}]
// overrides: {"<sid>_<q>": points}
// Joins that share a student ID become one row. "% right" counts only students who answered.
export function buildResults(questions, students, answers, overrides) {
  questions = questions || [];
  overrides = overrides || {};
  const bySid = answersBySid(answers);
  const groups = groupStudents(students);
  const devGroups = {}, nameGroups = {};
  groups.forEach((g, gi) => {
    for (const s of g.members) if (s.device) (devGroups[s.device] ||= new Set()).add(gi);
    const nk = nameKey(g.members[0].name);
    (nameGroups[nk] ||= new Set()).add(gi);
  });
  const max = maxPoints(questions);
  const rows = groups.map(g => {
    const top = g.members[0];
    const marks = questions.map((q, i) => {
      const { ans, sid, ov } = pickAnswer(q, i, g, bySid, overrides);
      const m = mark(q, ans, ov);
      return { ...m, answer: answerText(q, ans), at: ans ? ans.at : null, sid, answered: !!ans };
    });
    const total = marks.reduce((t, m) => t + m.points, 0);
    const flags = [];
    if (g.members.some(s => s.device && devGroups[s.device].size > 1)) flags.push("Same phone as another name");
    if (nameGroups[nameKey(top.name)].size > 1) flags.push("Name used twice");
    if (g.members.length > 1) {
      const names = [...new Map(g.members.map(s => [nameKey(s.name), String(s.name || "").trim()])).values()];
      flags.push(names.length > 1
        ? `Student ID used by ${names.length} names: ${names.join(" / ")} (rows merged)`
        : `Joined ${g.members.length} times (rows merged)`);
    }
    const first = g.members.reduce((a, s) => (ms(s.joinedAt) < ms(a.joinedAt) ? s : a), top);
    return {
      sid: top.id, sids: g.members.map(s => s.id), name: top.name, studentId: top.studentId || "", joinedAt: first.joinedAt,
      marks, total, pct: max > 0 ? total / max : 0,
      answeredCount: marks.filter(m => m.answered).length, flags
    };
  }).sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { sensitivity: "base" }));
  const perQ = questions.map((q, i) => {
    const n = rows.length;
    const ans = rows.filter(r => r.marks[i].answered).length;
    const right = rows.filter(r => r.marks[i].answered && r.marks[i].status === "right").length;
    const pending = rows.filter(r => r.marks[i].status === "pending").length;
    return { answered: ans, right, pending, n, pctRight: ans ? right / ans : null, kind: kindOf(q) };
  });
  const avg = rows.length ? rows.reduce((t, r) => t + r.total, 0) / rows.length : 0;
  // Hardest: lowest share right among those who answered; a question nobody answered is skipped.
  let hardest = -1;
  perQ.forEach((p, i) => {
    if (p.kind !== "key" || !p.answered) return;
    if (hardest < 0 || p.pctRight < perQ[hardest].pctRight) hardest = i;
  });
  return { rows, perQ, max, avg, hardest, pending: perQ.reduce((t, p) => t + p.pending, 0) };
}

// "40%" of those who answered, or "—" when nobody answered.
export function pctText(p) {
  return p == null ? "—" : Math.round(p * 100) + "%";
}

// The answer key that goes to the phones when the teacher presses Reveal.
export function publicKey(q) {
  return {
    type: q.type, points: pts(q), opinion: !!q.opinion,
    correct: q.type === "mc" && !q.opinion ? Number(q.correct) : null,
    accepted: q.type === "text" && !q.opinion ? acceptedList(q) : [],
    label: keyText(q)
  };
}

// Score a phone can work out by itself from the revealed keys.
export function phoneScore(keys, myAnswers) {
  let got = 0, max = 0, pending = 0;
  for (const k of Object.keys(keys || {})) {
    const key = keys[k];
    max += pts(key);
    const m = autoMark(key, (myAnswers || {})[k]);
    if (m.status === "pending") pending += pts(key);
    got += m.points;
  }
  return { got, max, pending };
}

export function makeCode(rand = Math.random) {
  const A = "ABCDEFGHJKMNPQRSTUVWXYZ"; // no I, L, O
  let s = "";
  for (let i = 0; i < 4; i++) s += A[Math.floor(rand() * A.length)];
  return s;
}

export function randomId(n = 20, rand = Math.random) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let s = "";
  if (typeof crypto !== "undefined" && crypto.getRandomValues && rand === Math.random) {
    const b = new Uint8Array(n);
    crypto.getRandomValues(b);
    for (let i = 0; i < n; i++) s += A[b[i] % A.length];
    return s;
  }
  for (let i = 0; i < n; i++) s += A[Math.floor(rand() * A.length)];
  return s;
}

export function shortName(name) {
  const p = String(name || "").trim().split(/\s+/);
  if (p.length < 2) return p[0] || "";
  return p[0] + " " + p[p.length - 1][0] + ".";
}

// Whole seconds between lo and hi; blank or invalid gives the default.
export function secs(v, lo, hi, dflt) {
  if (v === "" || v == null) return dflt;
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return dflt;
  return Math.min(hi, Math.max(lo, n));
}

export function clock(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
}

// A countdown of `sec` seconds starting at `now` (server time); 0 seconds = no timer.
export function countdown(sec, now) {
  return sec > 0 ? { seconds: sec, endsAt: now + sec * 1000, paused: false, remaining: sec * 1000 } : null;
}

// "Reopen voting" on the current question: voting opens again and the revealed
// answer comes off the public live doc, so phones can't read it and switch.
export function reopenPatch(live, seconds, now) {
  const keys = { ...((live && live.keys) || {}) };
  delete keys[live.q];
  return { phase: "open", reveal: null, keys, timer: countdown(seconds, now), advance: null };
}

// How far this device's clock is from the server's, from server timestamps on the
// live doc. A sample arrives a little after the server wrote it, so the largest of
// the recent samples is the best estimate. now() is this device's guess of server time.
export function clockSync(keep = 6) {
  const s = [];
  const offset = () => (s.length ? Math.max(...s) : 0);
  return {
    add(serverMs, localMs) {
      if (!Number.isFinite(serverMs) || serverMs <= 0 || !Number.isFinite(localMs)) return;
      s.push(serverMs - localMs);
      if (s.length > keep) s.shift();
    },
    offset,
    now: (local = Date.now()) => local + offset()
  };
}

// Time left on a countdown {seconds, endsAt, paused, remaining}.
export function timeLeft(t, now) {
  if (!t) return null;
  const full = Math.max(0, Number(t.seconds) || 0) * 1000;
  const left = t.paused ? Number(t.remaining) || 0 : Number(t.endsAt) - now;
  return Math.max(0, Math.min(full || left, left));
}

// Make a quiz safe to store: trims text, clamps options, fixes points.
export function cleanQuiz(q) {
  const questions = (q.questions || []).map(x => {
    const type = x.type === "text" ? "text" : "mc";
    const out = { id: x.id || randomId(8), type, text: String(x.text || "").trim(), points: pts(x), opinion: !!x.opinion, seconds: secs(x.seconds, 0, 3600, 0) };
    if (type === "mc") {
      out.options = (x.options || []).map(o => String(o || "").trim()).slice(0, 6);
      while (out.options.length < 2) out.options.push("");
      const c = Number(x.correct);
      out.correct = Number.isInteger(c) && c >= 0 && c < out.options.length ? c : null;
    } else {
      out.accepted = acceptedList(x);
    }
    return out;
  });
  return {
    title: String(q.title || "").trim() || "Untitled quiz",
    course: String(q.course || "").trim(),
    needCode: q.needCode !== false,
    showText: q.showText !== false,
    autoNext: q.autoNext !== false,
    revealSeconds: secs(q.revealSeconds, 2, 300, 8),
    questions
  };
}

// Problems that would stop a quiz from working in class.
export function problems(quiz) {
  const out = [];
  if (!quiz.questions.length) out.push("Add at least one question.");
  quiz.questions.forEach((q, i) => {
    const n = "Question " + (i + 1);
    if (!q.text) out.push(n + " has no text.");
    if (q.type === "mc") {
      if (q.options.some(o => !o)) out.push(n + " has an empty option.");
      if (!q.opinion && q.correct == null) out.push(n + " needs a correct answer (or mark it as an opinion question).");
    }
  });
  return out;
}
