// The public page and the account dialog share the classroom's existing authentication.
(() => {
  const dialog = $('accessDialog'), form = $('authForm'), invite = $('inviteCode');
  const submit = $('accessSubmit'), swap = $('accessSwitch');
  const info = $('duetInfo');
  if (roomId) document.body.classList.add('class-entry');

  const signOut = $('signOut');
  const createRoom = $('createForm').querySelector('.create-room');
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
        signedIn(await api('auth', data, true));
      } catch (error) {
        $('accessError').textContent = error.message;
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
