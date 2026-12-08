'use strict';

/* Giriş səhifəsi */

const loginForm = document.getElementById('loginForm');

const formAlert = loginForm.querySelector('[data-form-alert]');
const submitButton = loginForm.querySelector('[data-submit]');
const submitText = loginForm.querySelector('[data-submit-text]');
const spinner = loginForm.querySelector('[data-spinner]');

function clearErrors() {
  loginForm.querySelectorAll('.form-group').forEach((group) => {
    group.classList.remove('has-error');
  });
  loginForm.querySelectorAll('[data-error-for]').forEach((node) => {
    node.textContent = '';
  });
  formAlert.hidden = true;
  formAlert.textContent = '';
}

function showAlert(message, type = 'error') {
  formAlert.textContent = message;
  formAlert.className = `form-alert is-${type}`;
  formAlert.hidden = false;
}

function showFieldErrors(errors = []) {
  errors.forEach((error) => {
    if (!error.field) return;

    const input = loginForm.elements[error.field];
    const messageNode = loginForm.querySelector(`[data-error-for="${error.field}"]`);
    const group = input ? input.closest('.form-group') : null;

    if (messageNode) {
      messageNode.textContent = error.message;
    }
    if (group) {
      group.classList.add('has-error');
    }
  });
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  submitText.textContent = isLoading ? 'Yoxlanılır…' : 'Daxil ol';
  spinner.hidden = !isLoading;
}

loginForm.addEventListener('input', (event) => {
  const group = event.target.closest('.form-group');
  if (group) {
    group.classList.remove('has-error');
    const node = group.querySelector('[data-error-for]');
    if (node) node.textContent = '';
  }
});

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();

  const payload = {
    email: loginForm.elements.email.value,
    password: loginForm.elements.password.value,
  };

  const clientErrors = [];

  if (!payload.email.trim()) {
    clientErrors.push({ field: 'email', message: 'E-poçt tələb olunur.' });
  }
  if (!payload.password) {
    clientErrors.push({ field: 'password', message: 'Şifrə tələb olunur.' });
  }

  if (clientErrors.length > 0) {
    showFieldErrors(clientErrors);
    showAlert('Zəhmət olmasa e-poçt və şifrəni daxil edin.');
    return;
  }

  setLoading(true);

  const result = await Api.login(payload);

  setLoading(false);

  if (result.ok) {
    showAlert(result.data.message || 'Sistemə uğurla daxil oldunuz.', 'success');
    window.location.href = '/dashboard.html';
    return;
  }

  const errors = result.data?.errors || [];

  if (errors.length > 0) {
    showFieldErrors(errors);
  }

  showAlert(result.data?.message || 'Giriş alınmadı. Yenidən yoxlayın.');
});
