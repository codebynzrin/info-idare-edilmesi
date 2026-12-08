'use strict';

/**
 * Frontend üçün kiçik UI köməkçiləri (tarix formatı, xəta göstərmə, escape).
 */
const Ui = {
  dateFormatter: new Intl.DateTimeFormat('az-AZ', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }),

  dateTimeFormatter: new Intl.DateTimeFormat('az-AZ', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }),

  formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : this.dateFormatter.format(date);
  },

  formatDateTime(value) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : this.dateTimeFormatter.format(date);
  },

  initials(firstName = '', lastName = '') {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || '--';
  },

  escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  /* ------------------- Xəta və bildirişlər ------------------- */

  clearFieldErrors(form) {
    if (!form) return;
    form.querySelectorAll('.form-group.has-error').forEach((group) => {
      group.classList.remove('has-error');
    });
    form.querySelectorAll('[data-error-for]').forEach((node) => {
      node.textContent = '';
    });
  },

  showErrors(form, errors = []) {
    if (!form) return;
    this.clearFieldErrors(form);

    errors.forEach((error) => {
      const group = form.querySelector(`[data-field="${error.field}"]`);
      const message = form.querySelector(`[data-error-for="${error.field}"]`);

      if (group) group.classList.add('has-error');
      if (message) message.textContent = error.message;
    });
  },

  setAlert(node, message, type = 'error') {
    if (!node) return;
    node.textContent = message;
    node.className = `form-alert is-${type}`;
    node.hidden = false;
  },

  clearAlert(node) {
    if (!node) return;
    node.textContent = '';
    node.hidden = true;
  },

  setBusy(button, busy, busyText = 'Gözləyin…') {
    if (!button) return;

    const label = button.querySelector('[data-submit-text]');

    if (busy) {
      button.dataset.idleText = label ? label.textContent : button.textContent;
      button.disabled = true;
      if (label) label.textContent = busyText;
    } else {
      button.disabled = false;
      if (label) label.textContent = button.dataset.idleText || label.textContent;
    }
  },
};

window.Ui = Ui;
