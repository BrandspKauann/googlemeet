export function sessionToken(req) {
  return req.headers.cookie?.match(/(?:^|;\s*)session=([a-f0-9]{48})(?:;|$)/)?.[1];
}

export function setSessionCookie(req, res, token = '') {
  const secure = !!process.env.VERCEL || req.headers['x-forwarded-proto'] === 'https' || req.headers.origin?.startsWith('https:');
  const age = token ? 86400 : 0;
  res.setHeader('Set-Cookie', `session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${secure ? '; Secure' : ''}`);
}
