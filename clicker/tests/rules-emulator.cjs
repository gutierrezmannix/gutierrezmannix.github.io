// Security rules test, against the local Firestore emulator only (project "demo-clicker").
// Needs firebase-tools, firebase and @firebase/rules-unit-testing installed somewhere, e.g. in <tools>:
//   cd <tools> && npx firebase emulators:exec --only firestore --project demo-clicker \
//     "NODE_PATH=<tools>/node_modules node <repo>/clicker/tests/rules-emulator.cjs"
const { initializeTestEnvironment, assertSucceeds, assertFails } = require("@firebase/rules-unit-testing");
const { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, serverTimestamp, setLogLevel } = require("firebase/firestore");
const fs = require("fs"), path = require("path");
setLogLevel("error");

(async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-clicker",
    firestore: { rules: fs.readFileSync(path.join(__dirname, "..", "firestore.rules"), "utf8"), host: "127.0.0.1", port: 8080 }
  });
  const SID = "AnonUidAAAAAAAAAAAAAAAAAAAAA", SID2 = "AnonUidBBBBBBBBBBBBBBBBBBBBB", SID3 = "AnonUidCCCCCCCCCCCCCCCCCCCCC";
  const anon = env.unauthenticatedContext().firestore();
  const phone = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: "anonymous" } }).firestore();
  const ana = phone(SID), luis = phone(SID2), sofia = phone(SID3);
  const teacher = env.authenticatedContext("t", { email: "carlosgutierrezmannix@gmail.com", email_verified: true }).firestore();
  const other = env.authenticatedContext("o", { email: "someone@gmail.com", email_verified: true }).firestore();
  let pass = 0, fail = 0;
  async function t(name, p) { try { await p; pass++; } catch (e) { fail++; console.log("FAIL:", name, e.message.split("\n")[0]); } }
  const mcQ = { type: "mc", points: 1, opinion: false, seconds: 30, text: "Which?", options: ["a", "b", "c", "d"] };
  const txQ = { type: "text", points: 1, opinion: false, seconds: 0, text: "Name it" };
  const live = (over = {}) => ({ active: true, runId: "run1", quizId: "q1", needCode: true, phase: "open", q: 0, total: 3, question: mcQ, keys: {}, ...over });
  const setLive = over => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), "clickerLive/state"), live(over)));
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, "clickerLive/state"), live());
    await setDoc(doc(db, "clickerRuns/run1"), { code: "MESA", quizId: "q1", overrides: {} });
    await setDoc(doc(db, "clickerRuns/run2"), { code: "TACO", quizId: "q1" });
    await setDoc(doc(db, "clickerRuns/run1/students/" + SID), { name: "Ana", studentId: "1", device: "d1", joinedAt: new Date() });
    await setDoc(doc(db, "clickerQuizzes/q1"), { title: "x", questions: [] });
    await setDoc(doc(db, "videos/v1"), { title: "v" });
  });
  const stu = (o = {}) => ({ name: "Luis Treviño", studentId: "20498812", code: "MESA", device: "dev2", joinedAt: serverTimestamp(), ...o });
  const ans = (o = {}) => ({ sid: SID, q: 0, choice: 1, at: serverTimestamp(), ...o });
  const without = (o, k) => { const r = { ...o }; delete r[k]; return r; };

  // --- Documentary Feed rules still work
  await t("feed: anyone reads videos", assertSucceeds(getDoc(doc(anon, "videos/v1"))));
  await t("feed: anyone adds a preset reaction", assertSucceeds(setDoc(doc(anon, "videos/v1/reactions/r1"), { type: "heart", createdAt: serverTimestamp() })));
  await t("feed: free-text reaction refused", assertFails(setDoc(doc(anon, "videos/v1/reactions/r2"), { type: "hello", createdAt: serverTimestamp() })));
  await t("feed: visit counted", assertSucceeds(setDoc(doc(anon, "visits/x1"), { kind: "view", page: "home", at: serverTimestamp() })));
  await t("feed: only teacher posts videos", assertFails(setDoc(doc(other, "videos/v2"), { title: "y" })));
  await t("feed: teacher posts videos", assertSucceeds(setDoc(doc(teacher, "videos/v2"), { title: "y" })));
  // --- who can read what
  await t("anyone reads live state", assertSucceeds(getDoc(doc(anon, "clickerLive/state"))));
  await t("phone can't write live state", assertFails(setDoc(doc(ana, "clickerLive/state"), { active: false })));
  await t("other Google account can't write live state", assertFails(setDoc(doc(other, "clickerLive/state"), { active: false })));
  await t("phone can't read quizzes (answer keys)", assertFails(getDoc(doc(ana, "clickerQuizzes/q1"))));
  await t("phone can't read the run (room code)", assertFails(getDoc(doc(ana, "clickerRuns/run1"))));
  await t("phone can't list students", assertFails(getDocs(collection(ana, "clickerRuns/run1/students"))));
  await t("phone can't read answers", assertFails(getDocs(collection(ana, "clickerRuns/run1/answers"))));
  await t("teacher reads quizzes", assertSucceeds(getDocs(collection(teacher, "clickerQuizzes"))));
  await t("teacher reads runs", assertSucceeds(getDocs(collection(teacher, "clickerRuns"))));
  await t("teacher reads students", assertSucceeds(getDocs(collection(teacher, "clickerRuns/run1/students"))));
  await t("teacher reads answers", assertSucceeds(getDocs(collection(teacher, "clickerRuns/run1/answers"))));
  await t("teacher writes live state", assertSucceeds(setDoc(doc(teacher, "clickerLive/state"), live())));
  // --- joining (finding 1: signed in, as yourself; finding 2: field checks)
  await setLive({ phase: "lobby", q: -1, question: null });
  await t("join without signing in refused", assertFails(setDoc(doc(anon, "clickerRuns/run1/students/" + SID2), stu())));
  await t("join as someone else's uid refused", assertFails(setDoc(doc(ana, "clickerRuns/run1/students/" + SID2), stu())));
  await t("join as yourself with the right code", assertSucceeds(setDoc(doc(luis, "clickerRuns/run1/students/" + SID2), stu())));
  await t("join again from the same sign-in rewrites the same doc", assertSucceeds(setDoc(doc(luis, "clickerRuns/run1/students/" + SID2), stu({ name: "Luis T." }))));
  await t("can't overwrite another student's doc", assertFails(setDoc(doc(ana, "clickerRuns/run1/students/" + SID2), stu({ name: "Hacked" }))));
  await t("join with wrong code refused", assertFails(setDoc(doc(sofia, "clickerRuns/run1/students/" + SID3), stu({ code: "NOPE" }))));
  await t("join without code refused", assertFails(setDoc(doc(sofia, "clickerRuns/run1/students/" + SID3), without(stu(), "code"))));
  await t("join a run that isn't active refused", assertFails(setDoc(doc(sofia, "clickerRuns/run2/students/" + SID3), stu({ code: "TACO" }))));
  await t("join with extra field refused", assertFails(setDoc(doc(sofia, "clickerRuns/run1/students/" + SID3), stu({ score: 100 }))));
  await t("join with empty name refused", assertFails(setDoc(doc(sofia, "clickerRuns/run1/students/" + SID3), stu({ name: "" }))));
  await t("join with a 61-character name refused", assertFails(setDoc(doc(sofia, "clickerRuns/run1/students/" + SID3), stu({ name: "x".repeat(61) }))));
  await t("join with a 21-character ID refused", assertFails(setDoc(doc(sofia, "clickerRuns/run1/students/" + SID3), stu({ studentId: "1".repeat(21) }))));
  await t("join without a student ID refused", assertFails(setDoc(doc(sofia, "clickerRuns/run1/students/" + SID3), without(stu(), "studentId"))));
  await t("join with a fake time refused", assertFails(setDoc(doc(sofia, "clickerRuns/run1/students/" + SID3), stu({ joinedAt: new Date(2020, 1, 1) }))));
  await t("join with a short id refused", assertFails(setDoc(doc(phone("short"), "clickerRuns/run1/students/short"), stu())));
  await setLive({ phase: "lobby", q: -1, question: null, needCode: false });
  await t("no-code quiz: join without code", assertSucceeds(setDoc(doc(sofia, "clickerRuns/run1/students/" + SID3), without(stu(), "code"))));
  await t("no-code quiz: huge code refused", assertFails(setDoc(doc(sofia, "clickerRuns/run1/students/" + SID3), stu({ code: "x".repeat(5000) }))));
  await t("no-code quiz: non-text code refused", assertFails(setDoc(doc(sofia, "clickerRuns/run1/students/" + SID3), stu({ code: { a: 1 } }))));
  await t("no-code quiz: short code still fine", assertSucceeds(setDoc(doc(sofia, "clickerRuns/run1/students/" + SID3), stu({ code: "AB" }))));
  // --- answering (finding 1 + finding 3)
  await setLive({ phase: "open", q: 0, question: mcQ });
  await t("answer an open question", assertSucceeds(setDoc(doc(ana, "clickerRuns/run1/answers/" + SID + "_0"), ans())));
  await t("change the answer while open", assertSucceeds(setDoc(doc(ana, "clickerRuns/run1/answers/" + SID + "_0"), ans({ choice: 3 }))));
  await t("answer without signing in refused", assertFails(setDoc(doc(anon, "clickerRuns/run1/answers/" + SID + "_0"), ans())));
  await t("answer for a classmate refused", assertFails(setDoc(doc(luis, "clickerRuns/run1/answers/" + SID + "_0"), ans())));
  await t("choice past the options refused (4 options)", assertFails(setDoc(doc(ana, "clickerRuns/run1/answers/" + SID + "_0"), ans({ choice: 4 }))));
  await t("choice 9 refused", assertFails(setDoc(doc(ana, "clickerRuns/run1/answers/" + SID + "_0"), ans({ choice: 9 }))));
  await t("negative choice refused", assertFails(setDoc(doc(ana, "clickerRuns/run1/answers/" + SID + "_0"), ans({ choice: -1 }))));
  await t("text on a multiple-choice question refused", assertFails(setDoc(doc(ana, "clickerRuns/run1/answers/" + SID + "_0"), { sid: SID, q: 0, text: "B", at: serverTimestamp() })));
  await t("choice as text refused", assertFails(setDoc(doc(ana, "clickerRuns/run1/answers/" + SID + "_0"), ans({ choice: "B" }))));
  await t("choice and text together refused", assertFails(setDoc(doc(ana, "clickerRuns/run1/answers/" + SID + "_0"), ans({ text: "hi" }))));
  await t("answer for another question refused", assertFails(setDoc(doc(ana, "clickerRuns/run1/answers/" + SID + "_1"), ans({ q: 1 }))));
  await t("answer with mismatched id refused", assertFails(setDoc(doc(ana, "clickerRuns/run1/answers/" + SID + "_1"), ans())));
  await t("answer from a phone that never joined refused", assertFails(setDoc(doc(phone("NeverJoinedZZZZZZZZZZZZZZZZZ"), "clickerRuns/run1/answers/NeverJoinedZZZZZZZZZZZZZZZZZ_0"), ans({ sid: "NeverJoinedZZZZZZZZZZZZZZZZZ" }))));
  await t("phone can't delete an answer", assertFails(deleteDoc(doc(ana, "clickerRuns/run1/answers/" + SID + "_0"))));
  await setLive({ phase: "open", q: 0, question: { ...mcQ, options: ["", ""], text: "" } });
  await t("options hidden from phones still bound the choice (2 options: 1 ok)", assertSucceeds(setDoc(doc(ana, "clickerRuns/run1/answers/" + SID + "_0"), ans({ choice: 1 }))));
  await t("options hidden from phones still bound the choice (2 options: 2 refused)", assertFails(setDoc(doc(ana, "clickerRuns/run1/answers/" + SID + "_0"), ans({ choice: 2 }))));
  await setLive({ phase: "open", q: 1, question: txQ });
  const txt = (o = {}) => ({ sid: SID2, q: 1, text: "McCulloch v. Maryland", at: serverTimestamp(), ...o });
  await t("text answer on a text question", assertSucceeds(setDoc(doc(luis, "clickerRuns/run1/answers/" + SID2 + "_1"), txt())));
  await t("choice on a text question refused", assertFails(setDoc(doc(luis, "clickerRuns/run1/answers/" + SID2 + "_1"), { sid: SID2, q: 1, choice: 0, at: serverTimestamp() })));
  await t("empty text refused", assertFails(setDoc(doc(luis, "clickerRuns/run1/answers/" + SID2 + "_1"), txt({ text: "" }))));
  await t("32,767-character text accepted (one Excel cell)", assertSucceeds(setDoc(doc(luis, "clickerRuns/run1/answers/" + SID2 + "_1"), txt({ text: "x".repeat(32767) }))));
  await t("32,768-character text refused", assertFails(setDoc(doc(luis, "clickerRuns/run1/answers/" + SID2 + "_1"), txt({ text: "x".repeat(32768) }))));
  await setLive({ phase: "closed", q: 1, question: txQ });
  await t("answer after voting closed refused", assertFails(setDoc(doc(luis, "clickerRuns/run1/answers/" + SID2 + "_1"), txt({ text: "late" }))));
  await setLive({ phase: "revealed", q: 1, question: txQ });
  await t("answer after reveal refused", assertFails(setDoc(doc(luis, "clickerRuns/run1/answers/" + SID2 + "_1"), txt({ text: "late" }))));
  await setLive({ active: false });
  await t("join after deactivation refused", assertFails(setDoc(doc(phone("LateComerDDDDDDDDDDDDDDDDDDD"), "clickerRuns/run1/students/LateComerDDDDDDDDDDDDDDDDDDD"), stu())));
  // --- teacher: grading one cell at a time (finding 12), cleanup
  await t("teacher sets one override field", assertSucceeds(updateDoc(doc(teacher, "clickerRuns/run1"), "overrides." + SID + "_0", 1)));
  await t("phone can't set overrides", assertFails(updateDoc(doc(ana, "clickerRuns/run1"), "overrides." + SID + "_0", 99)));
  await t("teacher deletes answers", assertSucceeds(deleteDoc(doc(teacher, "clickerRuns/run1/answers/" + SID + "_0"))));
  await t("teacher deletes a student", assertSucceeds(deleteDoc(doc(teacher, "clickerRuns/run1/students/" + SID3))));
  await t("teacher deletes a run", assertSucceeds(deleteDoc(doc(teacher, "clickerRuns/run1"))));
  await t("unverified email isn't the teacher", assertFails(getDocs(collection(env.authenticatedContext("u", { email: "carlosgutierrezmannix@gmail.com", email_verified: false }).firestore(), "clickerQuizzes"))));
  console.log(`rules tests: ${pass} passed, ${fail} failed`);
  await env.cleanup();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
