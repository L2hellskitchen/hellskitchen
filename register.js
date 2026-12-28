'use strict';
(() => {
  const endpoint = 'https://l2hellskitchen.duckdns.org/api/register.php';
  const form = document.getElementById('form-registro');
  const login = document.getElementById('login');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const confirmation = document.getElementById('confirm-password');
  const toggle = document.getElementById('toggle-password');
  const submit = document.getElementById('submit-register');
  const status = document.getElementById('register-status');
  let busy = false;
  function show(kind, message) {
    status.dataset.kind = kind;
    status.textContent = message;
  }
  function validateMatch() {
    confirmation.setCustomValidity(confirmation.value === password.value ? '' : 'Las contraseñas no coinciden.');
  }
  function setPasswordVisibility(visible) {
    password.type = confirmation.type = visible ? 'text' : 'password';
    toggle.textContent = visible ? 'Ocultar' : 'Mostrar';
    toggle.setAttribute('aria-pressed', String(visible));
  }
  password.addEventListener('input', validateMatch);
  confirmation.addEventListener('input', validateMatch);
  toggle.addEventListener('click', () => setPasswordVisibility(password.type === 'password'));
  submit.disabled = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    login.value = login.value.trim();
    email.value = email.value.trim();
    validateMatch();
    if (!form.reportValidity()) return;
    if (!/^[A-Za-z0-9_]{4,14}$/.test(login.value) || password.value.length < 6 || password.value.length > 16) {
      show('error', 'Revisá el usuario y la longitud de la contraseña.');
      return;
    }
    busy = true;
    submit.disabled = true;
    submit.textContent = 'Creando cuenta…';
    form.setAttribute('aria-busy', 'true');
    show('pending', 'Enviando la solicitud de registro…');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: login.value, password: password.value, email: email.value }),
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        signal: controller.signal
      });
      let data = null;
      try { data = await response.json(); } catch { /* Respuestas inesperadas. */ }
      if (response.ok && data?.ok === true) {
        form.reset();
        confirmation.setCustomValidity('');
        setPasswordVisibility(false);
        show('success', 'Cuenta creada correctamente. Ya tenés tu cuenta de juego.');
      } else if (response.status === 429) {
        show('error', 'Demasiados intentos. Esperá un momento antes de volver a intentar.');
      } else if (response.status === 409) {
        show('error', 'No se pudo registrar la cuenta con esos datos. Si ya tenés una cuenta, no es necesario registrarte nuevamente.');
      } else if (response.status === 400 || response.status === 422) {
        show('error', 'El servidor rechazó los datos. Revisá los campos e intentá nuevamente.');
      } else if (response.status === 401 || response.status === 403) {
        show('error', 'El registro no está disponible en este momento.');
      } else {
        show('error', 'No se pudo confirmar el registro. Si el problema persiste, consultá con el administrador.');
      }
    } catch {
      show('error', 'No se pudo confirmar el registro por un problema de conexión. Esperá antes de volver a intentarlo.');
    } finally {
      clearTimeout(timeout);
      busy = false;
      submit.disabled = false;
      submit.textContent = 'Crear cuenta';
      form.removeAttribute('aria-busy');
    }
  });
})();
