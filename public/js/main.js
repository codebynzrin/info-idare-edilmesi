'use strict';

/* Ümumi UI davranışları: ilin göstərilməsi, şifrə göstərmə, sessiya naviqasiyası */

(function initYear() {
  document.querySelectorAll('[data-year]').forEach((node) => {
    node.textContent = String(new Date().getFullYear());
  });
})();

(function initPasswordToggles() {
  document.querySelectorAll('[data-toggle-for]').forEach((button) => {
    const input = document.getElementById(button.dataset.toggleFor);
    if (!input) return;

    button.addEventListener('click', () => {
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      button.textContent = isHidden ? 'Gizlət' : 'Göstər';
      button.setAttribute('aria-label', isHidden ? 'Şifrəni gizlət' : 'Şifrəni göstər');
      input.focus();
    });
  });
})();

/**
 * Ana səhifədə istifadəçi artıq daxil olubsa "Panelim" düyməsini göstəririk.
 */
(async function initSessionNav() {
  const nav = document.querySelector('[data-session-nav]');
  if (!nav || !window.Api) return;

  const { ok } = await Api.me();
  if (!ok) return;

  nav.innerHTML = `
    <a class="btn btn-ghost" href="/dashboard.html">Panelim</a>
    <a class="btn btn-outline" href="/login.html">Hesab dəyiş</a>
  `;
})();
