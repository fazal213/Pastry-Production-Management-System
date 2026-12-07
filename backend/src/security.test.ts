import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, makeToken, digest } from './security';
test('salted hashes verify correctly; same password does not yield same hash', () => { const a = hashPassword('ExampleTestPassword!'), b = hashPassword('ExampleTestPassword!'); assert.notEqual(a, b); assert.equal(verifyPassword('ExampleTestPassword!', a), true); assert.equal(verifyPassword('wrong', a), false); assert.equal(verifyPassword('x', 'invalid'), false); });
test('reset tokens are unique and hashed', () => { const a = makeToken(), b = makeToken(); assert.match(a, /^[a-f0-9]{64}$/); assert.notEqual(a, b); assert.notEqual(digest(a), a); assert.equal(digest(a).length, 64); });
