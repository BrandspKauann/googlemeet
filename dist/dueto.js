// The public page and the account dialog share the classroom's existing authentication.
(() => {
  const dialog = $('accessDialog'), form = $('authForm'), invite = $('inviteCode');
  const submit = $('accessSubmit'), swap = $('accessSwitch');
  const info = $('duetInfo');
  if (roomId) document.body.classList.add('class-entry');

  const signOut = $('signOut');
  const createRoom = $('createForm').querySelector('.create-room');
  const language = $('teacherLanguage'), target = $('targetLanguage');
  const text = (pt, zh) => document.documentElement.lang.startsWith('zh') ? zh : pt;
  const lastPair = document.createElement('button');
  lastPair.id = 'lastLessonLanguages';
  lastPair.type = 'button';
  lastPair.hidden = true;
  lastPair.dataset.userContent = 'true';
  language.closest('fieldset').append(lastPair);
  const title = $('roomTitle');
  let accountKey, previousPair, previousTitle, edited = false, titleEdited = false, fromHistory = false;
  const validPair = pair => Array.isArray(pair) && pair.length === 2 &&
    [language, target].every((field, i) => [...field.options].some(option => option.value === pair[i]));
  function updateLastPair() {
    lastPair.hidden = !previousPair;
    if (!previousPair) return;
    lastPair.disabled = previousPair[0] === language.value && previousPair[1] === target.value &&
      (!previousTitle || previousTitle === title.value);
    if (previousTitle) {
      lastPair.textContent = lastPair.disabled ? text('Configuração aplicada', '已沿用课堂设置') :
        fromHistory ? text('Repetir configuração escolhida', '使用所选课堂设置') : text('Repetir última configuração', '沿用上次课堂设置');
      lastPair.title = text('Usar o mesmo título e os mesmos idiomas em uma nova sala','在新课堂中沿用标题和语言设置');
    } else {
      lastPair.textContent = lastPair.disabled ? text('Idiomas da última aula aplicados', '已沿用上次的课堂语言') :
        text('Repetir idiomas da última aula', '使用上次的课堂语言');
      lastPair.title = '';
    }
  }
  function applyPair(pair) {
    [language.value, target.value] = pair;
    $('yueHint').hidden = !pair.includes('yue');
    updateLastPair();
  }
  const defaults = () => document.documentElement.lang.startsWith('zh') ? ['zh', 'pt'] : ['pt', 'zh'];
  title.addEventListener('input', () => { titleEdited = true; updateLastPair(); });
  lastPair.onclick = () => {
    if (!previousPair) return;
    edited = true;
    if (previousTitle) { title.value = previousTitle; titleEdited = true; }
    applyPair(previousPair);
  };
  for (const field of [language, target]) field.addEventListener('change', () => {
    edited = true;
    updateLastPair();
  });
  new MutationObserver(() => {
    if (!edited && !previousPair) applyPair(defaults());
    else updateLastPair();
  }).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  async function keyFor(email) {
    if (!email) return null;
    try {
      const input = new TextEncoder().encode('aula:languages:' + email.trim().toLowerCase());
      const digest = await crypto.subtle.digest('SHA-256', input);
      return 'aula:languages:' + [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, '0')).join('');
    } catch { return null; }
  }
  // Only language codes are cached. Titles come from the authenticated owner's
  // metadata, and are applied only on explicit request (here or in My Classes).
  window.lessonPreferences = {
    async signIn(email) {
      edited = titleEdited = fromHistory = false;
      previousPair = previousTitle = null;
      title.value = text('Minha aula','我的课堂');
      applyPair(defaults());
      let requested;
      try {
        requested = window.sessionStorage.getItem('aula:setup');
        window.sessionStorage.removeItem('aula:setup');
      } catch {}
      if (!/^[a-f0-9]{48}$/.test(requested || '')) requested = null;
      const pending = accountKey = keyFor(email);
      const key = await pending;
      if (pending !== accountKey) return;
      try {
        const saved = key && JSON.parse(localStorage.getItem(key));
        if (validPair(saved)) {
          previousPair = saved;
          if (!edited) applyPair(saved);
          else updateLastPair();
        }
      } catch { /* Private browsing may disallow storage. */ }
      if (typeof api !== 'function' || !email) return;
      try {
        const {lesson} = await api('history/template' + (requested ? '?lesson=' + requested : ''),undefined,true);
        if (pending !== accountKey || roomId) return;
        if (!lesson) return;
        const pair = [lesson.teacher_language, lesson.student_language];
        if (!validPair(pair)) throw Error();
        previousPair = pair;
        previousTitle = typeof lesson.title === 'string' ? lesson.title.slice(0,100) : null;
        fromHistory = !!requested;
        if (requested && previousTitle && !titleEdited) title.value = previousTitle;
        if (!edited) applyPair(pair);
        else updateLastPair();
      } catch {
        if (requested && pending === accountKey && !roomId) $('lobbyStatus').textContent =
          text('Não foi possível repetir a configuração. Confira os campos antes de criar a aula.', '无法沿用课堂设置，请在创建课堂前检查各项内容。');
      }
    },
    async remember() {
      const pair = [language.value, target.value];
      const key = await accountKey;
      if (key && validPair(pair)) {
        try { localStorage.setItem(key, JSON.stringify(pair)); } catch { /* Optional. */ }
      }
    }
  };
  signOut.onclick = async () => {
    if (createRoom.disabled || signOut.disabled) return;
    signOut.disabled = createRoom.disabled = true;
    $('lobbyStatus').textContent = '';
    try {
      await api('logout', {}, true);
      location.replace('/');
    } catch {
      $('lobbyStatus').textContent = 'Não foi possível sair da conta. Tente novamente.';
      signOut.disabled = createRoom.disabled = false;
    }
  };

  function showAccess(mode) {
    const registering = mode === 'register';
    if (submit.disabled) return;
    setPasswordVisible(false);
    $('signupInvite').hidden = !registering;
    invite.disabled = !registering;
    invite.required = registering;
    invite.value = '';
    passwordField.autocomplete = registering ? 'new-password' : 'current-password';
    passwordField.placeholder = registering ? '8 a 200 caracteres' : 'Sua senha';
    submit.value = mode;
    submit.textContent = registering ? 'Criar conta' : 'Entrar';
    swap.textContent = registering ? 'Já tenho conta' : 'Criar conta';
    $('accessTitle').textContent = registering ? 'Criar conta' : 'Acesso do professor';
    $('accessError').textContent = '';
    if (!dialog.open) dialog.showModal();
    $('email').focus();
  }

  document.querySelectorAll('[data-access]').forEach(button => {
    button.onclick = () => showAccess(button.dataset.access);
  });
  swap.onclick = () => showAccess(submit.value === 'login' ? 'register' : 'login');
  dialog.addEventListener('close', () => {
    form.reset();
    setPasswordVisible(false);
    $('accessError').textContent = '';
  });
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const data = {mode: submit.value, email: $('email').value.trim(), password: passwordField.value};
    if (data.mode === 'register') data.inviteCode = invite.value;
    setPasswordVisible(false);
    $('accessError').textContent = '';
    swap.disabled = true;
    await busy(submit, async () => {
      try {
        const user = await api('auth', data, true);
        signedIn({...user, email: data.email});
      } catch (error) {
        const messages = {
          400: 'Use e-mail válido e senha de 8 a 200 caracteres.',
          401: 'E-mail ou senha incorretos.',
          403: data.mode === 'register' ? 'Código de convite inválido.' : null,
          409: 'Esta conta já existe. Use Entrar.',
          429: 'Muitas tentativas. Aguarde um minuto.'
        };
        $('accessError').textContent = messages[error.status] || text('Não foi possível acessar sua conta agora. Tente novamente.', '暂时无法访问您的账号，请稍后重试。');
        if (error.status === 403 && data.mode === 'register') invite.select();
      } finally {
        swap.disabled = false;
      }
    });
  };
  document.querySelectorAll('[data-info]').forEach(button => {
    button.onclick = () => {
      const panel = button.dataset.info;
      for (const id of ['steps', 'resources', 'faq']) $(id).hidden = panel !== id;
      $('duetInfoHeading').textContent = {steps:'Como funciona', resources:'Recursos', faq:'Dúvidas'}[panel];
      info.showModal();
    };
  });
  for (const modal of [dialog, info]) {
    modal.querySelector('.duet-close').onclick = () => modal.close();
    modal.addEventListener('click', e => {
      if (e.target !== modal) return;
      const rect = modal.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) modal.close();
    });
  }
})();
