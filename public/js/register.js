'use strict';

/* Qeydiyyat səhifəsi */

const registerForm = document.getElementById('registerForm');

const formAlert = registerForm.querySelector('[data-form-alert]');
const submitButton = registerForm.querySelector('[data-submit]');
const submitText = registerForm.querySelector('[data-submit-text]');
const spinner = registerForm.querySelector('[data-spinner]');
const strengthBar = registerForm.querySelector('[data-strength-bar]');
const strengthText = registerForm.querySelector('[data-strength-text]');

function clearErrors() {
  registerForm.querySelectorAll('.form-group').forEach((group) => {
    group.classList.remove('has-error');
  });
  registerForm.querySelectorAll('[data-error-for]').forEach((node) => {
    node.textContent = '';
  });
  hideAlert();
}

function showAlert(message, type = 'error') {
  formAlert.textContent = message;
  formAlert.className = `form-alert is-${type}`;
  formAlert.hidden = false;
}

function hideAlert() {
  formAlert.hidden = true;
  formAlert.textContent = '';
}

function showFieldErrors(errors = []) {
  let firstField = null;

  errors.forEach((error) => {
    if (!error.field) return;

    const input = registerForm.elements[error.field];
    const messageNode = registerForm.querySelector(`[data-error-for="${error.field}"]`);
    const group = input ? input.closest('.form-group') : null;

    if (messageNode) {
      messageNode.textContent = error.message;
    }

    if (group) {
      group.classList.add('has-error');
    }

    if (!firstField && input) {
      firstField = input;
    }
  });

  if (firstField) {
    firstField.focus();
  }
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  submitText.textContent = isLoading ? 'Göndərilir…' : 'Hesab yarat';
  spinner.hidden = !isLoading;
}

function getPasswordScore(password) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Za-zƏəÖöÜüĞğŞşÇçİı]/.test(password) && /\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9ƏəÖöÜüĞğŞşÇçİı]/.test(password)) score += 1;
  return Math.min(score, 4);
}

function updateStrength() {
  const password = registerForm.elements.password.value;
  const score = getPasswordScore(password);

  const map = [
    { width: '0%', color: '#e5e8f2', text: 'Şifrə: hərf və rəqəm ehtiva etməlidir' },
    { width: '25%', color: '#dc2626', text: 'Zəif şifrə' },
    { width: '50%', color: '#b45309', text: 'Orta şifrə' },
    { width: '75%', color: '#0e9f8e', text: 'Yaxşı şifrə' },
    { width: '100%', color: '#15803d', text: 'Güclü şifrə' },
  ];

  const state = password.length === 0 ? map[0] : map[score];

  strengthBar.style.width = state.width;
  strengthBar.style.backgroundColor = state.color;
  strengthText.textContent = state.text;
}

registerForm.elements.password.addEventListener('input', updateStrength);
registerForm.addEventListener('input', (event) => {
  const group = event.target.closest('.form-group');
  if (group) {
    group.classList.remove('has-error');
    const node = group.querySelector('[data-error-for]');
    if (node) node.textContent = '';
  }
});

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();

  const payload = {
    firstName: registerForm.elements.firstName.value,
    lastName: registerForm.elements.lastName.value,
    email: registerForm.elements.email.value,
    phone: registerForm.elements.phone.value,
    password: registerForm.elements.password.value,
    confirmPassword: registerForm.elements.confirmPassword.value,
  };

  const clientErrors = [];

  if (!payload.firstName.trim()) {
    clientErrors.push({ field: 'firstName', message: 'Ad tələb olunur.' });
  }
  if (!payload.lastName.trim()) {
    clientErrors.push({ field: 'lastName', message: 'Soyad tələb olunur.' });
  }
  if (!payload.email.trim()) {
    clientErrors.push({ field: 'email', message: 'E-poçt tələb olunur.' });
  }
  if (!payload.phone.trim()) {
    clientErrors.push({ field: 'phone', message: 'Telefon nömrəsi tələb olunur.' });
  }
  if (!payload.password) {
    clientErrors.push({ field: 'password', message: 'Şifrə tələb olunur.' });
  } else if (payload.password.length < 8) {
    clientErrors.push({ field: 'password', message: 'Şifrə ən azı 8 simvol olmalıdır.' });
  }
  if (payload.confirmPassword !== payload.password) {
    clientErrors.push({ field: 'confirmPassword', message: 'Şifrələr bir-biri ilə uyğun gəlmir.' });
  }

  if (clientErrors.length > 0) {
    showFieldErrors(clientErrors);
    showAlert('Daxil edilən məlumatlarda çatışmazlıq var.');
    return;
  }

  setLoading(true);

  const result = await Api.register(payload);

  setLoading(false);

  if (result.ok) {
    showAlert(result.data.message || 'Qeydiyyat uğurla tamamlandı.', 'success');
    registerForm.reset();
    updateStrength();

    setTimeout(() => {
      window.location.href = '/dashboard.html';
    }, 700);

    return;
  }

  const errors = result.data?.errors || [];

  if (errors.length > 0) {
    showFieldErrors(errors);
  }

  showAlert(result.data?.message || 'Qeydiyyat alınmadı. Yenidən yoxlayın.');
});
