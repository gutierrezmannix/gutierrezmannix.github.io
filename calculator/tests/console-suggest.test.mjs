// Build .139: the console's suggestions under the command line. Typing "tab interest" on a survey whose other
// questions say "We're interested in ..." showed six of those and not interest itself (the typed variable was dropped
// after the list was cut to 7), the list could not scroll, and Tab replaced interest with the first suggestion.
// Now: the variable typed in full first, then names that start with the word, names that contain it, labels that
// contain it; up to 100 in a list that scrolls; Tab keeps a complete name.
// node --test calculator/tests/console-suggest.test.mjs   (the data are made up here; no files are read)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as V from './validation/runner.mjs';
import * as E from '../src/app/engine.mjs';

const SRC = ['facebook', 'cnn', 'msnbc', 'fox', 'network', 'localtv', 'npr', 'amtalk', 'localpaper', 'nyt', 'wsj', 'other'];
// a labelled .dta made in memory: interest, interest_rates, news_sources_* ("We're interested in ..."), age
const survey = async () => {
  const names = ['response_id', 'interest', ...SRC.map(s => 'news_sources_' + s), 'interest_rates', 'age'];
  const rows = Array.from({ length: 6 }, (_, i) => names.map((_, j) => (i + j) % 4 + 1).join(','));
  const c0 = await V.open(Buffer.from(names.join(',') + '\n' + rows.join('\n') + '\n'), 'survey.csv');
  c0._raw.labels = ['Respondent', "Some people follow what's going on in government most of the time",
    ...SRC.map(s => "We're interested in where you might have heard news about politics in the past week. " + s), 'Interest rate', 'Age'];
  return V.open(Buffer.from(E.writeDTA(c0._raw).bytes), 'survey.dta');
};
const names = (c, cmd) => c.cpCompletions(cmd, cmd.length).list.map(x => x.name);

test('a variable typed in full comes first, then the other matches (more than 7)', async () => {
  const c = await survey(), L = names(c, 'tab interest');
  assert.equal(L[0], 'interest', 'the typed variable is shown, first');
  assert.equal(L[1], 'interest_rates', 'then names that start with the word');
  assert.deepEqual(L.slice(2), SRC.map(s => 'news_sources_' + s), 'then the labels that contain it, all 12');
  assert.match(c.cpCompletions('tab interest', 12).list[0].sub, /^Some people follow/);
});

test('Tab keeps a complete name instead of replacing it with another variable', async () => {
  const c = await survey(), inp = { value: 'tab interest', selectionStart: 12, focus() {}, setSelectionRange(a) { this.selectionStart = a; } };
  c._cpIn = inp; c.state.cpSug = c.cpCompletions(inp.value, 12);
  c.cpKey({ key: 'Tab', target: inp, preventDefault() {}, stopPropagation() {} });
  assert.equal(inp.value, 'tab interest ');
});

test('the keyboard moves through the list: Down and Up, Enter takes the highlighted entry, Up from the top recalls history', async () => {
  const c = await survey(), inp = { value: 'tab interest', selectionStart: 12, focus() {}, setSelectionRange(a) { this.selectionStart = a; } };
  const key = k => c.cpKey({ key: k, target: inp, preventDefault() {}, stopPropagation() {} }), open = () => { c._cpIn = inp; c.setState({ cpSug: c.cpCompletions(inp.value, inp.value.length), cpSugI: 0 }); };
  c._cpHist = ['summarize age']; open();
  key('ArrowDown'); key('ArrowDown'); key('ArrowDown');
  assert.equal(c.state.cpSugI, 3, 'three entries down');
  key('Enter'); assert.equal(inp.value, 'tab news_sources_cnn ', 'Enter takes the highlighted entry once you are in the list');
  inp.value = 'tab interest'; inp.selectionStart = 12; open();
  key('ArrowDown'); key('ArrowUp'); assert.equal(c.state.cpSugI, 0); assert.equal(inp.value, 'tab interest', 'back at the top, nothing changed');
  key('ArrowUp'); assert.equal(inp.value, 'summarize age', 'Up from the first entry recalls the last command');
  assert.equal(c.state.cpSug, null, 'and closes the list typed before it');
});

test('a partial name: names that start with it, then names that contain it, then labels', async () => {
  const c = await survey();
  assert.deepEqual(names(c, 'tab inter').slice(0, 2), ['interest', 'interest_rates']);
  assert.deepEqual(names(c, 'summarize sources').slice(0, 3), ['news_sources_facebook', 'news_sources_cnn', 'news_sources_msnbc'], 'name contains');
  assert.deepEqual(names(c, 'tab ag'), ['age']);
  assert.equal(names(c, 'summ')[0], 'summarize', 'commands are still completed at the start of the line');
});

test('the list scrolls: the built page gives it a height limit and a scroll bar', () => {
  const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), css = (page.match(/\.cp-sug\{[^}]*\}/) || [''])[0];
  assert.match(css, /overflow-y:auto/); assert.match(css, /max-height:/); assert.doesNotMatch(css, /overflow:hidden/);
});
