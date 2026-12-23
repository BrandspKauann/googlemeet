import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {createApp} from './server.mjs';
import {createCloudHandler} from './cloud/handler.mjs';

for (const backend of ['local', 'cloud']) {
  async function setup(t) {
    const previous = process.env.TEACHER_INVITE_CODE;
    t.after(() => {
      if (previous === undefined) delete process.env.TEACHER_INVITE_CODE;
      else process.env.TEACHER_INVITE_CODE = previous;
    });

    let app;
    if (backend === 'local') {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aula-invite-'));
      t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
      app = createApp(dir);
    } else {
      const db = new PGlite();
      t.after(() => db.close());
      await db.exec(fs.readFileSync(new URL('./db/schema.sql', import.meta.url), 'utf8'));
      app = http.createServer(createCloudHandler(() => db));
    }
    await new Promise(resolve => app.listen(0, '127.0.0.1', resolve));
    t.after(() => new Promise(resolve => app.close(resolve)));
    const base = 'http://127.0.0.1:' + app.address().port + '/api/';
    const inviteCode = '00123456';
    const credentials = {email: 'tutor+language@school.example', password: 'test-password'};
    const account = {mode: 'register', ...credentials, inviteCode};
    const auth = data => fetch(base + 'auth', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data)
    });
    return {base, inviteCode, credentials, account, auth};
  }

  test(backend + ' requires an exact teacher invitation only when creating accounts', async t => {
    const {base, inviteCode, credentials, account, auth} = await setup(t);

    delete process.env.TEACHER_INVITE_CODE;
    assert.equal((await auth(account)).status, 503);
    process.env.TEACHER_INVITE_CODE = 'misconfigured';
    assert.equal((await auth(account)).status, 503);
    process.env.TEACHER_INVITE_CODE = inviteCode;
    assert.ok(!(await (await fetch(base + 'config')).text()).includes(inviteCode));

    for (const code of [undefined, '', '00123455', Number(inviteCode), [inviteCode], inviteCode.slice(1)]) {
      const denied = await auth({...account, inviteCode: code});
      assert.equal(denied.status, 403);
      assert.equal(denied.headers.get('set-cookie'), null);
      assert.deepEqual(await denied.json(), {error: 'Código de convite inválido.'});
    }
    assert.equal((await auth({...account, password: 'short'})).status, 400);
    assert.equal((await auth({...account, email: 'invalid'})).status, 400);
    const accepted = await auth(account);
    assert.equal(accepted.status, 200);
    assert.ok(accepted.headers.get('set-cookie'));
    assert.deepEqual(await accepted.json(), {name: 'Professor'});
    assert.equal((await auth({...account, inviteCode: ''})).status, 403);
    assert.equal((await auth(account)).status, 409);
    assert.equal((await auth({...account, email: 'other@example.org'})).status, 200);

    delete process.env.TEACHER_INVITE_CODE;
    assert.equal((await auth({mode: 'login', ...credentials})).status, 200);
  });

  test(backend + ' logout ends only the current session and keeps the teacher account', async t => {
    const {base, inviteCode, credentials, account, auth} = await setup(t);
    process.env.TEACHER_INVITE_CODE = inviteCode;
    const login = {mode: 'login', ...credentials};
    const session = async data => {
      const response = await auth(data);
      assert.equal(response.status, 200);
      return response.headers.get('set-cookie').split(';')[0];
    };
    const me = cookie => fetch(base + 'me', {headers: {cookie}});
    const first = await session(account);
    const other = await session(login);
    assert.notEqual(first, other);

    assert.equal((await fetch(base + 'logout', {headers: {cookie: first}})).status, 405);
    assert.equal((await me(first)).status, 200);
    // Cover a normal sign-out, a retry with the expired session and a request without a cookie.
    for (const headers of [{cookie: first}, {cookie: first}, {}]) {
      const response = await fetch(base + 'logout', {method: 'POST', headers});
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {ok: true});
      const cookie = response.headers.get('set-cookie');
      assert.match(cookie, /^session=;/);
      assert.match(cookie, /;\s*Max-Age=0(?:;|$)/i);
      assert.match(cookie, /;\s*Path=\/(?:;|$)/i);
      assert.match(cookie, /;\s*HttpOnly(?:;|$)/i);
      assert.equal((await me(first)).status, 401);
      assert.equal((await me(other)).status, 200);
    }
    const fresh = await session(login);
    assert.deepEqual(await (await me(fresh)).json(), {name: 'Professor', email: credentials.email});
  });
}
