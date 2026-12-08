// parsePattern() from src/shared.js: how one line of the blocked list matches authors.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

// shared.js is a plain script for the browser; run it and take its function.
const context = vm.createContext({});
vm.runInContext(readFileSync(new URL('../src/shared.js', import.meta.url), 'utf8'), context);
const { parsePattern } = context;

test('plain text matches anywhere in the name, ignoring case', () => {
  const pattern = parsePattern('syntaxterror');

  assert.equal(pattern.test('syntaxterror'), true);
  assert.equal(pattern.test('syntaxterrorXXX, . Y'), true);
  assert.equal(pattern.test('SyntaxTerror'), true);
  assert.equal(pattern.test('syntax terror'), false);
});

test('plain text has no special characters', () => {
  // "..." is a real author name on dsl.sk; as a regex it would match everyone.
  const pattern = parsePattern('...');

  assert.equal(pattern.test('...'), true);
  assert.equal(pattern.test('Ján z dvora.'), false);
  assert.equal(parsePattern('3-rybá (x)').test('LytaRyta Hochbatnica 3-rybá (x)'), true);
});

test('text between slashes is a case-sensitive regular expression', () => {
  const pattern = parsePattern('/^Berg$/');

  assert.equal(pattern.test('Berg'), true);
  assert.equal(pattern.test('berg'), false);
  assert.equal(pattern.test('Bergman'), false);
});

test('flags after the closing slash apply', () => {
  const pattern = parsePattern('/^lyta zkrach/i');

  assert.equal(pattern.test('Lyta ZkrachZneuzNasranAChudobna'), true);
  assert.equal(pattern.test('LytaRyta Hochbatnica 3-rybá'), false);
});

test('the g and y flags are dropped, so a name matches every time', () => {
  const pattern = parsePattern('/Berg/gy');

  assert.equal(pattern.flags, '');
  assert.equal(pattern.test('Berg'), true);
  assert.equal(pattern.test('Berg'), true);
});

test('a slash without a closing one is plain text', () => {
  const pattern = parsePattern('/Berg');

  assert.equal(pattern.test('x/berg'), true);
  assert.equal(pattern.test('Berg'), false);
});

test('an invalid regular expression returns its error', () => {
  const result = parsePattern('/[a-/');

  assert.equal(result.name, 'SyntaxError');
  assert.match(result.message, /Invalid regular expression/);
  assert.equal(parsePattern('/Berg/x').name, 'SyntaxError');
});
