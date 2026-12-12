import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { after, before, test } from 'node:test';
import pg from 'pg';
import { createApp } from '../app.js';
import { openDatabase } from '../db.js';
import { copyOldData } from '../lib/copyOldData.js';
import { createVault, hashPassword } from '../lib/crypto.js';
import { ENV_FILE } from '../lib/env.js';
import { adminRepository } from '../repositories/admin.js';
import { oldDataFolder } from './oldData.js';

/* Each run gets its own schema inside the InfoPad database and removes it afterwards. Real data is in another schema. */
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
const databaseUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;

const PASSWORD = 'blue-Kettle-42';
const baseConfig = { databaseUrl, production: false, origin: 'http://localhost:5173', secure: false, dataKey: randomBytes(32), trustProxy: 0, rateLimits: false };
let main, db, base;

async function newSchema() {
  const schema = `test_${randomBytes(6).toString('hex')}`;
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  await client.query(`CREATE SCHEMA ${schema}`);
  await client.end();
  return schema;
}
async function start(overrides = {}) {
  const schema = overrides.schema ?? await newSchema();
  const built = await createApp({ ...baseConfig, schema, ...overrides });
  const listening = await new Promise(resolve => { const s = built.app.listen(0, '127.0.0.1', () => resolve(s)); });
  return { ...built, schema, server: listening, url: `http://127.0.0.1:${listening.address().port}/api` };
}
async function stop(s) {
  s.server.closeAllConnections();
  await new Promise(resolve => s.server.close(resolve));
  await s.db.run(`DROP SCHEMA ${s.schema} CASCADE`);
  await s.close();
}

before(async () => {
  main = await start();
  ({ db, url: base } = main);
});
after(() => stop(main));

/** A tiny browser: remembers its session cookie. */
function client(url = base) {
  let cookie = '';
  return async (method, route, body, headers = {}) => {
    const res = await fetch(url + route, {
      method,
      headers: { 'x-requested-with': 'infopad', ...(cookie && { cookie }), ...(body && !Buffer.isBuffer(body) && { 'content-type': 'application/json' }), ...headers },
      body: Buffer.isBuffer(body) ? body : body && JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const type = res.headers.get('content-type') || '';
    return { status: res.status, headers: res.headers, setCookie: set, data: type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()) };
  };
}
async function newUser(username) {
  const call = client();
  assert.equal((await call('POST', '/auth/signup', { username, mobile: '9876501234', password: PASSWORD })).status, 201);
  assert.equal((await call('POST', '/auth/login', { username, password: PASSWORD })).status, 200);
  return call;
}
const sampleNote = (categoryId, extra = {}) => ({ categoryId, title: 'Secret plan', text: 'hidden words', html: '<p>hidden words</p>', collaborators: [], ...extra });
const WAV = Buffer.concat([Buffer.from('RIFF\0\0\0\0WAVEfmt '), randomBytes(200)]);
const META = { 'x-voice-meta': JSON.stringify({ duration: 1.5, peaks: Array(40).fill(0.5) }), 'content-type': 'audio/wav' };

test('passwords are stored as Argon2id hashes and mobile numbers are encrypted', async () => {
  await newUser('hash.check');
  const row = await db.get("SELECT * FROM users WHERE username = 'hash.check'");
  assert.match(row.password_hash, /^argon2id\$19456\$2\$1\$/);
  assert.ok(!Buffer.from(row.mobile).includes('9876501234'));
});

test('weak, common and malformed sign-ups are refused', async () => {
  const call = client();
  const tryIt = body => call('POST', '/auth/signup', { username: 'someone', mobile: '9876501234', password: PASSWORD, ...body });
  for (const body of [{ password: 'short1' }, { password: 'onlyletters' }, { password: 'Password123' }, { password: 'someone2026' }, { mobile: '123' }, { username: 'a b' }, { username: { $ne: '' } }, { admin: true }]) {
    assert.equal((await tryIt(body)).status, 400, JSON.stringify(body));
  }
  for (const username of ['admin', 'demo', 'DEMO']) assert.equal((await tryIt({ username })).status, 409);
});

test('the session cookie is HttpOnly and SameSite=Strict, and only its hash is stored', async () => {
  await newUser('cookie.check');
  const call = client();
  const { setCookie } = await call('POST', '/auth/login', { username: 'cookie.check', password: PASSWORD });
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  assert.doesNotMatch(setCookie, /Max-Age/);
  const remembered = await client()('POST', '/auth/login', { username: 'cookie.check', password: PASSWORD, remember: true });
  assert.match(remembered.setCookie, /Max-Age=2592000/);
  const token = setCookie.split(';')[0].split('=')[1];
  assert.equal((await db.get('SELECT COUNT(*)::int AS n FROM sessions WHERE token_hash = $1', token)).n, 0);
});

test('an https site gets a Secure __Host- cookie, HSTS, and no demo account', async () => {
  const s = await start({ production: true, secure: true, origin: 'https://infopad.example' });
  try {
    const call = client(s.url);
    const from = { origin: 'https://infopad.example' };
    await call('POST', '/auth/signup', { username: 'live.user', mobile: '9876501234', password: PASSWORD }, from);
    const login = await call('POST', '/auth/login', { username: 'live.user', password: PASSWORD }, from);
    assert.match(login.setCookie, /^__Host-infopad=.*Path=\/.*Secure/);
    assert.ok(login.headers.get('strict-transport-security'));
    assert.equal((await call('POST', '/auth/login', { username: 'demo', password: 'demo1234' }, from)).status, 401);
    assert.equal((await call('POST', '/auth/logout', undefined, { origin: 'http://localhost:5173' })).status, 403);
  } finally {
    await stop(s);
  }
});

test('logging out ends the session on the server', async () => {
  const call = await newUser('logout.check');
  const other = client();
  const { setCookie } = await other('POST', '/auth/login', { username: 'logout.check', password: PASSWORD });
  const stolen = { cookie: setCookie.split(';')[0] };
  assert.equal((await client()('GET', '/workspace', undefined, stolen)).status, 200);
  await other('POST', '/auth/logout');
  assert.equal((await client()('GET', '/workspace', undefined, stolen)).status, 401);
  assert.equal((await call('GET', '/workspace')).status, 200);
});

test('five wrong passwords pause the account, even when sent at once', async () => {
  await newUser('lock.check');
  const guesses = await Promise.all(Array.from({ length: 12 }, () => client()('POST', '/auth/login', { username: 'lock.check', password: 'wrong-guess-1' })));
  assert.equal(guesses.filter(g => g.status === 401).length, 4);
  assert.equal(guesses.filter(g => g.status === 423).length, 8);
  const right = await client()('POST', '/auth/login', { username: 'lock.check', password: PASSWORD });
  assert.equal(right.status, 423);
  assert.ok(right.data.error.retryAfter > 290);
});

test('unknown and known usernames get the same login answers', async () => {
  await newUser('real.person');
  for (let i = 0; i < 6; i++) {
    const [known, unknown] = await Promise.all(['real.person', 'nobody.here'].map(username => client()('POST', '/auth/login', { username, password: 'wrong-guess-1' })));
    assert.equal(known.status, unknown.status);
    assert.equal(known.data.error.message, unknown.data.error.message);
  }
});

test('cross-site requests are blocked', async () => {
  const call = await newUser('csrf.check');
  assert.equal((await call('POST', '/categories', { names: ['Work'] }, { 'x-requested-with': '' })).status, 403);
  assert.equal((await call('POST', '/categories', { names: ['Work'] }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await call('POST', '/categories', { names: ['Work'] }, { origin: 'http://localhost:5173' })).status, 201);
});

test('everything except login needs a session', async () => {
  for (const [method, route] of [['GET', '/workspace'], ['POST', '/categories'], ['POST', '/notes'], ['GET', '/voices/x'], ['PATCH', '/notes/x'], ['POST', '/notes/x/trash'], ['DELETE', '/trash'], ['POST', '/reminders/read'], ['GET', '/nothing']]) {
    assert.equal((await client()(method, route, ['POST', 'PATCH'].includes(method) ? {} : undefined)).status, 401, route);
  }
});

test("one person cannot read or change another's data", async () => {
  const owner = await newUser('owner.one');
  const intruder = await newUser('intruder.one');
  const { id } = (await owner('POST', '/categories', { names: ['Private'] })).data;
  const theirs = (await intruder('POST', '/categories', { names: ['Mine'] })).data.id;
  const note = (await owner('POST', '/notes', sampleNote(id))).data;
  const voice = (await owner('POST', `/notes/${note.id}/voices`, WAV, META)).data;

  assert.equal((await intruder('GET', `/voices/${voice.id}`)).status, 404);
  assert.equal((await intruder('POST', `/notes/${note.id}/voices`, WAV, META)).status, 404);
  assert.equal((await intruder('POST', '/notes', sampleNote(id))).status, 404);
  assert.equal((await intruder('PATCH', `/categories/${id}`, { parentId: null })).status, 404);
  assert.equal((await intruder('PATCH', `/categories/${theirs}`, { parentId: id })).status, 404);
  const change = { ...sampleNote(theirs), version: null };
  assert.equal((await intruder('PATCH', `/notes/${note.id}`, change)).status, 404);
  assert.equal((await owner('PATCH', `/notes/${note.id}`, { ...change, categoryId: theirs })).status, 404);
  assert.equal((await intruder('POST', `/notes/${note.id}/trash`)).status, 404);
  assert.equal((await intruder('DELETE', `/voices/${voice.id}`)).status, 404);
  const { id: binned } = (await owner('POST', '/notes', sampleNote(id))).data;
  await owner('POST', `/notes/${binned}/trash`);
  assert.equal((await intruder('POST', `/notes/${binned}/restore`, {})).status, 404);
  assert.equal((await intruder('DELETE', `/notes/${binned}`)).status, 404);
  await intruder('DELETE', '/trash');
  await intruder('POST', '/reminders/read', { ids: [note.id] });
  assert.equal((await owner('GET', '/workspace')).data.trash.length, 1);
  const seen = (await intruder('GET', '/workspace')).data;
  assert.equal(seen.notes.length, 0);
  assert.deepEqual((await owner('GET', `/voices/${voice.id}`)).data, WAV);
});

test('notes and voice clips are encrypted in the database', async () => {
  const call = await newUser('disk.check');
  const { id } = (await call('POST', '/categories', { names: ['Diary'] })).data;
  const note = (await call('POST', '/notes', sampleNote(id, { title: 'Zebra-crossing' }))).data;
  const voice = (await call('POST', `/notes/${note.id}/voices`, WAV, META)).data;
  const { content } = await db.get('SELECT content FROM notes WHERE id = $1', note.id);
  assert.ok(!content.includes('Zebra-crossing') && !content.includes('hidden words'));
  assert.ok(!(await db.get('SELECT audio FROM voice_clips WHERE id = $1', voice.id)).audio.includes('WAVEfmt'));
  assert.equal((await call('GET', '/workspace')).data.notes[0].title, 'Zebra-crossing');
});

test('scripts are stripped from note text, formatting stays', async () => {
  const call = await newUser('xss.check');
  const { id } = (await call('POST', '/categories', { names: ['Web'] })).data;
  const html = '<h2 onclick="x()">Hi</h2><script>x()</script><img src=x onerror=x()><a href="javascript:x()">a</a><ul class="todo evil"><li class="done">ok</li></ul><span style="background-color: rgb(255, 242, 122); position: fixed">m</span>';
  const { html: clean } = (await call('POST', '/notes', sampleNote(id, { html }))).data;
  assert.equal(clean, '<h2>Hi</h2>a<ul class="todo"><li class="done">ok</li></ul><span style="background-color:rgb(255, 242, 122)">m</span>');
});

test('voice uploads must really be audio and within the size limit', async () => {
  const call = await newUser('voice.check');
  const { id } = (await call('POST', '/categories', { names: ['Audio'] })).data;
  const note = (await call('POST', '/notes', sampleNote(id))).data;
  const upload = (bytes, meta = META) => call('POST', `/notes/${note.id}/voices`, bytes, meta);
  assert.equal((await upload(Buffer.from('<html><script>alert(1)</script></html>'))).status, 415);
  assert.equal((await upload(Buffer.concat([WAV, Buffer.alloc(10 * 1024 * 1024)]))).status, 413);
  assert.equal((await upload(WAV, { 'x-voice-meta': '{"duration":9999,"peaks":[]}' })).status, 400);
  const saved = await upload(WAV);
  assert.equal(saved.status, 201);
  const played = await call('GET', `/voices/${saved.data.id}`);
  assert.equal(played.headers.get('content-type'), 'audio/wav');
  assert.equal(played.headers.get('x-content-type-options'), 'nosniff');
});

test('categories: levels are reused, and bad moves are refused', async () => {
  const call = await newUser('tree.check');
  const add = async names => (await call('POST', '/categories', { names })).data;
  const haldi = await add(['Personal', 'Marriage', 'Haldi']);
  assert.equal(haldi.created.length, 3);
  const again = await add(['personal', 'MARRIAGE', 'haldi!']);
  assert.deepEqual([again.id, again.created.length], [haldi.id, 0]);
  const [personal, marriage] = haldi.created;
  const work = (await add(['Work'])).id;
  const move = (id, parentId) => call('PATCH', `/categories/${id}`, { parentId });
  assert.equal((await move(personal.id, marriage.id)).data.error.code, 'inside_itself');
  assert.equal((await move(personal.id, personal.id)).data.error.code, 'inside_itself');
  assert.equal((await move(personal.id, work)).data.error.code, 'too_deep');
  const moved = (await move(marriage.id, work)).data.categories;
  assert.equal(moved.find(c => c.id === haldi.id).color, 1);
  await add(['Marriage']);
  assert.equal((await move(marriage.id, null)).data.error.code, 'exists');
  assert.equal((await call('POST', '/categories', { names: ['a', 'b', 'c', 'd'] })).status, 400);
  assert.equal((await call('POST', '/categories', { names: ['a/b'] })).status, 400);
});

test('repeated logins are rate limited, and errors never leak details', async () => {
  const s = await start({ rateLimits: true });
  try {
    const call = client(s.url);
    const codes = [];
    for (let i = 0; i < 16; i++) codes.push((await call('POST', '/auth/login', { username: 'x.y.z', password: 'nope' })).status);
    assert.equal(codes.at(-1), 429);
    const broken = await call('POST', '/auth/signup', undefined, { 'content-type': 'application/json' });
    assert.equal(broken.status, 400);
    assert.ok(!JSON.stringify(broken.data).includes('node_modules'));
    assert.equal(broken.headers.get('x-powered-by'), null);
    assert.match(broken.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  } finally {
    await stop(s);
  }
});

test('a wrong encryption key stops the server instead of corrupting data', async () => {
  const s = await start();
  await assert.rejects(createApp({ ...baseConfig, schema: s.schema, dataKey: randomBytes(32) }), /DATA_KEY does not match/);
  await stop(s);
});

test('requests that arrive together cannot break names or limits', async () => {
  const call = await newUser('race.check');
  const made = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/categories', { names: ['Trip', 'Goa'] })));
  assert.equal(new Set(made.map(r => r.data.id)).size, 1);
  const { id } = made[0].data;
  const note = (await call('POST', '/notes', sampleNote(id))).data;
  const uploads = await Promise.all(Array.from({ length: 14 }, () => call('POST', `/notes/${note.id}/voices`, WAV, META)));
  assert.equal(uploads.filter(r => r.status === 201).length, 10);
  const signups = await Promise.all(Array.from({ length: 4 }, () => client()('POST', '/auth/signup', { username: 'same.name', mobile: '9876501234', password: PASSWORD })));
  assert.deepEqual(signups.map(r => r.status).sort(), [201, 409, 409, 409]);
});

test('text that looks like SQL is only text', async () => {
  const call = await newUser('sql.check');
  const name = "x'); drop table notes; --";
  const { id, created } = (await call('POST', '/categories', { names: [name] })).data;
  assert.equal(created[0].name.toLowerCase(), name);
  assert.equal((await call('POST', '/notes', sampleNote(id))).status, 201);
  assert.equal((await client()('POST', '/auth/login', { username: "' OR 1=1 --", password: 'x' })).status, 401);
  assert.equal((await client()('POST', '/auth/login', { username: 'a\u0000b', password: 'x' })).status, 400);
});

test('data from the SQLite version is copied once, and still opens', async () => {
  const dataKey = randomBytes(32);
  const vault = createVault(dataKey);
  const old = await oldDataFolder(vault, PASSWORD, WAV);
  const schema = await newSchema();
  const copy = await openDatabase(databaseUrl, { schema });
  await assert.rejects(copyOldData(old.folder, copy, createVault(randomBytes(32))), /DATA_KEY/);
  assert.deepEqual(await copyOldData(old.folder, copy, vault), { accounts: 1, categories: 2, notes: 2, voices: 1 });
  assert.equal(await copyOldData(old.folder, copy, vault), null);
  await copy.close();
  old.remove();

  const s = await start({ schema, dataKey });
  try {
    const call = client(s.url);
    assert.equal((await call('POST', '/auth/login', { username: 'old.user', password: PASSWORD })).status, 200);
    const { notes, categories } = (await call('GET', '/workspace')).data;
    assert.deepEqual(notes.map(n => n.title), ['Second', 'First']);
    assert.equal(categories.find(c => c.name === 'Goa').parentId, categories.find(c => c.name === 'Trip').id);
    assert.deepEqual((await call('GET', `/voices/${notes[1].voices[0].id}`)).data, WAV);
  } finally {
    await stop({ ...s, schema });
  }
});

test('a saved note can be changed, and an old copy cannot overwrite it', async () => {
  const call = await newUser('edit.check');
  const { id } = (await call('POST', '/categories', { names: ['Work'] })).data;
  const other = (await call('POST', '/categories', { names: ['Home'] })).data.id;
  const note = (await call('POST', '/notes', sampleNote(id))).data;
  const second = (await call('POST', '/notes', sampleNote(id, { title: 'Newer' }))).data;
  const save = body => call('PATCH', `/notes/${note.id}`, { ...sampleNote(other, { title: 'Changed' }), version: 1, ...body });
  const saved = await save({ html: '<p>ok</p><script>x()</script>' });
  assert.equal(saved.status, 200);
  assert.deepEqual([saved.data.version, saved.data.title, saved.data.categoryId, saved.data.html], [2, 'Changed', other, '<p>ok</p>']);
  assert.deepEqual([(await save({ title: 'Stale' })).data.error.code, (await save({ title: 'Mine', version: null })).data.version], ['changed', 3]);
  assert.equal((await save({ version: undefined })).status, 400);
  const { notes } = (await call('GET', '/workspace')).data;
  assert.deepEqual(notes.map(n => [n.id, n.title]), [[note.id, 'Mine'], [second.id, 'Newer']]); // latest change first
  const { content } = await db.get('SELECT content FROM notes WHERE id = $1', note.id);
  assert.ok(!content.includes('Mine'));
});

test('voice clips can be removed, and played in parts', async () => {
  const call = await newUser('clip.check');
  const { id } = (await call('POST', '/categories', { names: ['Audio'] })).data;
  const note = (await call('POST', '/notes', sampleNote(id))).data;
  const voice = (await call('POST', `/notes/${note.id}/voices`, WAV, META)).data;
  const part = await call('GET', `/voices/${voice.id}`, undefined, { range: 'bytes=0-3' });
  assert.deepEqual([part.status, part.data.toString(), part.headers.get('content-range')], [206, 'RIFF', `bytes 0-3/${WAV.length}`]);
  assert.equal((await call('DELETE', `/voices/${voice.id}`)).status, 204);
  assert.equal((await call('GET', `/voices/${voice.id}`)).status, 404);
});

test('Trash keeps deleted notes for 30 days, then they are gone for good', async () => {
  const s = await start();
  try {
    const call = client(s.url);
    await call('POST', '/auth/signup', { username: 'trash.check', mobile: '9876501234', password: PASSWORD });
    await call('POST', '/auth/login', { username: 'trash.check', password: PASSWORD });
    const { id } = (await call('POST', '/categories', { names: ['Trip'] })).data;
    const make = async title => (await call('POST', '/notes', sampleNote(id, { title }))).data.id;
    const look = async () => {
      const { notes, trash } = (await call('GET', '/workspace')).data;
      return [notes.map(n => n.title).sort(), trash.map(n => n.title).sort()];
    };
    const [a, b, c] = [await make('A'), await make('B'), await make('C')];
    await call('POST', `/notes/${a}/voices`, WAV, META);
    assert.equal((await call('DELETE', `/notes/${a}`)).status, 404); // must go through Trash first
    for (const n of [a, b, c]) assert.equal((await call('POST', `/notes/${n}/trash`)).status, 200);
    assert.equal((await call('POST', `/notes/${a}/trash`)).status, 404);
    assert.deepEqual(await look(), [[], ['A', 'B', 'C']]);
    assert.equal((await call('PATCH', `/notes/${a}`, { ...sampleNote(id), version: null })).status, 404);
    assert.equal((await call('POST', `/notes/${a}/voices`, WAV, META)).status, 404);

    assert.equal((await call('POST', `/notes/${b}/restore`, {})).status, 204);
    const restored = (await call('GET', '/workspace')).data.notes[0];
    assert.deepEqual([restored.categoryId, restored.deletedAt], [id, null]);

    const age = (note, days) => s.db.run(`UPDATE notes SET deleted_at = now() - interval '${days} days' WHERE id = $1`, note);
    await age(a, 31);
    await age(c, 29);
    assert.deepEqual(await look(), [['B'], ['C']]); // hidden on time, before the clean-up
    assert.equal((await call('POST', `/notes/${a}/restore`, {})).status, 404);
    const restarted = await createApp({ ...baseConfig, schema: s.schema });
    await restarted.close();
    assert.deepEqual((await s.db.all('SELECT id FROM notes WHERE id = ANY($1::uuid[]) ORDER BY id', [a, b, c])).map(n => n.id), [b, c].sort());
    assert.equal((await s.db.get('SELECT COUNT(*)::int AS n FROM voice_clips')).n, 0);

    assert.equal((await call('DELETE', `/notes/${c}`)).status, 204);
    await call('POST', `/notes/${b}/trash`);
    assert.equal((await call('DELETE', '/trash')).status, 204);
    assert.deepEqual(await look(), [[], []]);
  } finally {
    await stop(s);
  }
});

test('reminders are saved, marked as read, and unread again when the time changes', async () => {
  const call = await newUser('remind.check');
  const { id } = (await call('POST', '/categories', { names: ['Work'] })).data;
  const remindAt = Date.now() + 3_600_000;
  const note = (await call('POST', '/notes', sampleNote(id, { remindAt }))).data;
  assert.deepEqual([note.remindAt, note.reminderReadAt], [remindAt, null]);
  const { readAt } = (await call('POST', '/reminders/read', { ids: [note.id] })).data;
  const save = async (version, at) => (await call('PATCH', `/notes/${note.id}`, { ...sampleNote(id), remindAt: at, version })).data;
  assert.equal((await save(1, remindAt)).reminderReadAt, readAt);
  assert.equal((await save(2, remindAt + 60_000)).reminderReadAt, null);
  assert.equal((await save(3, null)).remindAt, null);
  assert.equal((await call('POST', '/notes', sampleNote(id, { remindAt: 'tomorrow' }))).status, 400);
});

async function newAdmin(s = main) {
  const login = { username: 'super_test', password: 'long-Test-password-1' };
  await adminRepository(s.db).create(login.username, await hashPassword(login.password));
  return login;
}
/** Every cookie a response sets, as { name: value }. Cleared ones are ''. */
const cookiesOf = res => Object.fromEntries(res.headers.getSetCookie().map(c => c.split(';')[0].split(/=(.*)/s)));
const withCookies = cookies => ({ cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ') });

test('there can only be one super admin, and no account can become one', async () => {
  const login = await newAdmin();
  assert.equal(await adminRepository(db).create('second', 'x'), false);
  await assert.rejects(db.run("INSERT INTO super_admin (only_one, username, password_hash) VALUES (false, 'second', 'x')"));
  assert.equal((await client()('POST', '/auth/signup', { username: 'super_test', mobile: '9876501234', password: PASSWORD })).status, 409);
  const user = await newUser('not.admin');
  for (const route of ['/admin/overview', '/admin/users']) {
    assert.equal((await client()('GET', route)).status, 401);
    assert.equal((await user('GET', route)).status, 401);
  }
  assert.equal((await client()('POST', '/auth/login', login)).status, 401); // not a normal account either
  assert.equal((await client()('POST', '/admin/login', { username: 'not.admin', password: PASSWORD })).status, 401);

  const signedIn = await client()('POST', '/admin/login', login);
  assert.equal(signedIn.status, 204);
  assert.match(signedIn.headers.getSetCookie().find(c => c.startsWith('infopad-admin=') && !c.startsWith('infopad-admin=;')), /HttpOnly.*SameSite=Strict/);
  const session = { 'infopad-admin': cookiesOf(signedIn)['infopad-admin'] };
  const get = (route, cookies) => client()('GET', route, undefined, withCookies(cookies));
  assert.equal((await get('/admin/overview', session)).status, 200);
  assert.equal((await get('/workspace', session)).status, 401); // it opens no notes
  assert.equal((await get('/workspace', { infopad: session['infopad-admin'] })).status, 401);
  await client()('POST', '/admin/logout', undefined, withCookies(session));
  assert.equal((await get('/admin/users', session)).status, 401);
});

test('a remembered device signs in without the password until it is forgotten', async () => {
  const s = await start();
  try {
    const login = await newAdmin(s);
    const send = (method, route, cookies, body) => client(s.url)(method, route, body, withCookies(cookies));
    const plain = cookiesOf(await send('POST', '/admin/login', {}, login));
    assert.ok(!plain['infopad-admin-device']);
    assert.equal((await send('POST', '/admin/resume', plain)).status, 401);

    const res = await send('POST', '/admin/login', {}, { ...login, remember: true });
    const device = { 'infopad-admin-device': cookiesOf(res)['infopad-admin-device'] };
    assert.ok(res.headers.getSetCookie().some(c => /^infopad-admin-device=.+Max-Age=2592000.*HttpOnly/.test(c)));
    assert.equal((await s.db.get('SELECT COUNT(*)::int AS n FROM admin_devices WHERE token_hash = $1', device['infopad-admin-device'])).n, 0); // only its hash
    assert.equal((await send('GET', '/admin/overview', device)).status, 401); // the device token alone shows nothing
    await send('POST', '/admin/logout', { ...device, 'infopad-admin': cookiesOf(res)['infopad-admin'] });
    assert.deepEqual((await send('GET', '/admin/me', device)).data, { signedIn: false, remembered: true });

    const session = { 'infopad-admin': cookiesOf(await send('POST', '/admin/resume', device))['infopad-admin'] };
    const { signIns } = (await send('GET', '/admin/overview', session)).data;
    assert.deepEqual(signIns.map(x => x.result), ['remembered', 'ok', 'ok']);
    await send('POST', '/admin/forget', { ...device, ...session });
    assert.equal((await send('GET', '/admin/overview', session)).status, 401);
    assert.equal((await send('POST', '/admin/resume', device)).status, 401);

    const again = { 'infopad-admin-device': cookiesOf(await send('POST', '/admin/login', {}, { ...login, remember: true }))['infopad-admin-device'] };
    await adminRepository(s.db).replace('super_new', await hashPassword('another-Password-2'));
    assert.equal((await send('POST', '/admin/resume', again)).status, 401); // a new login forgets every device
    assert.equal((await send('POST', '/admin/login', {}, login)).status, 401);
    await adminRepository(s.db).replace('chosen.name', await hashPassword('another-Password-2'));
    assert.equal((await send('POST', '/admin/login', {}, { username: 'Chosen.Name', password: 'another-Password-2' })).status, 204);
    assert.equal((await client(s.url)('POST', '/auth/signup', { username: 'chosen.name', mobile: '9876501234', password: PASSWORD })).status, 409);
  } finally {
    await stop(s);
  }
});

test('the super admin session ends after 30 idle minutes, and after 8 hours', async () => {
  const s = await start();
  try {
    const session = cookiesOf(await client(s.url)('POST', '/admin/login', await newAdmin(s)));
    const status = async () => (await client(s.url)('GET', '/admin/users', undefined, withCookies({ 'infopad-admin': session['infopad-admin'] }))).status;
    const minutesLeft = async () => Math.round((await s.db.get('SELECT EXTRACT(EPOCH FROM expires_at - now())::float8 / 60 AS m FROM admin_sessions')).m);
    assert.equal(await minutesLeft(), 30);
    await s.db.run("UPDATE admin_sessions SET created_at = now() - interval '7 hours 50 minutes'");
    assert.equal(await status(), 200);
    assert.equal(await minutesLeft(), 10);
    await s.db.run("UPDATE admin_sessions SET expires_at = now() - interval '1 second'");
    assert.equal(await status(), 401);
  } finally {
    await stop(s);
  }
});

test('the dashboard shows totals, usernames and join dates, and nothing else about people', async () => {
  const s = await start();
  try {
    const login = await newAdmin(s);
    const join = async username => {
      const call = client(s.url);
      await call('POST', '/auth/signup', { username, mobile: '9876501234', password: PASSWORD });
      await call('POST', '/auth/login', { username, password: PASSWORD });
      return call;
    };
    const person = await join('count.me');
    await join('only.looking');
    const { id } = (await person('POST', '/categories', { names: ['Topsecret'] })).data;
    const note = (await person('POST', '/notes', sampleNote(id, {
      html: '<ul class="todo"><li>x</li></ul>', collaborators: [{ email: 'a@example.com', role: 'view' }, { email: 'b@example.com', role: 'edit' }],
    }))).data;
    await person('POST', '/notes', sampleNote(id));
    await person('POST', `/notes/${note.id}/voices`, WAV, META);
    assert.equal((await person('POST', '/usage', { feature: 'gmail' })).status, 204);
    assert.equal((await person('POST', '/usage', { feature: 'anything' })).status, 400);
    const demo = client(s.url);
    await demo('POST', '/auth/login', { username: 'demo', password: 'demo1234' });
    await demo('POST', '/usage', { feature: 'copy' });

    const session = withCookies({ 'infopad-admin': cookiesOf(await client(s.url)('POST', '/admin/login', login))['infopad-admin'] });
    const get = route => client(s.url)('GET', route, undefined, session);
    const { data } = await get('/admin/overview?days=7');
    assert.deepEqual(data.totals, { users: 2, notes: 2, categories: 1, voices: 1 });
    assert.equal(data.active, 2);
    assert.deepEqual(data.features, { notes: 1, categories: 1, checklists: 1, voice: 1, sharing: 1 });
    assert.deepEqual(data.sharing, { notes: 1, invites: 2, gmail: 1, copy: 0 });
    assert.equal(data.newUsers.length, 7);
    assert.deepEqual([data.newUsers.at(-1).count, data.newNotes.at(-1).count], [2, 2]);
    assert.equal((await get('/admin/overview?days=84')).data.newNotes.length, 84);

    const list = (await get('/admin/users')).data;
    assert.deepEqual(list.users.map(u => [Object.keys(u).join(), u.username]), [['username,joined', 'only.looking'], ['username,joined', 'count.me']]);
    const found = (await get('/admin/users?search=COUNT')).data;
    assert.deepEqual([found.users.length, found.found, found.total], [1, 1, 2]);
    assert.equal((await get('/admin/users?search=%25')).data.found, 0);
    assert.equal((await get('/admin/overview?days=9999')).status, 400);
    const everything = JSON.stringify([data, list]);
    for (const secret of ['Topsecret', 'Secret plan', 'hidden', 'example.com', '9876501234', '127.0.0.1', 'argon2id', id, note.id]) assert.ok(!everything.includes(secret), secret);
    const columns = await s.db.all("SELECT column_name AS c FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'usage_daily'", s.schema);
    assert.deepEqual(columns.map(x => x.c).sort(), ['day', 'feature', 'uses']);

    // Deleted notes: an anonymous count that stays after the note is gone. Undo takes it back, restoring later does not.
    const extra = [];
    for (const remindAt of [null, Date.now() + 3_600_000, Date.now() - 3_600_000]) extra.push((await person('POST', '/notes', sampleNote(id, { remindAt }))).data.id);
    const counts = async () => {
      const { totals, deleted, reminders } = (await get('/admin/overview?days=7')).data;
      return { notes: totals.notes, ...deleted, ...reminders };
    };
    assert.deepEqual(await counts(), { notes: 5, period: 0, ever: 0, inTrash: 0, set: 2, upcoming: 1 });
    await person('POST', `/notes/${extra[0]}/trash`);
    await person('POST', `/notes/${extra[0]}/restore`, { undo: true });
    assert.deepEqual(await counts(), { notes: 5, period: 0, ever: 0, inTrash: 0, set: 2, upcoming: 1 });
    for (const n of extra) await person('POST', `/notes/${n}/trash`);
    assert.deepEqual(await counts(), { notes: 2, period: 3, ever: 3, inTrash: 3, set: 0, upcoming: 0 });
    await person('DELETE', '/trash');
    await s.db.run("UPDATE usage_daily SET day = day - 20 WHERE feature = 'note_deleted'");
    assert.deepEqual(await counts(), { notes: 2, period: 0, ever: 3, inTrash: 0, set: 0, upcoming: 0 });
    const demoNote = (await demo('GET', '/workspace')).data.notes[0];
    await demo('POST', `/notes/${demoNote.id}/trash`);
    assert.equal((await counts()).ever, 3);

    // Notes from before this was tracked are worked out at the next start.
    await s.db.run('UPDATE notes SET has_checklist = NULL, invites = NULL');
    const restarted = await createApp({ ...baseConfig, schema: s.schema });
    await restarted.close();
    assert.deepEqual((await get('/admin/overview?days=7')).data.sharing, data.sharing);
    assert.deepEqual((await get('/admin/overview?days=7')).data.features, data.features);
  } finally {
    await stop(s);
  }
});

test('five wrong tries pause the super admin sign-in, and the normal login page cannot cause that', async () => {
  const s = await start();
  try {
    const login = await newAdmin(s);
    for (let i = 0; i < 6; i++) await client(s.url)('POST', '/auth/login', { username: `ADMIN:${login.username}`, password: 'x' });
    assert.equal((await client(s.url)('POST', '/admin/login', login)).status, 204);
    const tries = [];
    for (let i = 0; i < 6; i++) tries.push(await client(s.url)('POST', '/admin/login', { ...login, password: 'wrong' }));
    assert.deepEqual(tries.map(t => t.status), [401, 401, 401, 401, 423, 423]);
    assert.match(tries[0].data.error.message, /4 tries left/);
    assert.match(tries[3].data.error.message, /1 try left/);
    assert.equal((await client(s.url)('POST', '/admin/login', login)).status, 423);
    const events = (await s.db.all("SELECT event FROM security_events WHERE event LIKE 'admin%' ORDER BY id")).map(e => e.event);
    assert.deepEqual(events, ['admin_login', ...Array(4).fill('admin_login_failed'), 'admin_login_paused']);
  } finally {
    await stop(s);
  }
});
