'use strict';

/**
 * Müştəri panelinin əsas skripti:
 * naviqasiya, profil, statistikalar və analiz nəticələrinin göstərilməsi.
 */
const Dashboard = (() => {
  const SECTIONS = {
    home: { view: 'home' },
    profile: { view: 'profile' },
    add: { view: 'add' },
    list: { view: 'list' },
    edit: { view: 'list', mode: 'edit' },
    delete: { view: 'list', mode: 'delete' },
    analysis: { view: 'analysis' },
  };

  const TITLES = {
    home: 'Ana səhifə',
    profile: 'Profilim',
    add: 'Məlumat əlavə et',
    list: 'Məlumatlarım',
    edit: 'Məlumatları redaktə et',
    delete: 'Məlumatları sil',
    analysis: 'Analiz',
  };

  const COMPARE_FIELDS = [
    ['firstName', 'Ad'],
    ['lastName', 'Soyad'],
    ['email', 'E-poçt'],
    ['phone', 'Telefon'],
    ['address', 'Ünvan'],
    ['note', 'Əlavə məlumat'],
  ];

  const state = {
    user: null,
    analysis: null,
    section: 'home',
    toastTimer: null,
  };

  const el = {};

  function cacheElements() {
    el.loading = document.querySelector('[data-loading]');
    el.content = document.querySelector('[data-content]');
    el.alert = document.querySelector('[data-dashboard-alert]');
    el.title = document.querySelector('[data-page-title]');
    el.views = document.querySelectorAll('[data-view]');
    el.links = document.querySelectorAll('[data-target]');
    el.refreshAnalysis = document.querySelector('[data-analysis-refresh]');
    el.compareModal = document.querySelector('[data-compare-modal]');
    el.compareBody = document.querySelector('[data-compare-body]');
    el.compareSubtitle = document.querySelector('[data-compare-subtitle]');
  }

  function setText(selector, value) {
    document.querySelectorAll(selector).forEach((node) => {
      node.textContent = value;
    });
  }

  /* ------------------------- Naviqasiya ------------------------- */

  function setActiveLink(name) {
    el.links.forEach((link) => {
      link.classList.toggle('is-active', link.dataset.target === name);
    });
  }

  function setTitle(name) {
    if (!el.title) return;

    if (name === 'home' && state.user) {
      el.title.textContent = `Salam, ${state.user.firstName} 👋`;
      return;
    }

    el.title.textContent = TITLES[name] || 'Müştəri paneli';
  }

  function showSection(name, options = {}) {
    const section = SECTIONS[name] || SECTIONS.home;
    const resolvedName = SECTIONS[name] ? name : 'home';

    state.section = resolvedName;

    el.views.forEach((view) => {
      view.hidden = view.dataset.view !== section.view;
    });

    setActiveLink(resolvedName);
    setTitle(resolvedName);

    if (window.Records) {
      Records.setMode(section.mode || 'all');
    }

    if (!options.silent) {
      window.history.replaceState(null, '', `#${resolvedName}`);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ------------------------- Profil ------------------------- */

  function fillProfile(user) {
    setText('[data-user-firstname]', user.firstName);
    setText('[data-user-firstname-2]', user.firstName);
    setText('[data-user-lastname]', user.lastName);
    setText('[data-user-fullname]', `${user.firstName} ${user.lastName}`);
    setText('[data-user-email]', user.email);
    setText('[data-user-email-2]', user.email);
    setText('[data-user-phone]', user.phone);
    setText('[data-user-id]', user.id);
    setText('[data-user-initials]', Ui.initials(user.firstName, user.lastName));
    setText('[data-profile-initials]', Ui.initials(user.firstName, user.lastName));
    setText('[data-user-short]', `${user.firstName} ${user.lastName.charAt(0)}.`);
    setText('[data-registered-date]', Ui.formatDate(user.createdAt));
    setText('[data-last-login]', Ui.formatDateTime(user.lastLoginAt));
  }

  async function loadProfile() {
    const result = await Api.me();

    if (result.status === 401) {
      window.location.href = '/login.html';
      return false;
    }

    if (!result.ok || !result.data?.user) {
      if (el.loading) el.loading.hidden = true;
      toast(result.data?.message || 'Profil məlumatlarını yükləmək mümkün olmadı.', 'error');
      return false;
    }

    state.user = result.data.user;
    fillProfile(state.user);

    if (el.loading) el.loading.hidden = true;
    if (el.content) el.content.hidden = false;

    return true;
  }

  /* ------------------------- Statistikalar ------------------------- */

  function renderSummary(summary, duplicateStats) {
    const score = summary.qualityScore === null || summary.qualityScore === undefined
      ? '—'
      : `${summary.qualityScore}%`;

    // Ana səhifə kartları
    setText('[data-stat-records]', String(summary.totalRecords));
    setText('[data-stat-incomplete]', String(summary.incompleteRecords));
    setText('[data-stat-duplicates]', String(summary.duplicateRecords));
    setText('[data-stat-correct]', String(summary.correctRecords));
    setText('[data-profile-records]', String(summary.totalRecords));

    // Analiz kartları
    setText('[data-analysis-total]', String(summary.totalRecords));
    setText('[data-analysis-incomplete]', String(summary.incompleteRecords));
    setText('[data-analysis-duplicates]', String(summary.duplicateRecords));
    setText('[data-analysis-correct]', String(summary.correctRecords));
    setText('[data-analysis-score]', score);

    // Keyfiyyət zolağı
    setText('[data-quality-correct]', String(summary.correctRecords));
    setText('[data-quality-incomplete]', String(summary.incompleteRecords));
    setText('[data-quality-duplicate]', String(summary.duplicateRecords));
    setText('[data-quality-total]', String(summary.totalRecords));

    const bar = document.querySelector('[data-quality-bar]');
    if (bar) bar.style.width = `${summary.qualityScore ?? 0}%`;

    // Bölmə nişanları
    setText('[data-incomplete-badge]', `${summary.incompleteRecords} qeyd`);
    setText('[data-duplicates-badge]', `${summary.duplicateGroups} qrup`);

    if (duplicateStats) {
      setText('[data-dup-email]', String(duplicateStats.byEmail?.groups ?? 0));
      setText('[data-dup-email-records]', String(duplicateStats.byEmail?.records ?? 0));
      setText('[data-dup-phone]', String(duplicateStats.byPhone?.groups ?? 0));
      setText('[data-dup-phone-records]', String(duplicateStats.byPhone?.records ?? 0));
      setText('[data-dup-name]', String(duplicateStats.byName?.groups ?? 0));
      setText('[data-dup-name-records]', String(duplicateStats.byName?.records ?? 0));
    }
  }

  function renderLastRun(lastRun) {
    if (lastRun?.createdAt) {
      setText('[data-analysis-updated]', Ui.formatDateTime(lastRun.createdAt));
      setText('[data-analysis-duration]', `· ${lastRun.durationMs} ms`);
      return;
    }

    setText('[data-analysis-updated]', 'cari məlumatlara görə hesablanıb');
    setText('[data-analysis-duration]', '');
  }

  /* ------------------------- Natamam məlumatlar ------------------------- */

  function issueChip(issue) {
    if (issue.type === 'format') {
      return `<span class="chip chip-danger">${Ui.escapeHtml(issue.label)} — yanlış format</span>`;
    }

    return `<span class="chip ${issue.essential ? 'chip-danger' : 'chip-warn'}">${Ui.escapeHtml(
      issue.label
    )} çatışmır</span>`;
  }

  function renderIncomplete(items) {
    const body = document.querySelector('[data-incomplete-body]');
    const table = document.querySelector('[data-incomplete-table]');
    const empty = document.querySelector('[data-incomplete-empty]');
    if (!body) return;

    const critical = items.filter((item) => item.severity === 'critical').length;
    setText('[data-incomplete-critical]', String(critical));
    setText('[data-incomplete-warning]', String(items.length - critical));

    if (!items.length) {
      body.innerHTML = '';
      if (table) table.hidden = true;
      if (empty) empty.hidden = false;
      return;
    }

    if (table) table.hidden = false;
    if (empty) empty.hidden = true;

    body.innerHTML = items
      .map((item) => {
        const issues = [
          ...(item.missingFields || []).map((field) => ({ ...field, type: 'missing' })),
          ...(item.invalidFields || []).map((field) => ({ ...field, type: 'format' })),
        ];

        const chips = issues.map(issueChip).join('');
        const severity =
          item.severity === 'critical'
            ? '<span class="severity severity-critical">Kritik</span>'
            : '<span class="severity severity-warning">Tövsiyə</span>';

        return `
          <tr data-id="${item.id}">
            <td><span class="cell-strong">${Ui.escapeHtml(item.fullName)}</span></td>
            <td>${item.email ? Ui.escapeHtml(item.email) : '<span class="cell-muted">—</span>'}</td>
            <td>${item.phone ? Ui.escapeHtml(item.phone) : '<span class="cell-muted">—</span>'}</td>
            <td><div class="chip-list">${chips}</div></td>
            <td>${severity}</td>
            <td class="col-actions">
              <button class="btn btn-xs btn-outline" type="button" data-edit-record="${item.id}">Redaktə</button>
            </td>
          </tr>`;
      })
      .join('');
  }

  /* ------------------------- Təkrar məlumatlar ------------------------- */

  function renderDuplicates(groups) {
    const list = document.querySelector('[data-duplicates-list]');
    const empty = document.querySelector('[data-duplicates-empty]');
    if (!list) return;

    if (!groups.length) {
      list.innerHTML = '';
      if (empty) empty.hidden = false;
      return;
    }

    if (empty) empty.hidden = true;

    list.innerHTML = groups
      .map((group) => {
        const chips = group.matchedFields
          .map((field) => `<span class="chip chip-danger">${Ui.escapeHtml(field.label)}</span>`)
          .join('');

        const rows = group.records
          .map(
            (record) => `
            <tr>
              <td><span class="cell-strong">${Ui.escapeHtml(record.fullName)}</span></td>
              <td>${record.email ? Ui.escapeHtml(record.email) : '<span class="cell-muted">—</span>'}</td>
              <td>${record.phone ? Ui.escapeHtml(record.phone) : '<span class="cell-muted">—</span>'}</td>
              <td class="cell-clip">${record.address ? Ui.escapeHtml(record.address) : '<span class="cell-muted">—</span>'}</td>
              <td class="col-actions">
                <button class="btn btn-xs btn-outline" type="button" data-edit-record="${record.id}">Redaktə</button>
              </td>
            </tr>`
          )
          .join('');

        return `
          <article class="dup-group">
            <header class="dup-group-head">
              <div>
                <strong>${Ui.escapeHtml(group.label)}</strong>
                <div class="chip-list">${chips}</div>
              </div>
              <div class="dup-group-actions">
                <span class="pill pill-warn">${group.count} qeyd</span>
                <button class="btn btn-xs btn-outline" type="button" data-compare="${group.id}">Müqayisə et</button>
              </div>
            </header>

            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Ad, soyad</th>
                    <th>E-poçt</th>
                    <th>Telefon</th>
                    <th>Ünvan</th>
                    <th class="col-actions">Əməliyyat</th>
                  </tr>
                </thead>
                <tbody>${rows}</tbody>
              </table>
            </div>
          </article>`;
      })
      .join('');
  }

  /* ------------------------- Müqayisə ------------------------- */

  function openCompare(groupId) {
    const group = state.analysis?.duplicates?.find((item) => item.id === groupId);
    if (!group || !el.compareModal) return;

    const matches = group.matchedFields.map((field) => field.label).join(', ');
    el.compareSubtitle.textContent = `${group.count} qeyd müqayisə olunur · Uyğunluq: ${matches || '—'}`;

    const header = `
      <tr>
        <th>Sahə</th>
        ${group.records
          .map(
            (record, index) =>
              `<th>Qeyd ${index + 1}<br /><span class="th-sub">${Ui.escapeHtml(record.fullName)}</span></th>`
          )
          .join('')}
      </tr>`;

    const body = COMPARE_FIELDS.map(([field, label]) => {
      const values = group.records.map((record) => String(record[field] ?? '').trim());
      const allSame = values.length > 1 && values[0] !== '' && values.every((value) => value === values[0]);

      const cells = values
        .map((value) => {
          const className = allSame ? 'is-match' : 'is-diff';
          return `<td class="${className}">${value ? Ui.escapeHtml(value) : '<span class="cell-muted">—</span>'}</td>`;
        })
        .join('');

      return `<tr><th class="compare-field">${label}</th>${cells}</tr>`;
    }).join('');

    el.compareBody.innerHTML = `<table class="data-table compare-table"><thead>${header}</thead><tbody>${body}</tbody></table>`;
    el.compareModal.hidden = false;
    document.body.classList.add('modal-open');
  }

  /* ------------------------- Analiz ------------------------- */

  function renderAnalysis(data) {
    state.analysis = data;
    renderSummary(data.summary, data.duplicateStats);
    renderLastRun(data.lastRun);
    renderIncomplete(data.incomplete || []);
    renderDuplicates(data.duplicates || []);
  }

  async function loadAnalysis() {
    const result = await Api.analysis();

    if (result.status === 401) {
      window.location.href = '/login.html';
      return;
    }

    if (!result.ok) {
      toast(result.data?.message || 'Analiz nəticələrini yükləmək mümkün olmadı.', 'error');
      return;
    }

    renderAnalysis(result.data);
  }

  async function runAnalysis() {
    if (!el.refreshAnalysis) return;

    const button = el.refreshAnalysis;
    const spinner = button.querySelector('[data-spinner]');
    const label = button.querySelector('[data-refresh-text]');

    button.disabled = true;
    if (spinner) spinner.hidden = false;
    if (label) label.textContent = 'Analiz edilir…';

    const result = await Api.runAnalysis();

    button.disabled = false;
    if (spinner) spinner.hidden = true;
    if (label) label.textContent = 'Məlumatları yenidən analiz et';

    if (result.status === 401) {
      window.location.href = '/login.html';
      return;
    }

    if (!result.ok) {
      toast(result.data?.message || 'Analizi işə salmaq mümkün olmadı.', 'error');
      return;
    }

    renderAnalysis(result.data);
    toast(result.data?.message || 'Analiz nəticələri yeniləndi.', 'success');
  }

  /* ------------------------- Bildiriş ------------------------- */

  function toast(message, type = 'success') {
    if (!el.alert) return;

    Ui.setAlert(el.alert, message, type);
    el.alert.hidden = false;

    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      el.alert.hidden = true;
    }, 4500);
  }

  /* ------------------------- Hadisələr ------------------------- */

  function bindEvents() {
    el.links.forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        showSection(link.dataset.target);
      });
    });

    document.addEventListener('click', (event) => {
      const goto = event.target.closest('[data-goto]');
      if (goto) {
        event.preventDefault();
        showSection(goto.dataset.goto);
        return;
      }

      const editButton = event.target.closest('[data-edit-record]');
      if (editButton) {
        event.preventDefault();
        Records.openEditById(editButton.dataset.editRecord);
        return;
      }

      const compareButton = event.target.closest('[data-compare]');
      if (compareButton) {
        event.preventDefault();
        openCompare(compareButton.dataset.compare);
      }
    });

    el.refreshAnalysis?.addEventListener('click', runAnalysis);

    document.querySelector('[data-logout]')?.addEventListener('click', async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      button.textContent = 'Çıxış edilir…';

      await Api.logout();
      window.location.href = '/login.html';
    });

    window.addEventListener('hashchange', () => {
      const name = window.location.hash.replace('#', '') || 'home';
      if (name !== state.section) showSection(name, { silent: true });
    });
  }

  /* ------------------------- Başlanğıc ------------------------- */

  async function start() {
    cacheElements();
    bindEvents();

    const authorized = await loadProfile();
    if (!authorized) return;

    Records.init({
      onChange: () => {
        loadAnalysis();
      },
    });

    const initial = window.location.hash.replace('#', '') || 'home';
    showSection(SECTIONS[initial] ? initial : 'home', { silent: true });

    await loadAnalysis();
  }

  start();

  return { toast, showSection };
})();

window.Dashboard = Dashboard;
