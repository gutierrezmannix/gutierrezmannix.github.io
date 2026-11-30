// Full class: one teacher, three students (one of them re-joins mid-quiz).
// Demo mode (data in the browser):   NODE_PATH=$(npm root -g) node clicker/tests/e2e-demo.cjs [downloadDir]
// Real Firebase code + rules against the local emulators (each person in their own browser):
//   EMU=8080 FIREBASE_JS=<node_modules/firebase> node clicker/tests/e2e-demo.cjs [downloadDir]
//   (run inside `firebase emulators:exec --only firestore,auth` with clicker/firestore.rules)
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
let fails = 0;
const errors = [], tlog = [];
const ok = (c, m) => { if (c) console.log("  ok  " + m); else { fails++; console.log("  FAIL " + m); } };

(async () => {
  await new Promise(r => server.listen(0, r));
  const EMU = process.env.EMU || "";
  const base = `http://127.0.0.1:${server.address().port}/clicker/`;
  const Q = EMU ? "?emu=" + EMU : "?demo";
  const browser = await chromium.launch();
  const mkCtx = async () => {
    const c = await browser.newContext({ acceptDownloads: true });
    await c.route(/fonts\.(googleapis|gstatic)\.com\/(css|s)/, r => r.abort());
    if (EMU) await c.route(/www\.gstatic\.com\/firebasejs\/10\.12\.2\/(.+)$/, r => {
      const f = path.join(process.env.FIREBASE_JS, r.request().url().split("/").pop());
      r.fulfill({ status: 200, contentType: "text/javascript", body: fs.readFileSync(f) });
    });
    return c;
  };
  const ctx = await mkCtx();
  const page = async (url, label) => {
    const p = await (EMU && label !== "teacher" ? await mkCtx() : ctx).newPage();
    p.on("pageerror", e => errors.push(label + ": " + e.message));
    if (label === "teacher") p.on("console", m => { if (m.type() === "log") tlog.push(m.text()); });
    p.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(label + " console: " + m.text()); });
    await p.goto(url);
    return p;
  };
  const T = await page(base + Q + "#teacher", "teacher");
  await T.click("[data-act=signin]");
  await T.waitForSelector("[data-act=new]");
  if (!EMU) ok(await T.locator(".qz-title", { hasText: "Federalism check (sample)" }).count() === 1, "sample quiz is listed");

  // --- build a quiz: MC with 4 s timer, text (no timer), opinion with 3 s timer
  await T.click("[data-act=new]");
  await T.fill("#edTitle", "Timer test");
  await T.fill("#edCourse", "POLS 2305 · 01");
  await T.fill("[data-ef=revealSeconds]", "2");
  let card = T.locator(".qcard").nth(0);
  await card.locator("textarea.qt").fill("Which amendment reserves powers to the states?");
  for (const [j, v] of ["First", "Tenth", "Fourteenth", "22nd"].entries()) await card.locator(`[data-of="${j}"]`).fill(v);
  await card.locator('[data-oc="1"]').check();
  await card.locator("[data-qf=points]").fill("2");
  await card.locator("[data-qf=seconds]").fill("4");
  await T.click("[data-ea=addtext]");
  card = T.locator(".qcard").nth(1);
  await card.locator("textarea.qt").fill("Name the 1819 case that upheld the national bank.");
  await card.locator("[data-qf=accepted]").fill("McCulloch v. Maryland\nMcCulloch");
  await card.locator("[data-qf=points]").fill("3");
  await card.locator("[data-qf=seconds]").fill("0");
  await T.click("[data-ea=addmc]");
  card = T.locator(".qcard").nth(2);
  await card.locator("textarea.qt").fill("Who should run border security?");
  await card.locator("[data-qf=opinion]").check();
  card = T.locator(".qcard").nth(2);
  for (const [j, v] of ["Federal", "State", "Shared", "Not sure"].entries()) await card.locator(`[data-of="${j}"]`).fill(v);
  await card.locator("[data-qf=seconds]").fill("3");
  ok((await T.locator("#edSave .status").innerText()).includes("6 points"), "editor totals 6 points");
  await T.click("[data-ea=saveact]");
  try { await T.waitForSelector(".code-box .c", { timeout: 20000 }); }
  catch (e) {
    console.log("STUCK teacher page:\n" + (await T.locator("#tcMain").innerText()).slice(0, 300));
    if (EMU) {
      const get = async u => (await fetch("http://127.0.0.1:" + EMU + "/v1/projects/demo-clicker/databases/(default)/documents/" + u, { headers: { Authorization: "Bearer owner" } })).text();
      console.log("PAGE STATE:", await T.evaluate(() => JSON.stringify({ view: window.__clickerState.view, live: window.__clickerState.live, err: window.__clickerState.err, user: !!window.__clickerState.user })));
      console.log("LIVE DOC:", (await get("clickerLive/state")).slice(0, 400));
      console.log("TEACHER LOG:\n  " + tlog.join("\n  "));
      console.log("RUNS:", (await get("clickerRuns")).slice(0, 300));
      console.log("QUIZZES:", (await get("clickerQuizzes")).slice(0, 200));
    }
    throw e;
  }
  const code = (await T.locator(".code-box .c").innerText()).trim();
  ok(/^[A-Z]{4}$/.test(code), "projector shows room code " + code);
  // The public live doc, as phones see it: { reveal, keys }
  const liveDoc = async () => {
    if (!EMU) return T.evaluate(() => { const L = JSON.parse(localStorage.getItem("clicker-demo-v1")).live; return { reveal: L.reveal || null, keys: L.keys || {} }; });
    const j = await (await fetch("http://127.0.0.1:" + EMU + "/v1/projects/demo-clicker/databases/(default)/documents/clickerLive/state", { headers: { Authorization: "Bearer owner" } })).json();
    const f = j.fields || {};
    return { reveal: f.reveal && !("nullValue" in f.reveal) ? f.reveal : null, keys: (f.keys && f.keys.mapValue && f.keys.mapValue.fields) || {} };
  };
  const focused = () => T.evaluate(() => { const a = document.activeElement; return a ? (a.dataset.live || a.id || a.tagName) : ""; });

  // --- students join
  const S = [];
  for (const [i, name] of ["Ana Garza", "Luis Treviño", "Sofía Ramírez"].entries()) {
    const p = await page(base + Q, "student" + i);
    await p.waitForSelector("#joinForm");
    await p.fill("#jName", name);
    await p.fill("#jId", "2050000" + i);
    if (i === 0) {
      await p.fill("#jCode", "ZZZZ");
      await p.click("#jGo");
      await p.waitForSelector("#jErr[role=alert]:not([hidden])");
      ok((await p.locator("#jErr").innerText()).includes("doesn't match"), "wrong room code is refused (in an alert)");
    }
    await p.fill("#jCode", code);
    await p.click("#jGo");
    await p.waitForSelector("text=You're in");
    S.push(p);
  }
  await T.waitForFunction(() => document.querySelector(".joined-n") && document.querySelector(".joined-n").textContent === "3");
  ok(true, "projector counts 3 joined");
  ok(await S[0].locator("#stSay[aria-live=polite]").count() === 1, "phone has a polite live region for announcements");
  ok(await S[0].evaluate(() => Object.keys(localStorage).filter(k => k === "clicker.me" || k.startsWith("clicker.run.")).length) === 0
    && await S[0].evaluate(() => Object.keys(sessionStorage).some(k => k.startsWith("clicker.run."))), "who joined is kept in this tab only (sessionStorage), not localStorage");
  // lobby names can be hidden from the projector
  ok(await T.locator(".names span").count() === 3, "lobby shows the names");
  await T.click("[data-live=names]");
  await T.waitForSelector(".names", { state: "detached" });
  ok((await T.locator("[data-r=names]").innerText()).includes("Names are hidden"), "Hide names leaves only the count");
  await T.click("[data-live=names]");
  await T.waitForSelector(".names span");
  if (!EMU) {
    // Anonymous sign-in switched off in the console: the phone says so instead of hanging.
    const N = await page(base + "?demo&noanon", "noanon");
    await N.waitForSelector("text=The teacher needs to turn on student sign-in", { timeout: 8000 });
    ok(true, "without anonymous sign-in the phone says the teacher needs to turn it on");
    await N.close();
  }

  // --- Q1: timed MC
  await T.click("[data-live=primary]");
  await S[0].waitForSelector(".tile[data-choice]");
  ok(await S[0].locator(".az .az-num").count() === 1 && /^\d+$/.test(await S[0].locator(".az .az-num").textContent()), "phone shows the sun countdown");
  ok(await T.locator(".az-proj .az-num").count() === 1, "projector shows the big sun countdown");
  await S[0].click('.tile[data-choice="1"]');
  await S[1].click('.tile[data-choice="0"]');
  await T.waitForFunction(() => /2 of 3/.test(document.querySelector(".answered")?.textContent || ""));
  ok(true, "projector shows 2 of 3 answered");
  // pause for a moment past the deadline: nothing should move
  await T.click("[data-live=pause-timer]");
  await T.waitForTimeout(600);
  ok(await focused() === "pause-timer" && (await T.evaluate(() => document.activeElement.textContent)).includes("Resume"), "keyboard focus stays on the Pause/Resume button after Pause");
  await T.waitForTimeout(3900);
  ok(await S[0].locator(".tile[data-choice]").count() === 4, "paused timer keeps voting open");
  await T.click("[data-live=pause-timer]");
  await S[0].waitForSelector(".screen.ok", { timeout: 8000 });
  ok(true, "timer ran out → answer screen by itself");
  ok(await T.locator("text=50% of those who answered got it right · 2 of 3 answered").count() === 1, "projector: % right is of those who answered");
  ok(/Oops!/.test(await S[1].locator(".screen.no").innerText()) && /Tenth/.test(await S[1].locator(".screen.no .key").innerText()), "wrong answer shows Oops with the correct answer");
  ok(await S[2].locator(".screen.wait").count() === 1, "no answer shows No answer");
  ok((await S[0].locator(".screen.ok").innerText()).includes("Tenth"), "phone names the right answer");
  ok(await T.locator(".popt.right").count() === 1, "projector highlights the right option");

  // --- Q2 opens by itself after 2 s
  await S[0].waitForSelector("#tAns", { timeout: 6000 });
  ok(true, "next question opened by itself");
  ok(await S[0].locator(".st-foot [data-act=notme]").count() === 1, "every phone screen offers “Not <name>? Join again”");
  await S[0].fill("#tAns", "mcculloch v. Maryland");
  await S[0].click("#tGo");
  await S[0].waitForSelector("text=Sent ✓");
  await S[0].waitForFunction(() => /Sent/.test(document.getElementById("stSay").textContent));
  ok(true, "“Sent” is announced to screen readers");
  // Luis hands his phone over and joins again as himself: same student ID, new sign-in.
  await S[1].click("[data-act=notme]");
  ok((await S[1].locator("[data-act=notme]").innerText()).includes("Tap again"), "Join again asks for a second tap once answers were given");
  await S[1].click("[data-act=notme]");
  await S[1].waitForSelector("#joinForm");
  ok(await S[1].inputValue("#jId") === "" && await S[1].inputValue("#jName") === "", "join form doesn't pre-fill the previous student's name or ID");
  await S[1].fill("#jName", "Luis Treviño");
  await S[1].fill("#jId", "20500001");
  await S[1].fill("#jCode", code);
  await S[1].click("#jGo");
  await S[1].waitForSelector("#tAns");
  await S[1].fill("#tAns", "Marbury");
  await S[1].click("#tGo");
  await S[1].waitForSelector("text=Sent ✓");
  await T.waitForFunction(() => /2 of 3/.test(document.querySelector(".answered")?.textContent || ""));
  ok(/3 joined/.test(await T.locator(".pj-top").innerText()), "re-joining with the same ID still counts 3 students");
  // Sofía's answer was "sending" when her phone reloaded: it is sent again.
  const longAns = "Gibbons v. Ogden, because the commerce clause ".repeat(30).trim();
  await S[2].evaluate(t => {
    const k = Object.keys(sessionStorage).find(x => x.startsWith("clicker.run."));
    const r = JSON.parse(sessionStorage.getItem(k)); r.answers = { ...(r.answers || {}), 1: { text: t, sending: true } };
    sessionStorage.setItem(k, JSON.stringify(r));
  }, longAns);
  await S[2].reload();
  await S[2].waitForSelector("text=Sent ✓");
  await T.waitForFunction(() => /3 of 3/.test(document.querySelector(".answered")?.textContent || ""));
  ok(true, "an answer left “sending” by a reload is sent again");
  // focus survives an answer arriving
  await T.focus("[data-live=primary]");
  await S[0].fill("#tAns", "McCulloch");
  await S[0].click("#tGo");
  await S[0].waitForSelector("text=Sent ✓");
  await T.waitForTimeout(500);
  ok(await focused() === "primary", "keyboard focus stays put when an answer arrives");
  await T.waitForTimeout(1000);
  ok(await S[0].locator("#tAns").count() === 1, "question without a timer waits for you");
  await T.click("[data-live=primary]"); // close
  await T.click("[data-live=primary]"); // reveal
  await S[0].waitForSelector(".screen.ok");
  ok(await S[1].locator(".screen.no").count() === 1, "text answer graded automatically");
  // Reopen voting takes the answer back off the phones and the live doc
  await T.click("[data-live=reopen]");
  await S[0].waitForSelector("#tAns");
  const ld = await liveDoc();
  ok(ld.reveal === null && !("1" in ld.keys) && ("0" in ld.keys), "Reopen voting removes the revealed answer from the live doc");
  ok(await S[0].locator(".screen.ok").count() === 0, "after Reopen the phone is back on the question, not “Correct!”");
  await T.click("[data-live=primary]"); // close
  await T.click("[data-live=primary]"); // reveal again
  await S[0].waitForSelector(".screen.ok");
  ok(await S[2].locator(".screen.no [data-act=more]").count() === 1 && await S[2].evaluate(() => document.documentElement.scrollHeight) < 2000, "a long answer is cut short with “Show all”");
  await S[2].click("[data-act=more]");
  ok((await S[2].locator(".screen.no").innerText()).includes("Show less"), "“Show all” expands the long answer");
  ok(await T.locator(".textlist").count() === 0 && await T.locator("[data-live=show-text]").count() === 1, "students' written answers stay off the projector until shown");
  await T.click("[data-live=show-text]");
  await T.waitForSelector(".textlist");
  ok(await T.locator(".textlist div.right").count() === 1, "projector lists the matching answer");
  await T.click("[data-live=primary]"); // next

  // --- Q3 timed opinion; last question → ends by itself
  await S[0].waitForSelector(".tile[data-choice]");
  await S[0].click('.tile[data-choice="0"]');
  await S[1].click('.tile[data-choice="1"]');
  await S[0].waitForSelector(".screen.info", { timeout: 8000 });
  ok((await S[0].locator(".screen.info").innerText()).includes("Counted"), "opinion answer is counted");
  await S[0].waitForSelector(".score-big", { timeout: 8000 });
  const sc = await Promise.all(S.map(p => p.locator(".score-big").innerText().catch(() => "")));
  ok(sc[0] === "6 / 6" && sc[1].startsWith("1 /"), "final phone scores " + sc.join(", "));
  await T.waitForSelector("text=Quiz complete");
  ok(true, "projector shows Quiz complete");

  // --- results + override + Excel
  await T.click("[data-live=results]");
  await T.waitForSelector(".res-hidden");
  ok(await T.locator("table").count() === 0, "See results opens with names and scores hidden while the quiz is active");
  await T.click("[data-res=show]");
  await T.click(".modal .btn.primary");
  await T.waitForSelector("table");
  const totals = await T.locator("td.score").allInnerTexts();
  ok(totals.join(",") === "6,1,0", "results totals (Ana, Luis, Sofía) " + totals.join(","));
  ok((await T.locator("tr", { hasText: "Luis" }).locator(".flag").getAttribute("title")).includes("Joined 2 times"), "Luis's two joins are one row, flagged");
  ok((await T.locator("tr", { hasText: "Luis" }).locator("button.cell").first().getAttribute("aria-label")).startsWith("Luis Treviño, question 1: A, wrong"), "result cells have names with student and question");
  await T.locator("tr", { hasText: "Luis" }).locator("button.cell").nth(1).click();
  await T.click(".modal .btn.go");
  await T.waitForFunction(() => [...document.querySelectorAll("td.score")].map(x => x.textContent).join(",") === "6,4,0");
  ok(true, "giving Luis full points on Q2 updates the total to 4");
  const dl = T.waitForEvent("download");
  await T.click("[data-res=xlsx]");
  const d = await dl;
  const out = path.join(process.argv[2] || "/tmp", d.suggestedFilename());
  await d.saveAs(out);
  ok(/^Timer-test_\d{4}-\d{2}-\d{2}\.xlsx$/.test(d.suggestedFilename()), "Excel file " + d.suggestedFilename());
  console.log("XLSX " + out);
  const xml = fs.readFileSync(out).toString("utf8"); // stored (uncompressed) zip: the sheets are plain text
  ok(/Students<\/t><\/is><\/c><c r="B4"><v>3<\/v>/.test(xml) && !/undefined/.test(xml), "Excel About sheet counts 3 students");

  // --- deactivate
  await T.click("[data-view=quizzes]");
  await T.click(".qz.active [data-act=deactivate]");
  await S[0].waitForSelector("text=No quiz right now");
  ok(true, "after Deactivate phones show No quiz right now");

  ok(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  await browser.close();
  server.close();
  console.log(fails ? `${fails} FAILED` : "all passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e.message.split("\n")[0]); console.error("page errors:", errors.join(" | ")); process.exit(1); });
