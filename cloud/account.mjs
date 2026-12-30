import {randomBytes, createHash, scrypt as scryptCallback, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';

const derive = promisify(scryptCallback);
const hash = value => createHash('sha256').update(value).digest('hex');
const reserved = 'recovery:';
const invalid = 'Confira o e-mail e o código de recuperação.';
const passwordValid = p => typeof p === 'string' && p.length >= 8 && p.length <= 200;

// Recovery digests have a separate namespace, so they can never be authenticated
// by sessionToken or used as classroom keys. Only one code is valid per account.
export async function manageAccount({req, query, authUser, fail, action, input}) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim();
  const [attempt] = await query(`INSERT INTO ag_rate_limits(key,window_start,count)
    VALUES ($1,now(),1) ON CONFLICT(key) DO UPDATE SET
    count = CASE WHEN ag_rate_limits.window_start < now()-interval '5 minutes' THEN 1 ELSE ag_rate_limits.count+1 END,
    window_start = CASE WHEN ag_rate_limits.window_start < now()-interval '5 minutes' THEN now() ELSE ag_rate_limits.window_start END
    RETURNING count`, [hash('account:' + ip)]);
  if (attempt.count > 15) fail(429,'Aguarde alguns minutos e tente novamente.');
  if (!input || typeof input !== 'object') fail(400,'Confira os campos preenchidos.');
  if (action !== 'code' && !passwordValid(input.newPassword)) fail(400,'Use uma senha de 8 a 200 caracteres.');
  let user;
  if (action === 'reset') {
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const code = typeof input.code === 'string' ? input.code.replace(/[\s-]/g,'').toLowerCase() : '';
    if (!email || email.length > 200 || !/^[0-9a-f]{64}$/.test(code)) fail(403,invalid);
    // The latest expiry wins even if two requests to replace the code overlapped.
    [user] = await query(`SELECT u.id,u.salt FROM ag_users u
      WHERE u.email=$1 AND $2=(SELECT token_hash FROM ag_sessions
        WHERE user_id=u.id AND token_hash LIKE 'recovery:%' AND expires_at>now()
        ORDER BY expires_at DESC,token_hash DESC LIMIT 1)`,[email,reserved+hash(code)]);
    if (!user) fail(403,invalid);
    user.key = reserved+hash(code);
  } else {
    user = await authUser();
    if (!passwordValid(input.currentPassword) ||
        !timingSafeEqual(await derive(input.currentPassword,user.salt,64),Buffer.from(user.password_hash,'hex')))
      fail(403,'Confira sua senha atual.');
    if (action === 'code') {
      const code = randomBytes(32).toString('hex');
      const [record] = await query(`WITH removed AS (
          DELETE FROM ag_sessions WHERE user_id=$1 AND token_hash LIKE 'recovery:%'
        ) INSERT INTO ag_sessions(token_hash,user_id,expires_at)
          SELECT $2,id,now()+interval '365 days' FROM ag_users WHERE id=$1 AND salt=$3
          RETURNING expires_at`,[user.id,reserved+hash(code),user.salt]);
      if (!record) fail(409,'Entre novamente na sua conta.');
      return {code:code.match(/.{8}/g).join('-'),expiresAt:record.expires_at};
    }
  }
  const salt = randomBytes(24).toString('hex');
  const updated = (await derive(input.newPassword,salt,64)).toString('hex');
  // Atomic compare-and-set and revocation. Concurrent redemptions cannot
  // both change the password. Room encryption material is never touched.
  const [result] = await query(`WITH changed AS (
      UPDATE ag_users u SET password_hash=$3,salt=$4
      WHERE u.id=$1 AND u.salt=$2 AND ($5::text IS NULL OR $5=(
        SELECT token_hash FROM ag_sessions WHERE user_id=u.id
          AND token_hash LIKE 'recovery:%' AND expires_at>now()
          ORDER BY expires_at DESC,token_hash DESC LIMIT 1))
      RETURNING u.id
    ), revoked AS (
      DELETE FROM ag_sessions WHERE user_id IN (SELECT id FROM changed)
    ) SELECT id FROM changed`,[user.id,user.salt,updated,salt,user.key||null]);
  if (!result) fail(403,invalid);
  return {ok:true};
}
