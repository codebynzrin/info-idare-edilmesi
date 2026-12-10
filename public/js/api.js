'use strict';

/**
 * Frontend üçün kiçik API köməkçisi.
 * Bütün sorğular eyni origin üzərindən gedir, sessiya HttpOnly cookie ilə daşınır.
 */
const Api = {
  async request(path, options = {}) {
    let response;

    try {
      response = await fetch(`/api${path}`, {
        method: options.method || 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {}),
        },
        credentials: 'same-origin',
        body: options.body ? JSON.stringify(options.body) : undefined,
      });
    } catch (error) {
      return {
        ok: false,
        status: 0,
        data: {
          success: false,
          message: 'Serverlə əlaqə yaratmaq mümkün olmadı. Bağlantınızı yoxlayın.',
        },
      };
    }

    let data = null;

    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }

    return {
      ok: response.ok,
      status: response.status,
      data: data || {
        success: false,
        message: 'Serverdən gözlənilməz cavab alındı.',
      },
    };
  },

  register(payload) {
    return this.request('/auth/register', { method: 'POST', body: payload });
  },

  login(payload) {
    return this.request('/auth/login', { method: 'POST', body: payload });
  },

  logout() {
    return this.request('/auth/logout', { method: 'POST' });
  },

  me() {
    return this.request('/auth/me');
  },

  /* ---------------- Məlumat qeydləri ---------------- */

  records() {
    return this.request('/records');
  },

  record(id) {
    return this.request(`/records/${id}`);
  },

  createRecord(payload) {
    return this.request('/records', { method: 'POST', body: payload });
  },

  updateRecord(id, payload) {
    return this.request(`/records/${id}`, { method: 'PUT', body: payload });
  },

  deleteRecord(id) {
    return this.request(`/records/${id}`, { method: 'DELETE' });
  },

  /**
   * Excel/CSV faylını xam gövdə kimi yükləyir.
   */
  async importRecords(file) {
    let response;

    try {
      response = await fetch(`/api/records/import?filename=${encodeURIComponent(file.name)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        credentials: 'same-origin',
        body: file,
      });
    } catch (error) {
      return {
        ok: false,
        status: 0,
        data: {
          success: false,
          message: 'Serverlə əlaqə yaratmaq mümkün olmadı. Bağlantınızı yoxlayın.',
        },
      };
    }

    let data = null;

    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }

    return {
      ok: response.ok,
      status: response.status,
      data: data || {
        success: false,
        message: 'Serverdən gözlənilməz cavab alındı.',
      },
    };
  },

  analysis() {
    return this.request('/analysis');
  },

  runAnalysis() {
    return this.request('/analysis/run', { method: 'POST' });
  },
};

window.Api = Api;
