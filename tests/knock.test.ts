import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoomCode } from '../src/knock.ts';

const ORIGIN = 'https://hunch.futile.studio';

test('a scanned QR yields a room code only from our own link or a bare code', () => {
  assert.equal(parseRoomCode('https://hunch.futile.studio/?room=abcd', ORIGIN), 'ABCD');
  assert.equal(parseRoomCode('  wxyz ', ORIGIN), 'WXYZ');
  assert.equal(parseRoomCode('https://evil.example/?room=ABCD', ORIGIN), null);
  assert.equal(parseRoomCode('https://hunch.futile.studio/?room=AB1D', ORIGIN), null);
  assert.equal(parseRoomCode('https://hunch.futile.studio/', ORIGIN), null);
  assert.equal(parseRoomCode('WIFI:S:Net;T:WPA;P:pw;;', ORIGIN), null);
  assert.equal(parseRoomCode('ABCDE', ORIGIN), null);
});
