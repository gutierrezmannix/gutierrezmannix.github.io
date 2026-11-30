// The demo store (?demo) must refuse what firestore.rules refuses, so the demo behaves
// like the real thing. Runs in node with tiny stand-ins for the browser's storage.
import test from "node:test";
import assert from "node:assert/strict";

const box = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear() }; };
globalThis.localStorage = box();
globalThis.sessionStorage = box();
const { demoStore } = await import("../store.js");
const { MAX_TEXT } = await import("../scoring.js");

const denied = p => assert.rejects(p, e => e.code === "permission-denied");

async function setup() {
  localStorage.clear(); sessionStorage.clear();
  const s = demoStore();
  const runId = await s.createRun({ code: "MESA", questions: [] });
  await s.setLive({ active: true, runId, needCode: true, phase: "lobby", q: -1, question: null, keys: {} });
  return { s, runId };
}
const stu = (o = {}) => ({ name: "Ana Garza", studentId: "20500001", code: "MESA", device: "dev1", ...o });

test("demo: students sign in anonymously and join only as themselves", async () => {
  const { s, runId } = await setup();
  const uid = await s.studentSignIn();
  assert.match(uid, /^[A-Za-z0-9]{28}$/);
  assert.equal(await s.studentSignIn(), uid, "same tab, same sign-in");
  await denied(s.join(runId, "SomeoneElseUid0000000000000", stu()));
  await s.join(runId, uid, stu());
  await s.join(runId, uid, stu({ name: "Ana G." })); // joining again rewrites the same student
  await s.studentSignOut();
  const uid2 = await s.studentSignIn();
  assert.notEqual(uid2, uid, "Join again gets a new sign-in");
  await denied(s.join(runId, uid, stu()));
});

test("demo: join checks match the rules", async () => {
  const { s, runId } = await setup();
  const uid = await s.studentSignIn();
  await denied(s.join(runId, uid, stu({ name: "x".repeat(61) })));
  await denied(s.join(runId, uid, stu({ name: "" })));
  await denied(s.join(runId, uid, stu({ studentId: "1".repeat(21) })));
  await denied(s.join(runId, uid, stu({ studentId: "" })));
  await denied(s.join(runId, uid, (({ studentId, ...r }) => r)(stu())));
  await denied(s.join(runId, uid, stu({ score: 100 })));
  await denied(s.join(runId, uid, stu({ code: "NOPE" })));
  await denied(s.join(runId, uid, stu({ code: "MESAS" })));
  await denied(s.join(runId, uid, stu({ device: "d".repeat(41) })));
  await denied(s.join(runId, uid, stu({ name: 42 })));
  await s.setLive({ active: true, runId, needCode: false, phase: "lobby", q: -1 });
  await denied(s.join(runId, uid, stu({ code: { x: 1 } })), "code must be text even when no code is needed");
  await denied(s.join(runId, uid, stu({ code: "x".repeat(5) })));
  await s.join(runId, uid, (({ code, ...r }) => r)(stu()));
  await s.setLive({ active: false });
  await denied(s.join(runId, uid, stu()));
});

test("demo: answers must fit the open question", async () => {
  const { s, runId } = await setup();
  const uid = await s.studentSignIn();
  await s.join(runId, uid, stu());
  const mcQ = { type: "mc", options: ["", "", "", ""] }, txQ = { type: "text" };
  await s.setLive({ active: true, runId, needCode: true, phase: "open", q: 0, question: mcQ, keys: {} });
  await s.answer(runId, uid, 0, { choice: 3 });
  await denied(s.answer(runId, uid, 0, { choice: 4 }));
  await denied(s.answer(runId, uid, 0, { choice: 9 }));
  await denied(s.answer(runId, uid, 0, { choice: -1 }));
  await denied(s.answer(runId, uid, 0, { choice: 1.5 }));
  await denied(s.answer(runId, uid, 0, { choice: "B" }));
  await denied(s.answer(runId, uid, 0, { text: "B" }));
  await denied(s.answer(runId, uid, 0, { choice: 1, text: "B" }));
  await denied(s.answer(runId, uid, 0, { choice: 1, score: 5 }));
  await denied(s.answer(runId, uid, 1, { choice: 1 }), "only the open question");
  await denied(s.answer(runId, "SomeoneElseUid0000000000000", 0, { choice: 1 }), "only as yourself");
  await s.setLive({ active: true, runId, needCode: true, phase: "open", q: 1, question: txQ, keys: {} });
  await s.answer(runId, uid, 1, { text: "x".repeat(MAX_TEXT) });
  await denied(s.answer(runId, uid, 1, { text: "x".repeat(MAX_TEXT + 1) }));
  await denied(s.answer(runId, uid, 1, { text: "" }));
  await denied(s.answer(runId, uid, 1, { choice: 0 }), "no choice on a text question");
  await s.setLive({ active: true, runId, needCode: true, phase: "closed", q: 1, question: txQ, keys: {} });
  await denied(s.answer(runId, uid, 1, { text: "late" }));
});

test("demo: Anonymous sign-in turned off (?demo&noanon) fails like Firebase does", async () => {
  globalThis.location = { search: "?demo&noanon" };
  try {
    const s = demoStore();
    await assert.rejects(s.studentSignIn(), e => e.code === "auth/operation-not-allowed");
  } finally { delete globalThis.location; }
});

test("demo: two tabs grading different cells both keep their points", async () => {
  const { runId } = await setup();
  const tabA = demoStore(), tabB = demoStore();
  await tabA.setOverrides(runId, { "x_0": 1 });
  await tabB.setOverrides(runId, { "y_0": 2 });
  await tabA.setOverrides(runId, { "x_1": 0.5, "y_0": null });
  const runs = await new Promise(res => demoStore().watchRuns(res)); // a fresh tab reads what was saved
  assert.deepEqual(runs.find(r => r.id === runId).overrides, { "x_0": 1, "x_1": 0.5 });
});
