import { timingSafeEqual } from 'node:crypto';

// Keep both the configured code and the submitted code as strings, including leading zeroes.
export function requireTeacherInvite(value, fail) {
  const expected = process.env.TEACHER_INVITE_CODE;
  const valid = code => typeof code === 'string' && /^\d{8}$/.test(code);
  if (!valid(expected)) fail(503, 'Cadastro temporariamente indisponível.');
  if (!valid(value) || !timingSafeEqual(Buffer.from(value), Buffer.from(expected))) {
    fail(403, 'Código de convite inválido.');
  }
}
