/**
 * RentPulse PRO — Google Apps Script API Client, Sync Engine & Offline Queue
 */

let syncPollTimer = null;

function isValidWebhookUrl(url) {
  try {
    const u = new URL(String(url || '').trim());
    return u.protocol === 'https:' && (u.hostname.includes('script.google.com') || u.hostname.includes('googleusercontent.com'));
  } catch {
    return false;
  }
}

async function callApi(payload, timeoutMs = 28000) {
  const url = (appState.googleSheet?.webAppUrl || '').trim();
  if (!url) throw new Error('Google Sheets Web App URL is not configured.');

  const body = {
    ...payload,
    sessionToken: payload.sessionToken ?? appState.auth?.sessionToken ?? undefined
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    clearTimeout(timer);
    return await res.json();
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

function updateSyncStatusUI(status = 'idle', label = null) {
  const dot = document.getElementById('syncDot');
  const txt = document.getElementById('syncStatusText');
  if (dot) dot.className = `sync-dot ${status}`;
  if (txt) {
    const map = {
      idle: 'Ready to Sync',
      syncing: 'Syncing...',
      synced: 'Cloud Synced',
      error: 'Sync Issue',
      offline: 'Offline Mode'
    };
    txt.textContent = label || map[status] || 'Ready';
  }
  updateSyncMetaLabels();
}

function updateSyncMetaLabels() {
  const last = appState.googleSheet?.lastSyncedAt;
  const formatted = last ? `${formatDate(last)} • ${timeAgo(last)}` : 'Not synced yet';
  ['adminHeroLastSync', 'admLastSyncTime', 'settingsLastSyncTime'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = formatted;
  });
  const ok = isValidWebhookUrl(appState.googleSheet?.webAppUrl);
  const connText = !navigator.onLine ? 'Offline' : (ok ? 'Configured & Ready' : 'Invalid URL');
  ['admConnStatus', 'settingsConnStatusText'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = connText;
  });
  ['admGsheetBadge', 'settingsGsheetBadge'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = !navigator.onLine ? 'Offline' : (ok ? 'Connected' : 'Setup Needed');
    el.className = `badge ${!navigator.onLine ? 'badge-warning' : (ok ? 'badge-success' : 'badge-danger')}`;
  });
}

async function testCloudConnection(targetUrl = '', silent = false) {
  const url = (targetUrl || appState.googleSheet?.webAppUrl || '').trim();
  if (!isValidWebhookUrl(url)) {
    if (!silent) showToast('Enter a valid Google Apps Script /exec URL.', 'warning');
    return { ok: false, message: 'Invalid webhook URL' };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'ping' }),
      signal: controller.signal
    });
    clearTimeout(timer);
    const data = await res.json();
    if (data?.status === 'success' || data?.code === 'PONG') {
      if (!silent) showToast(`Connected to ${data.service || 'Google Sheets Engine'} v${data.version || '2.x'}`, 'success');
      updateSyncStatusUI('synced');
      return { ok: true, data };
    }
    throw new Error(data?.message || 'Unexpected response');
  } catch (err) {
    if (!silent) showToast(`Ping failed: ${err.message}`, 'error');
    updateSyncStatusUI('error', 'Unreachable');
    return { ok: false, message: err.message };
  }
}

async function pullFromGoogleSheets({ silent = true } = {}) {
  if (!navigator.onLine) {
    updateSyncStatusUI('offline');
    return false;
  }
  const token = appState.auth?.sessionToken;
  if (!token || String(token).startsWith('offline_session_')) {
    return false;
  }
  updateSyncStatusUI('syncing');
  try {
    const data = await callApi({ action: 'sync_pull' }, 35000);
    if (data?.status === 'success') {
      const payload = data.data || data;
      if (payload.owner) appState.owner = { ...appState.owner, ...payload.owner };
      if (payload.room) appState.room = { ...appState.room, ...payload.room };
      if (Array.isArray(payload.bills)) appState.bills = payload.bills;
      if (Array.isArray(payload.accounts)) appState.accounts = payload.accounts;
      if (Array.isArray(payload.registrations)) appState.registrations = payload.registrations;
      if (Array.isArray(payload.notifications)) appState.notifications = payload.notifications;
      if (Array.isArray(payload.securityDeposits)) appState.securityDeposits = payload.securityDeposits;
      if (Array.isArray(payload.settlements)) appState.settlements = payload.settlements;
      if (Array.isArray(payload.properties)) appState.properties = payload.properties;
      if (Array.isArray(payload.agreements)) appState.agreements = payload.agreements;
      if (Array.isArray(payload.maintenanceRequests)) appState.maintenanceRequests = payload.maintenanceRequests;
      if (payload.rolePermissions) appState.rolePermissions = payload.rolePermissions;
      if (Array.isArray(payload.auditLogs) && appState.auth?.currentUser?.role === 'admin') {
        appState.auditLogs = payload.auditLogs;
      }
      if (payload.notificationPreferences) {
        appState.notificationPreferences = { ...appState.notificationPreferences, ...payload.notificationPreferences };
      }
      if (payload.googleSheetUrl && isValidWebhookUrl(payload.googleSheetUrl)) {
        appState.googleSheet.webAppUrl = payload.googleSheetUrl;
      }
      appState.googleSheet.lastSyncedAt = new Date().toISOString();
      saveState();
      updateSyncStatusUI('synced');
      if (typeof renderAllViews === 'function') renderAllViews();
      if (!silent) showToast('Pulled latest records from Google Sheets.', 'success');
      return true;
    }
    if (data?.code === 'UNAUTHORIZED') {
      updateSyncStatusUI('idle', 'Local Session');
      return false;
    }
    throw new Error(data?.message || 'Sync pull failed');
  } catch (err) {
    console.warn('Pull error:', err);
    updateSyncStatusUI('error');
    if (!silent) showToast(`Cloud pull failed: ${err.message}`, 'error');
    return false;
  }
}

async function pushToGoogleSheets({ silent = true } = {}) {
  if (!navigator.onLine) {
    updateSyncStatusUI('offline');
    if (!silent) showToast('Offline — changes stay saved locally.', 'warning');
    return false;
  }
  const role = appState.auth?.currentUser?.role;
  if (role !== 'admin' && role !== 'owner') return false;
  const token = appState.auth?.sessionToken;
  if (!token || String(token).startsWith('offline_session_')) {
    if (!silent) showToast('Offline session active — sign in online to push to Google Sheets.', 'warning');
    return false;
  }

  updateSyncStatusUI('syncing');
  try {
    const data = await callApi({
      action: 'sync_push',
      owner: appState.owner,
      room: appState.room,
      bills: appState.bills,
      accounts: appState.accounts,
      registrations: appState.registrations,
      securityDeposits: appState.securityDeposits,
      settlements: appState.settlements,
      gracePeriodDays: appState.gracePeriodDays,
      lateFeeAmount: appState.lateFeeAmount
    }, 35000);
    if (data?.status === 'success') {
      appState.googleSheet.lastSyncedAt = new Date().toISOString();
      saveState();
      updateSyncStatusUI('synced');
      if (!silent) showToast('Synced all changes to Google Sheets.', 'success');
      return true;
    }
    throw new Error(data?.message || 'Push failed');
  } catch (err) {
    console.warn('Push error:', err);
    updateSyncStatusUI('error');
    if (!silent) showToast(`Cloud push failed: ${err.message}`, 'error');
    return false;
  }
}

async function syncAll({ silent = false } = {}) {
  const role = appState.auth?.currentUser?.role;
  if (role === 'admin' || role === 'owner') {
    await pushToGoogleSheets({ silent: true });
  }
  await pullFromGoogleSheets({ silent });
  if (appState.offlineQueue.length) {
    await syncOfflineQueue();
  }
}

function startAutoSyncPolling() {
  if (syncPollTimer) clearInterval(syncPollTimer);
  syncPollTimer = setInterval(async () => {
    if (!appState.auth?.isAuthenticated || !navigator.onLine) return;
    if (String(appState.auth.sessionToken || '').startsWith('offline_session_')) return;
    try {
      const data = await callApi({ action: 'check_updates', since: appState.googleSheet.lastSyncedAt }, 15000);
      if (data?.hasUpdates) await pullFromGoogleSheets({ silent: true });
    } catch {}
  }, 60000);
}

/* ==================== ATOMIC BACKEND HELPERS ==================== */

async function apiSubmitMeterReading(readingObj) {
  return callApi({ action: 'submit_meter_reading', ...readingObj });
}

async function apiVerifyPayment(billId, verified = true) {
  return callApi({ action: 'verify_payment', billId, verified });
}

async function apiSendBillEmail(bill) {
  return callApi({ action: 'send_bill_email', billId: bill.id, bill });
}

async function apiGetDocument(regId, docType) {
  return callApi({ action: 'admin_get_document', registrationId: regId, docType });
}

/* ==================== RBAC v3 API HELPERS ==================== */

async function apiRegisterOwner(payload) {
  return callApi({ action: 'auth_register_owner', ...payload }, 22000);
}
async function apiDeleteOwner(ownerId) {
  return callApi({ action: 'admin_delete_owner', ownerId });
}
async function apiCreateProperty(prop) {
  return callApi({ action: 'create_property', ...prop });
}
async function apiUpdateProperty(prop) {
  return callApi({ action: 'update_property', ...prop });
}
async function apiDeleteProperty(id) {
  return callApi({ action: 'delete_property', id });
}
async function apiCreateAgreement(ag) {
  return callApi({ action: 'create_agreement', ...ag });
}
async function apiUpdateAgreement(ag) {
  return callApi({ action: 'update_agreement', ...ag });
}
async function apiCreateMaintenance(req) {
  return callApi({ action: 'create_maintenance_request', ...req });
}
async function apiUpdateMaintenance(req) {
  return callApi({ action: 'update_maintenance_request', ...req });
}
async function apiTenantUpdateProfile(profile) {
  return callApi({ action: 'tenant_update_profile', ...profile });
}
async function apiUpdateRolePermissions(permissions) {
  return callApi({ action: 'update_role_permissions', permissions });
}
async function apiGetAuditLogs() {
  return callApi({ action: 'admin_get_audit_logs' });
}

/* ==================== OFFLINE QUEUE ==================== */

function queueOfflineAction(type, label, payload) {
  appState.offlineQueue.unshift({
    id: 'OQ-' + Date.now(),
    type,
    label,
    payload,
    createdAt: new Date().toISOString()
  });
  saveState();
  updateNetworkStatus();
}

function updateNetworkStatus() {
  const online = navigator.onLine;
  const pill = document.getElementById('offlineStatusBtn');
  const icon = document.getElementById('offlineStatusIcon');
  const txt = document.getElementById('offlineStatusText');
  const qBadge = document.getElementById('offlineQueueBadge');
  const count = (appState.offlineQueue || []).length;

  if (pill) pill.classList.toggle('offline', !online);
  if (icon) icon.className = online ? 'fa-solid fa-circle-check' : 'fa-solid fa-cloud-slash';
  if (txt) txt.textContent = online ? 'Online' : 'Offline';
  if (qBadge) {
    qBadge.textContent = count;
    qBadge.classList.toggle('hidden', count === 0);
  }
  if (!online) updateSyncStatusUI('offline');
}

async function syncOfflineQueue() {
  if (!navigator.onLine) {
    showToast('Still offline — drafts remain queued.', 'warning');
    return;
  }
  if (!appState.offlineQueue.length) {
    showToast('Offline queue is empty.', 'info');
    return;
  }
  const remaining = [];
  let synced = 0;
  for (const item of appState.offlineQueue) {
    try {
      await callApi(item.payload, 25000);
      synced++;
    } catch {
      remaining.push(item);
    }
  }
  appState.offlineQueue = remaining;
  saveState();
  updateNetworkStatus();
  if (typeof renderOfflineSyncModal === 'function') renderOfflineSyncModal();
  if (synced > 0) showToast(`Synced ${synced} queued item(s) to cloud.`, 'success');
  if (remaining.length > 0) showToast(`${remaining.length} item(s) still pending.`, 'warning');
}
