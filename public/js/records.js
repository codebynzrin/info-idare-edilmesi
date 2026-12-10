'use strict';

/**
 * Məlumat qeydlərinin idarəsi: siyahı, əlavə etmə, redaktə, silmə.
 * Bütün əməliyyatlar /api/records üzərindən gedir və server tərəfində
 * yalnız cari istifadəçinin qeydləri ilə məhdudlaşır.
 */
const Records = (() => {
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

  const IMPORT_MAX_BYTES = 4 * 1024 * 1024;
  const IMPORT_EXTENSIONS = ['.csv', '.xlsx', '.xlsm'];
  const TEMPLATE_NAME = 'isci-melumatlari-numune.csv';

  const state = {
    list: [],
    filter: '',
    mode: 'all',
    editId: null,
    deleteId: null,
  };

  let onChange = () => {};
  const el = {};

  const FIELD_LABELS = {
    firstName: 'Ad',
    lastName: 'Soyad',
    email: 'E-poçt',
    phone: 'Telefon',
    address: 'Ünvan',
    note: 'Əlavə məlumat',
  };

  /* ------------------------- Köməkçilər ------------------------- */

  function cacheElements() {
    el.form = document.querySelector('[data-record-form]');
    el.formAlert = document.querySelector('[data-record-alert]');
    el.formSubmit = document.querySelector('[data-record-submit]');
    el.search = document.querySelector('[data-records-search]');
    el.tbody = document.querySelector('[data-records-body]');
    el.empty = document.querySelector('[data-records-empty]');
    el.count = document.querySelector('[data-records-count]');
    el.tableWrap = document.querySelector('[data-records-table-wrap]');
    el.refresh = document.querySelector('[data-records-refresh]');
    el.hint = document.querySelector('[data-list-hint]');

    el.editModal = document.querySelector('[data-edit-modal]');
    el.editForm = document.querySelector('[data-edit-form]');
    el.editAlert = document.querySelector('[data-edit-alert]');
    el.editSubmit = document.querySelector('[data-edit-submit]');

    el.deleteModal = document.querySelector('[data-delete-modal]');
    el.deleteName = document.querySelector('[data-delete-name]');
    el.deleteAlert = document.querySelector('[data-delete-alert]');
    el.deleteConfirm = document.querySelector('[data-delete-confirm]');

    el.importForm = document.querySelector('[data-import-form]');
    el.importDrop = document.querySelector('[data-import-drop]');
    el.importFile = document.querySelector('[data-import-file]');
    el.importFilename = document.querySelector('[data-import-filename]');
    el.importAlert = document.querySelector('[data-import-alert]');
    el.importErrors = document.querySelector('[data-import-errors]');
    el.importSubmit = document.querySelector('[data-import-submit]');
    el.importTemplate = document.querySelector('[data-import-template]');
  }

  function toggleSpinner(button, visible) {
    if (!button) return;
    const spinner = button.querySelector('[data-spinner]');
    if (spinner) spinner.hidden = !visible;
    button.disabled = visible;
  }

  function readForm(form) {
    const data = new FormData(form);
    return {
      firstName: String(data.get('firstName') || '').trim(),
      lastName: String(data.get('lastName') || '').trim(),
      email: String(data.get('email') || '').trim(),
      phone: String(data.get('phone') || '').trim(),
      address: String(data.get('address') || '').trim(),
      note: String(data.get('note') || '').trim(),
    };
  }

  /**
   * Client-side yoxlama — server tərəfindəki qaydaların sürətli əksidir.
   */
  function validate(payload) {
    const errors = [];

    if (payload.firstName.length < 2) {
      errors.push({ field: 'firstName', message: 'Ad ən azı 2 simvol olmalıdır.' });
    }

    if (payload.lastName.length < 2) {
      errors.push({ field: 'lastName', message: 'Soyad ən azı 2 simvol olmalıdır.' });
    }

    if (!payload.email) {
      errors.push({ field: 'email', message: 'E-poçt ünvanı tələb olunur.' });
    } else if (!EMAIL_PATTERN.test(payload.email)) {
      errors.push({ field: 'email', message: 'Düzgün e-poçt ünvanı daxil edin.' });
    }

    const digits = payload.phone.replace(/\D/g, '');
    if (!payload.phone) {
      errors.push({ field: 'phone', message: 'Telefon nömrəsi tələb olunur.' });
    } else if (digits.length < 7 || digits.length > 15) {
      errors.push({ field: 'phone', message: 'Telefon nömrəsi 7-15 rəqəmdən ibarət olmalıdır.' });
    }

    if (payload.address.length > 200) {
      errors.push({ field: 'address', message: 'Ünvan 200 simvoldan çox ola bilməz.' });
    }

    if (payload.note.length > 500) {
      errors.push({ field: 'note', message: 'Əlavə məlumat 500 simvoldan çox ola bilməz.' });
    }

    return errors;
  }

  function errorSummary(errors) {
    if (!errors.length) return 'Daxil edilən məlumatlar düzgün deyil.';
    return `Zəhmət olmasa yoxlayın: ${errors.map((error) => FIELD_LABELS[error.field] || error.field).join(', ')}.`;
  }

  /* ------------------------- Cədvəl ------------------------- */

  function visibleRecords() {
    const query = state.filter.trim().toLowerCase();
    if (!query) return state.list;

    return state.list.filter((record) =>
      [record.fullName, record.email, record.phone, record.address, record.note]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }

  function cell(value, fallback = '—') {
    const text = String(value ?? '').trim();
    if (!text) return `<span class="cell-muted">${fallback}</span>`;
    return Ui.escapeHtml(text);
  }

  function renderRows() {
    const rows = visibleRecords();

    el.tbody.innerHTML = rows
      .map(
        (record) => `
        <tr data-id="${record.id}">
          <td>
            <span class="cell-strong">${cell(record.fullName)}</span>
          </td>
          <td>${cell(record.email)}</td>
          <td>${cell(record.phone)}</td>
          <td class="cell-clip">${cell(record.address, 'Boş')}</td>
          <td class="cell-clip">${cell(record.note, 'Boş')}</td>
          <td class="cell-date">${Ui.formatDate(record.updatedAt || record.createdAt)}</td>
          <td class="col-actions">
            <button class="btn btn-xs btn-outline" type="button" data-action="edit" data-id="${record.id}">Redaktə</button>
            <button class="btn btn-xs btn-danger-ghost" type="button" data-action="delete" data-id="${record.id}">Sil</button>
          </td>
        </tr>`
      )
      .join('');

    if (rows.length === 0) {
      el.tableWrap.hidden = true;
      el.empty.hidden = false;

      const title = el.empty.querySelector('strong');
      const description = el.empty.querySelector('p');
      const addButton = el.empty.querySelector('[data-goto="add"]');

      if (state.list.length === 0) {
        title.textContent = 'Hələ məlumat əlavə edilməyib';
        description.textContent =
          'İlk müştəri qeydini yaratmaq üçün «Məlumat əlavə et» bölməsinə keçin.';
        addButton.hidden = false;
      } else {
        title.textContent = 'Axtarışa uyğun qeyd tapılmadı';
        description.textContent = 'Axtarış sözünü dəyişdirin və ya siyahını yeniləyin.';
        addButton.hidden = true;
      }
    } else {
      el.empty.hidden = true;
      el.tableWrap.hidden = false;
    }

    el.count.textContent = `${state.list.length} qeyd`;
  }

  function renderAll() {
    renderRows();
  }

  /* ------------------------- Modallar ------------------------- */

  function openModal(modal) {
    if (!modal) return;
    modal.hidden = false;
    document.body.classList.add('modal-open');
    const firstField = modal.querySelector('input, textarea');
    if (firstField) window.setTimeout(() => firstField.focus(), 40);
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove('modal-open');
  }

  function openEditModal(record) {
    state.editId = record.id;

    el.editForm.elements.firstName.value = record.firstName;
    el.editForm.elements.lastName.value = record.lastName;
    el.editForm.elements.email.value = record.email;
    el.editForm.elements.phone.value = record.phone;
    el.editForm.elements.address.value = record.address || '';
    el.editForm.elements.note.value = record.note || '';

    Ui.clearFieldErrors(el.editForm);
    Ui.clearAlert(el.editAlert);
    toggleSpinner(el.editSubmit, false);
    openModal(el.editModal);
  }

  /**
   * Analiz bölməsindən birbaşa redaktə: qeyd siyahıda olmasa serverdən alınır.
   */
  async function openEditById(id) {
    let record = state.list.find((item) => item.id === id);

    if (!record) {
      const result = await Api.record(id);

      if (result.status === 401) {
        window.location.href = '/login.html';
        return;
      }

      if (!result.ok) {
        showToast(result.data?.message || 'Məlumatı yükləmək mümkün olmadı.', 'error');
        return;
      }

      record = result.data.record;
    }

    openEditModal(record);
  }

  function openDeleteModal(record) {
    state.deleteId = record.id;
    el.deleteName.textContent = record.fullName;
    Ui.clearAlert(el.deleteAlert);
    toggleSpinner(el.deleteConfirm, false);
    el.deleteConfirm.querySelector('[data-delete-text]').textContent = 'Bəli, sil';
    openModal(el.deleteModal);
  }

  /* ------------------------- Şəbəkə ------------------------- */

  async function loadRecords() {
    const result = await Api.records();

    if (result.status === 401) {
      window.location.href = '/login.html';
      return false;
    }

    if (!result.ok) {
      Ui.setAlert(el.formAlert, result.data?.message || 'Məlumatları yükləmək mümkün olmadı.', 'error');
      return false;
    }

    state.list = result.data.records || [];
    renderAll();
    return true;
  }

  async function refresh() {
    const loaded = await loadRecords();
    if (loaded) onChange();
    return loaded;
  }

  /* ------------------------- Hadisələr ------------------------- */

  function bindEvents() {
    el.form.addEventListener('submit', async (event) => {
      event.preventDefault();
      Ui.clearFieldErrors(el.form);
      Ui.clearAlert(el.formAlert);

      const payload = readForm(el.form);
      const errors = validate(payload);

      if (errors.length) {
        Ui.showErrors(el.form, errors);
        Ui.setAlert(el.formAlert, errorSummary(errors), 'error');
        return;
      }

      toggleSpinner(el.formSubmit, true);
      const result = await Api.createRecord(payload);
      toggleSpinner(el.formSubmit, false);

      if (result.status === 401) {
        window.location.href = '/login.html';
        return;
      }

      if (!result.ok) {
        if (Array.isArray(result.data?.errors)) Ui.showErrors(el.form, result.data.errors);
        Ui.setAlert(el.formAlert, result.data?.message || 'Məlumat əlavə etmək mümkün olmadı.', 'error');
        return;
      }

      el.form.reset();
      Ui.setAlert(el.formAlert, 'Yeni məlumat uğurla əlavə edildi.', 'success');
      await refresh();
      el.form.elements.firstName.focus();
    });

    el.form.addEventListener('reset', () => {
      Ui.clearFieldErrors(el.form);
      Ui.clearAlert(el.formAlert);
    });

    el.search.addEventListener('input', () => {
      state.filter = el.search.value;
      renderRows();
    });

    el.refresh.addEventListener('click', async () => {
      el.refresh.disabled = true;
      await refresh();
      el.refresh.disabled = false;
    });

    el.tbody.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (!button) return;

      const record = state.list.find((item) => item.id === button.dataset.id);
      if (!record) return;

      if (button.dataset.action === 'edit') openEditModal(record);
      if (button.dataset.action === 'delete') openDeleteModal(record);
    });

    // Modal bağlama düymələri
    document.querySelectorAll('[data-modal-close]').forEach((node) => {
      node.addEventListener('click', () => closeModal(node.closest('.modal')));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      document.querySelectorAll('.modal:not([hidden])').forEach((modal) => closeModal(modal));
    });

    // Redaktə formu
    el.editForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!state.editId) return;

      Ui.clearFieldErrors(el.editForm);
      Ui.clearAlert(el.editAlert);

      const payload = readForm(el.editForm);
      const errors = validate(payload);

      if (errors.length) {
        Ui.showErrors(el.editForm, errors);
        Ui.setAlert(el.editAlert, errorSummary(errors), 'error');
        return;
      }

      toggleSpinner(el.editSubmit, true);
      const result = await Api.updateRecord(state.editId, payload);
      toggleSpinner(el.editSubmit, false);

      if (result.status === 401) {
        window.location.href = '/login.html';
        return;
      }

      if (!result.ok) {
        if (Array.isArray(result.data?.errors)) Ui.showErrors(el.editForm, result.data.errors);
        Ui.setAlert(el.editAlert, result.data?.message || 'Dəyişiklikləri yadda saxlamaq mümkün olmadı.', 'error');
        return;
      }

      closeModal(el.editModal);
      state.editId = null;
      await refresh();
      showToast('Məlumat uğurla yeniləndi.');
    });

    // Silmə təsdiqi
    el.deleteConfirm.addEventListener('click', async () => {
      if (!state.deleteId) return;

      Ui.clearAlert(el.deleteAlert);
      toggleSpinner(el.deleteConfirm, true);

      const result = await Api.deleteRecord(state.deleteId);
      toggleSpinner(el.deleteConfirm, false);

      if (result.status === 401) {
        window.location.href = '/login.html';
        return;
      }

      if (!result.ok) {
        Ui.setAlert(el.deleteAlert, result.data?.message || 'Məlumatı silmək mümkün olmadı.', 'error');
        return;
      }

      closeModal(el.deleteModal);
      state.deleteId = null;
      await refresh();
      showToast('Məlumat silindi.');
    });
  }

  /* ------------------------- Excel/CSV yükləmə ------------------------- */

  function selectedImportFile() {
    return el.importFile && el.importFile.files ? el.importFile.files[0] : null;
  }

  function showImportFileName() {
    const file = selectedImportFile();

    if (!el.importFilename) return;

    if (!file) {
      el.importFilename.hidden = true;
      el.importFilename.textContent = '';
      return;
    }

    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    el.importFilename.hidden = false;
    el.importFilename.textContent = `${file.name} · ${sizeKb} KB`;
  }

  function clearImportErrors() {
    if (!el.importErrors) return;
    el.importErrors.hidden = true;
    el.importErrors.innerHTML = '';
  }

  function showImportErrors(errors) {
    if (!el.importErrors || !Array.isArray(errors) || errors.length === 0) return;

    el.importErrors.hidden = false;
    el.importErrors.innerHTML = `
      <strong>Yüklənməyən sətirlər:</strong>
      <ul>
        ${errors
          .map((error) => `<li>Sətir ${Number(error.row)}: ${Ui.escapeHtml(error.message)}</li>`)
          .join('')}
      </ul>`;
  }

  function downloadTemplate() {
    const rows = [
      ['Ad', 'Soyad', 'E-poçt', 'Telefon', 'Ünvan', 'Əlavə məlumat'],
      ['Aysel', 'Məmmədova', 'aysel@example.com', '0501234567', 'Bakı, Nizami küç. 10', 'Mühasibat'],
      ['Rəşad', 'Əliyev', 'rashad@example.com', '0557654321', '', 'Satış'],
    ];

    const csv = `\uFEFF${rows
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
      .join('\r\n')}`;

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = TEMPLATE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function bindImportEvents() {
    if (!el.importForm || !el.importFile) return;

    el.importFile.addEventListener('change', () => {
      Ui.clearAlert(el.importAlert);
      clearImportErrors();
      showImportFileName();
    });

    if (el.importDrop) {
      el.importDrop.addEventListener('dragover', (event) => {
        event.preventDefault();
        el.importDrop.classList.add('is-over');
      });

      el.importDrop.addEventListener('dragleave', () => {
        el.importDrop.classList.remove('is-over');
      });

      el.importDrop.addEventListener('drop', (event) => {
        event.preventDefault();
        el.importDrop.classList.remove('is-over');

        const file = event.dataTransfer?.files?.[0];
        if (!file) return;

        const transfer = new DataTransfer();
        transfer.items.add(file);
        el.importFile.files = transfer.files;

        Ui.clearAlert(el.importAlert);
        clearImportErrors();
        showImportFileName();
      });
    }

    el.importForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      Ui.clearAlert(el.importAlert);
      clearImportErrors();

      const file = selectedImportFile();

      if (!file) {
        Ui.setAlert(el.importAlert, 'Əvvəlcə CSV və ya Excel faylı seçin.', 'error');
        return;
      }

      const name = file.name.toLowerCase();
      const extensionOk = IMPORT_EXTENSIONS.some((extension) => name.endsWith(extension));

      if (!extensionOk) {
        Ui.setAlert(el.importAlert, 'Yalnız .csv və ya .xlsx faylı yükləmək olar.', 'error');
        return;
      }

      if (file.size > IMPORT_MAX_BYTES) {
        Ui.setAlert(el.importAlert, 'Fayl 4 MB-dan böyükdür. Faylı kiçildin.', 'error');
        return;
      }

      toggleSpinner(el.importSubmit, true);
      const result = await Api.importRecords(file);
      toggleSpinner(el.importSubmit, false);

      if (result.status === 401) {
        window.location.href = '/login.html';
        return;
      }

      if (!result.ok) {
        Ui.setAlert(
          el.importAlert,
          result.data?.message || 'Faylı yükləmək mümkün olmadı.',
          'error'
        );
        showImportErrors(result.data?.errors);
        return;
      }

      const imported = Number(result.data?.imported || 0);
      const failed = Number(result.data?.failed || 0);

      Ui.setAlert(
        el.importAlert,
        failed > 0
          ? `${imported} məlumat əlavə edildi, ${failed} sətir yüklənmədi.`
          : `${imported} məlumat uğurla əlavə edildi.`,
        'success'
      );

      showImportErrors(result.data?.errors);

      el.importForm.reset();
      showImportFileName();

      await refresh();
    });

    el.importTemplate?.addEventListener('click', downloadTemplate);
  }

  /**
   * Siyahı bölməsi üçün qısa məlumat zolağı (redaktə/sil rejimləri).
   */
  function setMode(mode) {
    state.mode = mode;

    if (!el.hint) return;

    if (mode === 'edit') {
      el.hint.hidden = false;
      el.hint.className = 'list-hint is-edit';
      el.hint.innerHTML =
        '<strong>Redaktə rejimi:</strong> dəyişmək istədiyiniz qeydin sətrində «Redaktə» düyməsini seçin.';
    } else if (mode === 'delete') {
      el.hint.hidden = false;
      el.hint.className = 'list-hint is-delete';
      el.hint.innerHTML =
        '<strong>Silinmə rejimi:</strong> silmək istədiyiniz qeydin sətrində «Sil» düyməsini seçin. Əməliyyat təsdiq tələb edir.';
    } else {
      el.hint.hidden = true;
      el.hint.innerHTML = '';
    }
  }

  function showToast(message, type = 'success') {
    if (window.Dashboard && typeof window.Dashboard.toast === 'function') {
      window.Dashboard.toast(message, type);
    }
  }

  /* ------------------------- İlkin qurulum ------------------------- */

  function init(options = {}) {
    onChange = typeof options.onChange === 'function' ? options.onChange : () => {};
    cacheElements();

    if (!el.form || !el.tbody) return;

    bindEvents();
    bindImportEvents();
    loadRecords().then((loaded) => {
      if (loaded) onChange();
    });
  }

  return { init, refresh, setMode, openEditById };
})();

window.Records = Records;
