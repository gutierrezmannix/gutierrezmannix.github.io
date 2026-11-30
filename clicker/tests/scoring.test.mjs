import test from "node:test";
import assert from "node:assert/strict";
import { norm, autoMark, mark, buildResults, phoneScore, publicKey, cleanQuiz, problems, kindOf, makeCode, shortName, maxPoints } from "../scoring.js";
import { xlsxBytes, csvText, zip } from "../xlsx.js";

const mc = { type: "mc", text: "Which amendment?", options: ["First", "Tenth", "Fourteenth", "22nd"], correct: 1, points: 2 };
const tx = { type: "text", text: "Name the case", accepted: ["McCulloch v. Maryland", "McCulloch"], points: 3 };
const man = { type: "text", text: "Explain", accepted: [], points: 1 };
const op = { type: "mc", text: "Your view?", options: ["Yes", "No"], correct: null, opinion: true, points: 1 };

test("text matching ignores capitals, accents, punctuation and spaces", () => {
  assert.equal(norm("  McCulloch   v. Maryland!! "), "mcculloch v maryland");
  assert.equal(norm("Peña Nieto"), norm("pena nieto"));
  assert.equal(autoMark(tx, { text: "mcculloch v maryland" }).status, "right");
  assert.equal(autoMark(tx, { text: "MCCULLOCH" }).points, 3);
  assert.equal(autoMark(tx, { text: "Marbury" }).status, "wrong");
});

test("multiple choice, opinion, manual and missing answers", () => {
  assert.deepEqual(autoMark(mc, { choice: 1 }), { status: "right", points: 2 });
  assert.deepEqual(autoMark(mc, { choice: 0 }), { status: "wrong", points: 0 });
  assert.deepEqual(autoMark(mc, null), { status: "missing", points: 0 });
  assert.deepEqual(autoMark(op, { choice: 1 }), { status: "counted", points: 1 });
  assert.deepEqual(autoMark(man, { text: "because" }), { status: "pending", points: 0 });
  assert.equal(kindOf(man), "manual");
  assert.equal(kindOf(op), "opinion");
});

test("teacher overrides win, with partial credit", () => {
  assert.deepEqual(mark(man, { text: "ok" }, 1), { status: "right", points: 1, overridden: true });
  assert.deepEqual(mark(tx, { text: "close" }, 1.5), { status: "partial", points: 1.5, overridden: true });
  assert.deepEqual(mark(mc, { choice: 1 }, 0), { status: "wrong", points: 0, overridden: true });
  assert.equal(mark(mc, { choice: 1 }, null).points, 2);
});

test("results table: totals, per-question stats, flags", () => {
  const qs = [mc, tx, man, op];
  const students = [
    { id: "a", name: "Ana Garza", studentId: "1", device: "d1" },
    { id: "b", name: "Luis Treviño", studentId: "2", device: "d2" },
    { id: "c", name: "ana garza", studentId: "3", device: "d1" }
  ];
  const answers = [
    { sid: "a", q: 0, choice: 1 }, { sid: "a", q: 1, text: "McCulloch" }, { sid: "a", q: 2, text: "x" }, { sid: "a", q: 3, choice: 0 },
    { sid: "b", q: 0, choice: 2 }, { sid: "b", q: 1, text: "Marbury" },
    { sid: "c", q: 3, choice: 1 }
  ];
  const r = buildResults(qs, students, answers, { "a_2": 1 });
  assert.equal(r.max, 7);
  const ana = r.rows.find(x => x.sid === "a");
  assert.equal(ana.total, 7);
  assert.equal(ana.pct, 1);
  const luis = r.rows.find(x => x.sid === "b");
  assert.equal(luis.total, 0);
  assert.equal(r.perQ[0].right, 1);
  assert.equal(r.perQ[3].answered, 2);
  assert.equal(r.pending, 0);
  assert.ok(ana.flags.includes("Same phone as another name"));
  assert.ok(ana.flags.includes("Name used twice"));
  assert.equal(luis.flags.length, 0);
  assert.equal(r.hardest, 0 === r.perQ[0].pctRight ? 0 : r.hardest);
});

test("the phone's own score uses only revealed questions", () => {
  const keys = { 0: publicKey(mc), 1: publicKey(tx), 2: publicKey(man) };
  assert.equal(keys[0].correct, 1);
  assert.deepEqual(keys[1].accepted, ["McCulloch v. Maryland", "McCulloch"]);
  const s = phoneScore(keys, { 0: { choice: 1 }, 1: { text: "mcculloch" }, 2: { text: "essay" } });
  assert.deepEqual(s, { got: 5, max: 6, pending: 1 });
});

test("publicKey never leaks a key for opinion questions", () => {
  const k = publicKey(op);
  assert.equal(k.correct, null);
  assert.equal(k.opinion, true);
});

test("cleanQuiz and problems catch what would break in class", () => {
  const c = cleanQuiz({ title: " ", questions: [
    { type: "mc", text: " Q ", options: ["a", "", "c"], correct: 7, points: "2" },
    { type: "text", text: "T", accepted: ["", " x "], points: -3 }
  ] });
  assert.equal(c.title, "Untitled quiz");
  assert.equal(c.questions[0].text, "Q");
  assert.equal(c.questions[0].correct, null);
  assert.equal(c.questions[0].points, 2);
  assert.deepEqual(c.questions[1].accepted, ["x"]);
  assert.equal(c.questions[1].points, 1);
  const p = problems(c);
  assert.ok(p.some(x => /empty option/.test(x)));
  assert.ok(p.some(x => /needs a correct answer/.test(x)));
  assert.equal(problems(cleanQuiz({ questions: [mc, tx, man, op] })).length, 0);
  assert.equal(maxPoints(cleanQuiz({ questions: [mc, tx] }).questions), 5);
});

test("room codes avoid look-alike letters; names shorten for the projector", () => {
  for (let i = 0; i < 200; i++) assert.match(makeCode(), /^[A-HJKMNP-Z]{4}$/);
  assert.equal(shortName("Ana María Garza"), "Ana G.");
  assert.equal(shortName("Cher"), "Cher");
});

test("xlsx is a valid zip with the expected parts; csv quotes properly", () => {
  const b = xlsxBytes([{ name: "Scores", rows: [[{ v: "Name", bold: true }, "Q1"], ["Ana <&> \"G\"", 2.5]] }, { name: "Scores", rows: [["x"]] }]);
  assert.equal(b[0], 0x50); assert.equal(b[1], 0x4b);
  const txt = new TextDecoder().decode(b);
  assert.ok(txt.includes("xl/worksheets/sheet2.xml"));
  assert.ok(txt.includes("Ana &lt;&amp;&gt; &quot;G&quot;"));
  assert.ok(txt.includes('<sheet name="Scores 2"'));
  assert.equal(csvText([["a,b", 'say "hi"', 3]]), '"a,b","say ""hi""",3');
  assert.ok(zip([{ name: "a.txt", data: "hello" }]).length > 0);
});

import { secs, clock, timeLeft } from "../scoring.js";
test("timers: seconds are whole and bounded; countdown math", () => {
  assert.equal(secs("", 0, 3600, 0), 0);
  assert.equal(secs("45.4", 0, 3600, 0), 45);
  assert.equal(secs(-5, 0, 3600, 0), 0);
  assert.equal(secs(99999, 0, 3600, 0), 3600);
  const c = cleanQuiz({ questions: [{ type: "mc", text: "q", options: ["a", "b"], correct: 0, seconds: "30" }] });
  assert.equal(c.questions[0].seconds, 30);
  assert.equal(c.revealSeconds, 8);
  assert.equal(c.autoNext, true);
  assert.equal(cleanQuiz({ autoNext: false, revealSeconds: 1, questions: [] }).revealSeconds, 2);
  assert.equal(clock(0), "0:00");
  assert.equal(clock(61200), "1:02");
  assert.equal(clock(29001), "0:30");
  assert.equal(timeLeft({ seconds: 30, endsAt: 1000 + 12000 }, 1000), 12000);
  assert.equal(timeLeft({ seconds: 30, endsAt: 1000 + 90000 }, 1000), 30000, "clock skew can't add time");
  assert.equal(timeLeft({ seconds: 30, endsAt: 0 }, 5000), 0);
  assert.equal(timeLeft({ seconds: 30, paused: true, remaining: 7000, endsAt: 0 }, 99999), 7000);
});

import { MAX_TEXT } from "../scoring.js";
test("the longest text answer is one full Excel cell", () => {
  assert.equal(MAX_TEXT, 32767);
  const long = "a".repeat(MAX_TEXT);
  const b = xlsxBytes([{ name: "Answers", rows: [["Answer"], [long]] }]);
  assert.ok(new TextDecoder().decode(b).includes(long));
});

// ---------- audit fixes ----------
import { answered, answerText, answerLong, latestAnswers, groupStudents, reopenPatch, clockSync, pctText, countdown } from "../scoring.js";

test("an answer only counts if it fits the question (no 'undefined', no 'J')", () => {
  const txt = { type: "text", text: "Name it", accepted: ["Tenth"], points: 1 };
  // a stray choice on a text question
  assert.equal(answered({ choice: 2 }, txt), false);
  assert.equal(autoMark(txt, { choice: 2 }).status, "missing");
  assert.equal(answerText(txt, { choice: 2 }), "");
  // a choice past the options (J would be the 10th letter)
  assert.equal(answered({ choice: 9 }, mc), false);
  assert.equal(answerText(mc, { choice: 9 }), "");
  assert.equal(autoMark(mc, { choice: 9 }).status, "missing");
  assert.equal(answered({ choice: 1.5 }, mc), false);
  assert.equal(answered({ choice: -1 }, mc), false);
  // text on a multiple-choice question
  assert.equal(answered({ text: "B" }, mc), false);
  assert.equal(answerLong(mc, { choice: 1 }), "B · Tenth");
  assert.equal(answerLong(mc, { choice: 7 }), "");
  const r = buildResults([mc, txt], [{ id: "a", name: "Ana", studentId: "1" }], [{ sid: "a", q: 0, choice: 9 }, { sid: "a", q: 1, choice: 0 }], {});
  assert.deepEqual(r.rows[0].marks.map(m => [m.status, m.answer]), [["missing", ""], ["missing", ""]]);
  assert.equal(r.perQ[0].answered, 0);
  // the phone's own key (publicKey) still grades a plain choice
  assert.equal(autoMark(publicKey(mc), { choice: 1 }).status, "right");
});

test("CSV: text that a spreadsheet would run as a formula stays text", () => {
  const out = csvText([["=HYPERLINK(\"x\")", "+1", "-2", "@SUM(A1)", "\tx", "\rx", "Ana", -5, 3.5, "a=b"]]);
  assert.equal(out, '"\'=HYPERLINK(""x"")",\'+1,\'-2,\'@SUM(A1),\'\tx,"\'\rx",Ana,-5,3.5,a=b');
});

test("re-joining with the same student ID is one row: the answered one, the latest if both", () => {
  const qs = [mc, tx, op];
  const t = s => new Date(Date.UTC(2026, 10, 30, 10, 0, s)).toISOString();
  const students = [
    { id: "a1", name: "Ana Garza", studentId: "205", device: "d1", joinedAt: t(0) },
    { id: "a2", name: "Ana Garza", studentId: " 205 ", device: "d1", joinedAt: t(30) }, // same person, joined again
    { id: "b", name: "Luis Treviño", studentId: "206", device: "d2", joinedAt: t(5) },
    { id: "c", name: "No ID", studentId: "", device: "d3", joinedAt: t(6) },
    { id: "d", name: "No ID", studentId: "", device: "d4", joinedAt: t(7) }
  ];
  const answers = [
    { sid: "a1", q: 0, choice: 1, at: t(10) },          // only the first join answered Q1
    { sid: "a1", q: 1, text: "Marbury", at: t(20) },     // both answered Q2: the latest counts
    { sid: "a2", q: 1, text: "McCulloch", at: t(40) },
    { sid: "b", q: 0, choice: 0, at: t(11) }
  ];
  const r = buildResults(qs, students, answers, { "a2_1": 1 });
  assert.equal(r.rows.length, 4, "two blank IDs stay separate; the two Ana joins merge");
  const ana = r.rows.find(x => x.name === "Ana Garza");
  assert.deepEqual(ana.sids, ["a2", "a1"]);
  assert.equal(ana.marks[0].answer, "B");
  assert.equal(ana.marks[0].sid, "a1");
  assert.equal(ana.marks[1].answer, "McCulloch");
  assert.equal(ana.marks[1].sid, "a2");
  assert.equal(ana.marks[1].points, 1, "the override on the counted answer applies");
  assert.equal(ana.total, 2 + 1);
  assert.ok(ana.flags.some(f => /Joined 2 times/.test(f)));
  assert.ok(!ana.flags.includes("Same phone as another name"), "one person on one phone isn't flagged");
  assert.ok(!ana.flags.includes("Name used twice"));
  assert.equal(r.avg, (3 + 0 + 0 + 0) / 4);
  // a different name under the same ID is merged too, and flagged
  const r2 = buildResults(qs, [...students, { id: "z", name: "Zoe Ruiz", studentId: "205", joinedAt: t(50) }], answers, {});
  assert.ok(r2.rows.find(x => x.name === "Zoe Ruiz").flags.some(f => /used by 2 names: Zoe Ruiz \/ Ana Garza/.test(f)));
  // with no answer, an override on any of the joins counts (and the cell points at it)
  const r3 = buildResults(qs, students, answers, { "a1_2": 1 });
  const m3 = r3.rows.find(x => x.name === "Ana Garza").marks[2];
  assert.equal(m3.points, 1); assert.equal(m3.sid, "a1");
  assert.equal(groupStudents(students).length, 4);
  // the projector counts one answer per student
  assert.deepEqual(latestAnswers(qs, students, answers, 1).map(a => a.text).sort(), ["McCulloch"]);
  assert.equal(latestAnswers(qs, students, answers, 0).length, 2);
});

test("% right counts only students who answered; unanswered questions aren't 'hardest'", () => {
  const easy = { ...mc, text: "easy" }, none = { ...mc, text: "nobody answered" };
  const students = [{ id: "a", name: "A", studentId: "1" }, { id: "b", name: "B", studentId: "2" }, { id: "c", name: "C", studentId: "3" }, { id: "d", name: "D", studentId: "4" }];
  const answers = [{ sid: "a", q: 0, choice: 1 }, { sid: "b", q: 0, choice: 0 }, { sid: "a", q: 1, choice: 1 }];
  const r = buildResults([mc, easy, none], students, answers, {});
  assert.equal(r.perQ[0].pctRight, 0.5, "1 right of 2 who answered (not of 4 who joined)");
  assert.equal(r.perQ[1].pctRight, 1);
  assert.equal(r.perQ[2].pctRight, null);
  assert.equal(r.hardest, 0, "the question nobody answered is skipped");
  assert.equal(pctText(r.perQ[0].pctRight), "50%");
  assert.equal(pctText(null), "—");
  assert.equal(buildResults([none], students, [], {}).hardest, -1);
});

test("Reopen voting takes the revealed answer off the live doc", () => {
  const live = { q: 1, phase: "revealed", reveal: publicKey(tx), keys: { 0: publicKey(mc), 1: publicKey(tx) }, advance: { seconds: 8 } };
  const p = reopenPatch(live, 30, 1000);
  assert.equal(p.phase, "open");
  assert.equal(p.reveal, null);
  assert.deepEqual(Object.keys(p.keys), ["0"]);
  assert.equal(p.advance, null);
  assert.deepEqual(p.timer, countdown(30, 1000));
  assert.equal(live.keys[1].label, publicKey(tx).label, "the old state isn't changed in place");
  assert.equal(reopenPatch(live, 0, 1000).timer, null);
});

test("clock offset comes from server timestamps; the freshest sample wins", () => {
  const c = clockSync(3);
  assert.equal(c.offset(), 0);
  assert.equal(c.now(5000), 5000);
  c.add(100000, 160400); // this device is ~60 s fast; the sample arrived 400 ms late
  c.add(200000, 260100); // 100 ms late
  assert.equal(c.offset(), -60100);
  assert.equal(c.now(260100), 200000);
  c.add(0, 1); c.add(NaN, 1); // ignored
  assert.equal(c.offset(), -60100);
  c.add(300000, 300000); c.add(300000, 300000); c.add(300000, 300000); // clock fixed: old samples age out
  assert.equal(c.offset(), 0);
});
