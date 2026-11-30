// Data layer. Talks to Firebase (Firestore), or, with ?demo in the address,
// to a copy kept in this browser so you can try everything without Firebase.
import { firebaseConfig, ADMIN_EMAIL } from "./config.js?v=6";
import { MAX_TEXT } from "./scoring.js?v=6";

const FB = "https://www.gstatic.com/firebasejs/10.12.2";

const param = k => { try { return new URLSearchParams(location.search).has(k); } catch (e) { return false; } };
export const DEMO = param("demo") || !firebaseConfig.apiKey;

export function toDate(ts) {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (typeof ts.toDate === "function") return ts.toDate();
  if (typeof ts.seconds === "number") return new Date(ts.seconds * 1000);
  const d = new Date(ts);
  return isNaN(d) ? null : d;
}

// Testing only: on localhost, ?emu=8080 talks to the Firebase emulators instead of the real project.
export const EMU = (() => {
  try {
    const p = new URLSearchParams(location.search).get("emu");
    return p && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? Number(p) : 0;
  } catch (e) { return 0; }
})();

const clone = x => (x == null ? x : JSON.parse(JSON.stringify(x)));

// Sign-in errors that mean "Anonymous sign-in isn't turned on in the Firebase console".
export const AUTH_OFF = ["auth/operation-not-allowed", "auth/admin-restricted-operation", "auth/configuration-not-found"];

// ---------- Firebase ----------
// role "student": the phone page. It signs in anonymously (no account, no email) in
// its own Firebase app, kept only for this browser tab, so a teacher signed in with
// Google in another tab stays signed in, and the next person on a shared computer
// gets a new sign-in.
async function firebaseStore(role) {
  const { initializeApp } = await import(`${FB}/firebase-app.js`);
  const fs = await import(`${FB}/firebase-firestore.js`);
  const cfg = EMU ? { ...firebaseConfig, projectId: "demo-clicker" } : firebaseConfig;
  const student = role === "student";
  const app = student ? initializeApp(cfg, "clicker-student") : initializeApp(cfg);
  const db = fs.getFirestore(app);
  if (EMU) fs.connectFirestoreEmulator(db, "127.0.0.1", EMU);
  let auth = null, authP = null;
  const authMod = () => authP || (authP = (async () => {
    const au = await import(`${FB}/firebase-auth.js`);
    auth = student ? au.initializeAuth(app, { persistence: au.browserSessionPersistence }) : au.getAuth(app);
    if (EMU) au.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    return au;
  })());
  const liveRef = fs.doc(db, "clickerLive", "state");
  const data = d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) });
  const list = (ref, cb, err) => fs.onSnapshot(ref, s => cb(s.docs.map(data)), err);
  const runRef = id => fs.doc(db, "clickerRuns", id);
  return {
    demo: false,
    stamp: () => fs.serverTimestamp(),
    // cb(live, {pending, fromCache}): `pending` = this device's own write, not yet on the server.
    watchLive(cb, err) {
      return fs.onSnapshot(liveRef, s => cb(s.exists() ? s.data({ serverTimestamps: "estimate" }) : { active: false },
        { pending: s.metadata.hasPendingWrites, fromCache: s.metadata.fromCache }), err);
    },
    // Phones: an anonymous sign-in for this tab. Resolves to its uid (the student's id in a run).
    async studentSignIn() {
      const a = await authMod();
      const cred = await a.signInAnonymously(auth);
      return cred.user.uid;
    },
    async studentSignOut() { const a = await authMod(); await a.signOut(auth); },
    join(runId, sid, d) {
      return fs.setDoc(fs.doc(db, "clickerRuns", runId, "students", sid), { ...d, joinedAt: fs.serverTimestamp() });
    },
    answer(runId, sid, q, payload) {
      return fs.setDoc(fs.doc(db, "clickerRuns", runId, "answers", sid + "_" + q), { sid, q, ...payload, at: fs.serverTimestamp() });
    },
    async onAuth(cb) { const a = await authMod(); a.onAuthStateChanged(auth, cb); },
    async signIn() {
      const a = await authMod();
      if (EMU) return a.signInWithCredential(auth, a.GoogleAuthProvider.credential(JSON.stringify({ sub: "teacher", email: ADMIN_EMAIL, email_verified: true })));
      return a.signInWithPopup(auth, new a.GoogleAuthProvider());
    },
    async signOut() { const a = await authMod(); return a.signOut(auth); },
    setLive(d) { return fs.setDoc(liveRef, { ...d, updatedAt: fs.serverTimestamp() }); },
    watchQuizzes(cb, err) { return list(fs.collection(db, "clickerQuizzes"), cb, err); },
    async saveQuiz(id, d) {
      if (id) {
        await fs.setDoc(fs.doc(db, "clickerQuizzes", id), { ...d, updatedAt: fs.serverTimestamp() }, { merge: true });
        return id;
      }
      const r = await fs.addDoc(fs.collection(db, "clickerQuizzes"), { ...d, createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp() });
      return r.id;
    },
    deleteQuiz(id) { return fs.deleteDoc(fs.doc(db, "clickerQuizzes", id)); },
    async createRun(d) {
      const r = await fs.addDoc(fs.collection(db, "clickerRuns"), { ...d, startedAt: fs.serverTimestamp(), endedAt: null });
      return r.id;
    },
    updateRun(id, patch) { return fs.updateDoc(runRef(id), patch); },
    // Teacher's points for single cells: {"<sid>_<q>": points, or null to go back to automatic}.
    // Each cell is its own field, so two tabs grading at once don't overwrite each other.
    setOverrides(id, map) {
      const args = [];
      for (const [k, v] of Object.entries(map)) args.push(new fs.FieldPath("overrides", k), v == null ? fs.deleteField() : v);
      if (!args.length) return Promise.resolve();
      return fs.updateDoc(runRef(id), ...args);
    },
    watchRuns(cb, err) {
      return list(fs.query(fs.collection(db, "clickerRuns"), fs.orderBy("startedAt", "desc"), fs.limit(300)), cb, err);
    },
    watchStudents(runId, cb, err) { return list(fs.collection(db, "clickerRuns", runId, "students"), cb, err); },
    watchAnswers(runId, cb, err) { return list(fs.collection(db, "clickerRuns", runId, "answers"), cb, err); },
    async deleteRun(id) {
      for (const sub of ["answers", "students"]) {
        const snap = await fs.getDocs(fs.collection(db, "clickerRuns", id, sub));
        for (let i = 0; i < snap.docs.length; i += 400) {
          const b = fs.writeBatch(db);
          snap.docs.slice(i, i + 400).forEach(d => b.delete(d.ref));
          await b.commit();
        }
      }
      await fs.deleteDoc(runRef(id));
    }
  };
}

// ---------- Demo (this browser only) ----------
function sampleQuiz() {
  return {
    title: "Federalism check (sample)",
    course: "POLS 2305",
    needCode: true,
    showText: true,
    autoNext: true,
    revealSeconds: 8,
    questions: [
      { id: "s1", seconds: 30, type: "mc", text: "Under the Articles of Confederation, most governing power was held by…", points: 1, opinion: false,
        options: ["The president", "The Supreme Court", "The states", "Congress's upper house"], correct: 2 },
      { id: "s2", seconds: 30, type: "mc", text: "Which amendment reserves to the states the powers not delegated to the national government?", points: 2, opinion: false,
        options: ["First Amendment", "Tenth Amendment", "Fourteenth Amendment", "Twenty-second Amendment"], correct: 1 },
      { id: "s3", seconds: 45, type: "text", text: "Name the 1819 Supreme Court case that upheld the national bank.", points: 2, opinion: false,
        accepted: ["McCulloch v. Maryland", "McCulloch"] },
      { id: "s4", seconds: 20, type: "mc", text: "Which level of government should handle border security?", points: 1, opinion: true,
        options: ["Federal", "State", "Shared equally", "Not sure"], correct: null },
      { id: "s5", seconds: 60, type: "text", text: "In one sentence: why might a state prefer block grants to categorical grants?", points: 1, opinion: false,
        accepted: [] }
    ]
  };
}

// The demo checks what firestore.rules checks, so it behaves like the real thing.
// Each tab gets its own anonymous "uid" (sessionStorage), like a phone's sign-in.
// ?demo&noanon pretends Anonymous sign-in is switched off in the console.
export function demoStore() {
  const KEY = "clicker-demo-v1", UIDKEY = "clicker-demo-uid";
  const read = () => {
    try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.quizzes) return x; } catch (e) { /* ignore */ }
    return null;
  };
  const fresh = () => ({ live: { active: false }, quizzes: { sample: { ...sampleQuiz(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } }, runs: {} });
  let db = read() || fresh();
  const subs = new Set();
  const emit = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* ignore */ } setTimeout(emit, 0); };
  const sync = () => { db = read() || db; };
  if (typeof window !== "undefined" && window.addEventListener) window.addEventListener("storage", e => { if (e.key === KEY) { db = read() || fresh(); emit(); } });
  const sub = fn => { subs.add(fn); setTimeout(fn, 0); return () => subs.delete(fn); };
  const now = () => new Date().toISOString();
  const deny = msg => { const e = new Error(msg || "Missing or insufficient permissions."); e.code = "permission-denied"; throw e; };
  const uid = () => Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12);
  const authSubs = new Set();
  const getUser = () => { try { return JSON.parse(sessionStorage.getItem("clicker-demo-user")); } catch (e) { return null; } };
  let memUid = null;
  const myUid = () => { try { return sessionStorage.getItem(UIDKEY); } catch (e) { return memUid; } };
  const str = (v, lo, hi) => typeof v === "string" && v.length >= lo && v.length <= hi;
  const only = (o, keys) => Object.keys(o).every(k => keys.includes(k));
  return {
    demo: true,
    stamp: () => now(),
    watchLive(cb) { return sub(() => cb(clone(db.live || { active: false }), { pending: false, fromCache: false })); },
    async studentSignIn() {
      if (param("noanon")) { const e = new Error("Anonymous sign-in is off (demo)."); e.code = "auth/operation-not-allowed"; throw e; }
      let u = myUid();
      if (!u) {
        const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
        u = Array.from({ length: 28 }, () => A[Math.floor(Math.random() * A.length)]).join("");
        memUid = u;
        try { sessionStorage.setItem(UIDKEY, u); } catch (e) { /* private mode */ }
      }
      return u;
    },
    async studentSignOut() { memUid = null; try { sessionStorage.removeItem(UIDKEY); } catch (e) { /* ignore */ } },
    // Same checks as the rules: signed in as this student, the active run, the right
    // room code, name 1-60, student ID 1-20, code up to 4, device up to 40, no other fields.
    async join(runId, sid, d) {
      sync();
      const L = db.live || {}, run = db.runs[runId];
      if (!sid || sid !== myUid() || !/^[A-Za-z0-9]{16,128}$/.test(sid)) deny();
      if (!d || !only(d, ["name", "studentId", "code", "device"])) deny();
      if (!str(d.name, 1, 60) || !str(d.studentId, 1, 20) || !str(d.device, 0, 40)) deny();
      if ("code" in d && !str(d.code, 0, 4)) deny();
      if (!L.active || L.runId !== runId || !run) deny();
      if (L.needCode && d.code !== run.code) deny();
      (run.students ||= {})[sid] = { ...d, joinedAt: now() };
      save();
    },
    // Same checks as the rules: this student, joined, the open question, and an answer
    // that fits it (a choice among its options, or text on a text question).
    async answer(runId, sid, q, payload) {
      sync();
      const L = db.live || {}, run = db.runs[runId], Q = L.question || {}, p = payload || {};
      if (!sid || sid !== myUid()) deny();
      if (!L.active || L.runId !== runId || L.phase !== "open" || L.q !== q || !Number.isInteger(q) || !run || !(run.students || {})[sid]) deny();
      const okChoice = only(p, ["choice"]) && Number.isInteger(p.choice) && p.choice >= 0 && Q.type === "mc" && p.choice < (Q.options || []).length;
      const okText = only(p, ["text"]) && str(p.text, 1, MAX_TEXT) && Q.type === "text";
      if (!okChoice && !okText) deny();
      (run.answers ||= {})[sid + "_" + q] = { sid, q, ...p, at: now() };
      save();
    },
    async onAuth(cb) { authSubs.add(cb); cb(getUser()); },
    async signIn() {
      const u = { email: "demo", displayName: "Demo teacher", demo: true };
      try { sessionStorage.setItem("clicker-demo-user", JSON.stringify(u)); } catch (e) { /* ignore */ }
      authSubs.forEach(cb => cb(u));
    },
    async signOut() { try { sessionStorage.removeItem("clicker-demo-user"); } catch (e) { /* ignore */ } authSubs.forEach(cb => cb(null)); },
    async setLive(d) { sync(); db.live = { ...clone(d), updatedAt: now() }; save(); },
    watchQuizzes(cb) { return sub(() => cb(Object.entries(db.quizzes).map(([id, q]) => ({ id, ...clone(q) })))); },
    async saveQuiz(id, d) {
      sync();
      if (id && db.quizzes[id]) { db.quizzes[id] = { ...db.quizzes[id], ...clone(d), updatedAt: now() }; save(); return id; }
      const nid = id || uid();
      db.quizzes[nid] = { ...clone(d), createdAt: now(), updatedAt: now() };
      save();
      return nid;
    },
    async deleteQuiz(id) { sync(); delete db.quizzes[id]; save(); },
    async createRun(d) { sync(); const id = uid(); db.runs[id] = { ...clone(d), startedAt: now(), endedAt: null, students: {}, answers: {} }; save(); return id; },
    async updateRun(id, patch) { sync(); if (!db.runs[id]) deny(); Object.assign(db.runs[id], clone(patch)); save(); },
    async setOverrides(id, map) {
      sync();
      const run = db.runs[id];
      if (!run) deny();
      run.overrides = { ...(run.overrides || {}) };
      for (const [k, v] of Object.entries(map)) { if (v == null) delete run.overrides[k]; else run.overrides[k] = v; }
      save();
    },
    watchRuns(cb) {
      return sub(() => cb(Object.entries(db.runs).map(([id, r]) => {
        const { students, answers, ...rest } = r;
        return { id, ...clone(rest) };
      }).sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)))));
    },
    watchStudents(runId, cb) { return sub(() => cb(Object.entries((db.runs[runId] || {}).students || {}).map(([id, s]) => ({ id, ...clone(s) })))); },
    watchAnswers(runId, cb) { return sub(() => cb(Object.entries((db.runs[runId] || {}).answers || {}).map(([id, a]) => ({ id, ...clone(a) })))); },
    async deleteRun(id) { sync(); delete db.runs[id]; save(); },
    resetDemo() { db = fresh(); save(); }
  };
}

// role: "student" for the phone page, anything else for the teacher page.
let storePromise = null;
export function getStore(role) {
  if (!storePromise) storePromise = DEMO ? Promise.resolve(demoStore()) : firebaseStore(role);
  return storePromise;
}
