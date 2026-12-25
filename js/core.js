/**
 * RentPulse PRO — Core State, Persistence, Crypto & Shared Utilities
 */

const STORAGE_KEY = 'rentpulse_single_room_pro_v1';
const AUTH_SALT = 'rentpulse_sec_salt_2026';
const DEFAULT_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbzLA3pb-642QlwSEEjB0OA28J3ohrXzfohBJNCG6I6OZ0g_yezhnoypTzpxoy3pjN3p/exec';

const defaultState = {
  owner: {
    name: 'Dilip Sharma',
    phone: '+91 98765 43210',
    address: 'House No. 42, Sunrise Lane, 1st Cross, Bengaluru - 560001',
    upiId: 'dilip.sharma@okhdfcbank'
  },
  room: {
    title: 'Room 1 (Ground Floor)',
    baseRent: 5000,
    defaultElecRate: 8.0,
    meterSerial: 'MTR-101',
    currentMeter: 1265.0,
    currency: '₹',
    tenant: {
      name: 'Rahul Verma',
      phone: '9811234567',
      moveInDate: '2026-01-15',
      deposit: 10000,
      idProof: 'Aadhaar: 4321-8765-9012',
      emergency: 'Father: 9811299999'
    }
  },
  bills: [],
  meterSubmissions: [],
  googleSheet: {
    webAppUrl: DEFAULT_WEBHOOK_URL,
    lastSyncedAt: null
  },
  auth: {
    isAuthenticated: false,
    currentUser: null,
    rememberMe: true,
    sessionToken: null,
    sessionExpiresAt: null
  },
  accounts: [],
  registrations: [],
  passwordResets: [],
  gracePeriodDays: 5,
  lateFeeAmount: 100,
  notifications: [],
  notificationPreferences: {
    inApp: true,
    email: true,
    push: false,
    whatsapp: true
  },
  securityDeposits: [],
  settlements: [],
  properties: [],
  agreements: [],
  maintenanceRequests: [],
  auditLogs: [],
  rolePermissions: {
    admin: ['manage_owners','manage_tenants','manage_properties','manage_agreements','manage_bills','manage_maintenance','manage_roles','view_audit_logs','manage_system','view_global_reports'],
    owner: ['manage_own_properties','manage_own_tenants','manage_own_agreements','manage_own_bills','manage_own_maintenance','approve_own_applicants','view_own_reports'],
    tenant: ['view_own_property','view_own_agreement','view_own_bills','download_own_receipts','submit_meter_reading','submit_maintenance','update_own_profile']
  },
  offlineQueue: [],
  theme: 'dark'
};

let appState = JSON.parse(JSON.stringify(defaultState));

/* ==================== CRYPTO & ACCOUNT MATCHING ==================== */

function sha256Pure(str) {
  function rotr(n, x) { return (x >>> n) | (x << (32 - n)); }
  function sigma0(x) { return rotr(7, x) ^ rotr(18, x) ^ (x >>> 3); }
  function sigma1(x) { return rotr(17, x) ^ rotr(19, x) ^ (x >>> 10); }
  function Gamma0(x) { return rotr(2, x) ^ rotr(13, x) ^ rotr(22, x); }
  function Gamma1(x) { return rotr(6, x) ^ rotr(11, x) ^ rotr(25, x); }
  function ch(x, y, z) { return (x & y) ^ (~x & z); }
  function maj(x, y, z) { return (x & y) ^ (x & z) ^ (y & z); }
  const K = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const bytes = new TextEncoder().encode(str);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  dv.setUint32(paddedLen - 4, bitLen >>> 0, false);
  const W = new Uint32Array(64);
  for (let i = 0; i < paddedLen; i += 64) {
    for (let t = 0; t < 16; t++) W[t] = dv.getUint32(i + t * 4, false);
    for (let t = 16; t < 64; t++) W[t] = (sigma1(W[t - 2]) + W[t - 7] + sigma0(W[t - 15]) + W[t - 16]) >>> 0;
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const T1 = (h + Gamma1(e) + ch(e, f, g) + K[t] + W[t]) >>> 0;
      const T2 = (Gamma0(a) + maj(a, b, c)) >>> 0;
      h = g; g = f; f = e; e = (d + T1) >>> 0; d = c; c = b; b = a; a = (T1 + T2) >>> 0;
    }
    H = [(H[0]+a)>>>0,(H[1]+b)>>>0,(H[2]+c)>>>0,(H[3]+d)>>>0,(H[4]+e)>>>0,(H[5]+f)>>>0,(H[6]+g)>>>0,(H[7]+h)>>>0];
  }
  return H.map(v => v.toString(16).padStart(8, '0')).join('');
}

async function hashPasscodeClient(passcode, salt = AUTH_SALT) {
  const input = `${salt}:${passcode}`;
  try {
    if (window.crypto?.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {}
  return sha256Pure(input);
}

function findAccountByIdentifier(rawInput) {
  if (!rawInput || !Array.isArray(appState.accounts)) return null;
  const trimmed = String(rawInput).trim();
  const lower = trimmed.toLowerCase();
  const digits = trimmed.replace(/\D/g, '');
  return appState.accounts.find(a => {
    const uUser = (a.username || '').toLowerCase().trim();
    const uEmail = (a.email || '').toLowerCase().trim();
    const uName = (a.name || '').toLowerCase().trim();
    const uPhone = (a.identifier || a.phone || '').replace(/\D/g, '');
    const uId = (a.userId || '').toLowerCase().trim();
    if (uUser && uUser === lower) return true;
    if (uEmail && uEmail === lower) return true;
    if (uName && uName === lower) return true;
    if (uId && uId === lower) return true;
    if (uPhone && digits.length >= 10 && uPhone.slice(-10) === digits.slice(-10)) return true;
    return false;
  }) || null;
}

/* ==================== PERSISTENCE ==================== */

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      appState = JSON.parse(JSON.stringify(defaultState));
      applyTheme(appState.theme);
      return;
    }
    const parsed = JSON.parse(raw);
    const resolvedGsheet = { ...defaultState.googleSheet, ...(parsed.googleSheet || {}) };
    if (!resolvedGsheet.webAppUrl || resolvedGsheet.webAppUrl.includes('vXgBBAt75Q') || resolvedGsheet.webAppUrl.includes('AKfycbwizowSA6K9')) {
      resolvedGsheet.webAppUrl = DEFAULT_WEBHOOK_URL;
    }

    const loadedAccounts = Array.isArray(parsed.accounts) ? parsed.accounts.map(a => ({
      ...a,
      status: a.status || 'active',
      mustChangePassword: !!a.mustChangePassword
    })) : [];

    let currentUser = parsed.auth?.currentUser ? { ...parsed.auth.currentUser } : null;
    let isAuth = !!(parsed.auth?.isAuthenticated && currentUser);
    if (currentUser && currentUser.role !== 'admin') {
      const match = loadedAccounts.find(a => a.userId === currentUser.userId);
      if (match && match.status !== 'active') {
        currentUser = null;
        isAuth = false;
      }
    }

    appState = {
      ...JSON.parse(JSON.stringify(defaultState)),
      ...parsed,
      owner: { ...defaultState.owner, ...(parsed.owner || {}) },
      room: { ...defaultState.room, ...(parsed.room || {}) },
      googleSheet: resolvedGsheet,
      accounts: loadedAccounts,
      bills: Array.isArray(parsed.bills) ? parsed.bills : [],
      meterSubmissions: Array.isArray(parsed.meterSubmissions) ? parsed.meterSubmissions : [],
      registrations: Array.isArray(parsed.registrations) ? parsed.registrations : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      notificationPreferences: { ...defaultState.notificationPreferences, ...(parsed.notificationPreferences || {}) },
      securityDeposits: Array.isArray(parsed.securityDeposits) ? parsed.securityDeposits : [],
      settlements: Array.isArray(parsed.settlements) ? parsed.settlements : [],
      properties: Array.isArray(parsed.properties) ? parsed.properties : [],
      agreements: Array.isArray(parsed.agreements) ? parsed.agreements : [],
      maintenanceRequests: Array.isArray(parsed.maintenanceRequests) ? parsed.maintenanceRequests : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      rolePermissions: parsed.rolePermissions || JSON.parse(JSON.stringify(defaultState.rolePermissions)),
      offlineQueue: Array.isArray(parsed.offlineQueue) ? parsed.offlineQueue : [],
      auth: {
        isAuthenticated: isAuth,
        currentUser,
        rememberMe: parsed.auth?.rememberMe !== false,
        sessionToken: parsed.auth?.sessionToken || null,
        sessionExpiresAt: parsed.auth?.sessionExpiresAt || null
      }
    };
  } catch (err) {
    console.error('Failed to load state:', err);
    appState = JSON.parse(JSON.stringify(defaultState));
  }
  applyTheme(appState.theme || 'dark');
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (err) {
    console.warn('Storage quota hit — trimming heavy photo proofs and retrying.', err);
    try {
      const slim = JSON.parse(JSON.stringify(appState));
      if (Array.isArray(slim.bills)) {
        slim.bills = slim.bills.map((b, i) => i > 3 ? { ...b, meterPhoto: null } : b);
      }
      if (Array.isArray(slim.meterSubmissions)) {
        slim.meterSubmissions = slim.meterSubmissions.slice(0, 10).map(m => ({ ...m, photoDataUrl: null }));
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
      showToast('Storage nearly full — older photo thumbnails trimmed.', 'warning');
    } catch (e2) {
      showToast('Browser storage full. Export a JSON backup to avoid data loss.', 'error');
    }
  }
}

/* ==================== FORMATTING & MATH ==================== */

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function getCurrency() {
  return appState.room?.currency || '₹';
}

function formatCurrency(num) {
  const val = Number(num) || 0;
  const sym = getCurrency();
  const locale = sym === '₹' ? 'en-IN' : 'en-US';
  return `${sym}${val.toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function formatMoney(num) {
  const val = Number(num) || 0;
  const sym = getCurrency();
  const locale = sym === '₹' ? 'en-IN' : 'en-US';
  return `${sym}${val.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatMonthYear(str) {
  if (!str) return '—';
  const m = String(str).match(/^(\d{4})-(\d{2})$/);
  if (!m) return str;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function formatDate(str) {
  if (!str) return '—';
  const iso = String(str).slice(0, 10);
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(str);
  if (isNaN(d.getTime())) return str;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function timeAgo(iso) {
  if (!iso) return 'Just now';
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(iso);
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getInitials(name) {
  const parts = String(name || 'RP').trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'RP';
}

function sanitizePhoneForWa(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) digits = '91' + digits;
  return digits;
}

function buildUpiLink(amount, note = 'RentPulse Bill') {
  const upiId = (appState.owner?.upiId || 'dilip.sharma@okhdfcbank').trim();
  const payee = (appState.owner?.name || 'Landlord').trim();
  const amt = round2(amount).toFixed(2);
  return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payee)}&am=${amt}&cu=INR&tn=${encodeURIComponent(note)}`;
}

function getQrUrl(data, size = 160) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(data)}`;
}

function getDueStatus(bill) {
  if (!bill || bill.status === 'Paid') return { label: 'Paid', cls: 'badge-success', overdue: false, lateFee: 0 };
  if (!bill.dueDate) return { label: bill.status || 'Unpaid', cls: bill.status === 'Partial' ? 'badge-warning' : 'badge-danger', overdue: false, lateFee: 0 };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const parts = String(bill.dueDate).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3) return { label: bill.status, cls: 'badge-warning', overdue: false, lateFee: 0 };
  const due = new Date(parts[0], parts[1] - 1, parts[2]);
  const diffDays = Math.round((due - today) / 86400000);
  const grace = Number(appState.gracePeriodDays ?? 5);
  const fee = Number(appState.lateFeeAmount ?? 100);

  if (diffDays > 0) return { label: `Due in ${diffDays}d`, cls: 'badge-info', overdue: false, lateFee: 0 };
  if (diffDays === 0) return { label: 'Due Today', cls: 'badge-warning', overdue: false, lateFee: 0 };
  const past = Math.abs(diffDays);
  if (past <= grace) return { label: `Grace (${grace - past}d left)`, cls: 'badge-warning', overdue: false, lateFee: 0 };
  return { label: `Overdue +${getCurrency()}${fee}`, cls: 'badge-danger', overdue: true, lateFee: fee };
}

function getHistoricalBaselineUnits() {
  const valid = (appState.bills || []).map(b => Number(b.unitsConsumed) || 0).filter(u => u > 0);
  if (!valid.length) return 0;
  return round2(valid.reduce((s, u) => s + u, 0) / valid.length);
}

function generateTempPassword(len = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function updateCurrencyLabels() {
  const sym = getCurrency();
  document.querySelectorAll('.currency-label').forEach(el => { el.textContent = sym; });
}

/* ==================== THEME ==================== */

function applyTheme(theme) {
  const t = theme === 'light' ? 'light' : 'dark';
  appState.theme = t;
  document.body.setAttribute('data-theme', t);
  const iconCls = t === 'light' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
  ['themeToggleBtn', 'publicThemeToggleBtn'].forEach(id => {
    const icon = document.getElementById(id)?.querySelector('i');
    if (icon) icon.className = iconCls;
  });
}

function toggleTheme() {
  applyTheme(appState.theme === 'light' ? 'dark' : 'light');
  saveState();
  if (typeof refreshVisibleCharts === 'function') refreshVisibleCharts();
}

/* ==================== MODALS, TOASTS & CLIPBOARD ==================== */

function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('open');
  document.body.style.overflow = 'hidden';
  document.body.classList.add('has-modal-open');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('open');
  if (!document.querySelector('.modal-overlay.open')) {
    document.body.style.overflow = '';
    document.body.classList.remove('has-modal-open');
  }
}

function closeAllModals() {
  document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
  document.body.style.overflow = '';
  document.body.classList.remove('has-modal-open');
}

function showToast(msg, type = 'info') {
  const wrap = document.getElementById('toastContainer');
  if (!wrap) return;
  const icons = {
    success: 'fa-solid fa-circle-check text-success',
    error: 'fa-solid fa-circle-exclamation text-danger',
    warning: 'fa-solid fa-triangle-exclamation text-warning',
    info: 'fa-solid fa-circle-info text-info'
  };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<i class="${icons[type] || icons.info}"></i><span>${escapeHtml(msg)}</span>`;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'all 180ms ease';
    setTimeout(() => el.remove(), 200);
  }, 3400);
}

async function copyText(text, successMsg = 'Copied to clipboard') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg, 'success');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(successMsg, 'success');
  }
}

/* ==================== IMAGE COMPRESSION ==================== */

function compressImageFile(file, maxW = 1000, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = ev => {
      const img = new Image();
      img.onerror = () => resolve(ev.target.result);
      img.onload = () => {
        const scale = Math.min(1, maxW / Math.max(img.width, 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ==================== CSV / JSON EXPORT ==================== */

function exportBillsToCsv() {
  const bills = appState.bills || [];
  if (!bills.length) {
    showToast('No billing records to export.', 'warning');
    return;
  }
  const headers = ['Bill_Number', 'Month', 'Tenant', 'Prev_Reading', 'Curr_Reading', 'Units', 'Rate', 'Electricity_Cost', 'Room_Rent', 'Water_Charge', 'Other_Charge', 'Total_Amount', 'Paid_Amount', 'Balance_Due', 'Status', 'Due_Date', 'Payment_Mode', 'Notes'];
  const rows = bills.map(b => [
    b.billNumber, b.month, b.tenantName || appState.room.tenant?.name || '',
    b.prevReading, b.currReading, b.unitsConsumed, b.ratePerUnit, b.elecCost,
    b.roomRent, b.waterCharge || 0, b.otherCharge || 0, b.totalAmount,
    b.paidAmount || 0, round2((b.totalAmount || 0) - (b.paidAmount || 0)),
    b.status, b.dueDate || '', b.paymentMode || '', (b.notes || '').replace(/"/g, '""')
  ].map(v => `"${v ?? ''}"`).join(','));
  const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `rentpulse-bills-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('CSV exported successfully.', 'success');
}

function exportJsonBackup() {
  const blob = new Blob([JSON.stringify(appState, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `rentpulse-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Full JSON backup downloaded.', 'success');
}

function importJsonBackup(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
      const currentAuth = appState.auth;
      appState = {
        ...JSON.parse(JSON.stringify(defaultState)),
        ...parsed,
        auth: currentAuth // Preserve active session
      };
      saveState();
      if (typeof renderAllViews === 'function') renderAllViews();
      showToast('Backup restored successfully.', 'success');
    } catch {
      showToast('Invalid backup file format.', 'error');
    }
  };
  reader.readAsText(file);
}

function resetLocalRecords() {
  if (!confirm('Reset all local billing records, deposits, and cached drafts on this device?')) return;
  appState.bills = [];
  appState.securityDeposits = [];
  appState.settlements = [];
  appState.properties = [];
  appState.agreements = [];
  appState.maintenanceRequests = [];
  appState.auditLogs = [];
  appState.meterSubmissions = [];
  appState.offlineQueue = [];
  appState.notifications = [];
  saveState();
  if (typeof renderAllViews === 'function') renderAllViews();
  showToast('Local records cleared.', 'info');
}

/* ==================== ISOLATED A4 PRINT ENGINE (Fixed for All Components) ==================== */

function printDocument(docTitle, bodyHtml) {
  const old = document.getElementById('rpPrintIframe');
  if (old) old.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'rpPrintIframe';
  iframe.setAttribute('aria-hidden', 'true');
  // Real A4 dimensions off-screen so images, grids & canvases lay out properly before printing
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '0';
  iframe.style.width = '210mm';
  iframe.style.height = '297mm';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  const printHtmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(docTitle || 'RentPulse Document')}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 10pt;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .print-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .print-brand { font-size: 15pt; font-weight: 800; color: #0f766e; letter-spacing: -0.02em; }
    .print-doc-title { font-size: 11pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #0f172a; }
    .print-meta-sub { font-size: 8.5pt; color: #475569; margin-top: 2px; }
    .section-box, .card, .credential-box, .receipt-preview, .receipt-meter, .hero-banner, .kpi-card, .code-box, .alert-banner, .proof-card, .detail-item {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 12px;
      margin-bottom: 12px;
      background: #ffffff !important;
      color: #0f172a !important;
      break-inside: avoid;
    }
    .card-header { padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1px solid #cbd5e1; display: flex; justify-content: space-between; align-items: center; }
    .card-title { font-size: 11pt; font-weight: 700; color: #0f172a; }
    .card-subtitle, .kpi-foot, .cell-sub, .hero-meta, .text-muted, .text-dim, .text-secondary { font-size: 8.5pt; color: #475569 !important; }
    .section-title, .kpi-label, .kv-label, .detail-item-label { font-size: 8pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; display: block; margin-bottom: 3px; }
    .kv-val, .detail-item-value, .cell-primary { font-size: 10pt; font-weight: 600; color: #0f172a; display: block; }
    .grid-2, .detail-grid, .proof-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; }
    .grid-kpi { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
    .grid-kpi.cols-3 { grid-template-columns: repeat(3, 1fr); }
    .grid-kpi.cols-5 { grid-template-columns: repeat(5, 1fr); }
    .kpi-value, .hero-metric-value { font-size: 13pt; font-weight: 800; color: #0f172a; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .hero-banner { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .hero-title { font-size: 14pt; font-weight: 800; color: #0f172a; margin: 4px 0; }
    .cred-row, .receipt-line, .receipt-total { display: flex; justify-content: space-between; align-items: center; padding: 4px 0; border-bottom: 1px dashed #e2e8f0; }
    .receipt-total { border-top: 2px solid #0f172a; border-bottom: 2px solid #0f172a; font-weight: 800; font-size: 11.5pt; padding: 7px 0; margin-top: 6px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 8.8pt; table-layout: auto; }
    th { text-align: left; padding: 6px 7px; background: #f1f5f9 !important; border-bottom: 1.5px solid #94a3b8; font-size: 7.5pt; text-transform: uppercase; letter-spacing: 0.04em; color: #0f172a; }
    td { padding: 6px 7px; border-bottom: 1px solid #e2e8f0; color: #0f172a; vertical-align: top; word-break: break-word; }
    tr { break-inside: avoid; }
    .text-right { text-align: right; }
    .text-center { text-align: center; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
    .total-row td { font-weight: 800; font-size: 10.5pt; border-top: 2px solid #0f172a; border-bottom: 2px solid #0f172a; background: #f8fafc !important; }
    .stamp { display: inline-block; padding: 5px 12px; border: 2px solid #047857; border-radius: 6px; color: #047857; background: #ecfdf5; font-weight: 800; font-size: 10pt; letter-spacing: 0.08em; text-transform: uppercase; }
    .badge { display: inline-block; padding: 1px 6px; border: 1px solid #64748b; border-radius: 999px; font-size: 7.5pt; font-weight: 700; text-transform: uppercase; color: #0f172a; background: #f8fafc; }
    .qr-row, .upi-qr-box { display: flex; align-items: center; gap: 12px; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; margin-top: 10px; break-inside: avoid; }
    .qr-row img, .upi-qr-box img { width: 88px; height: 88px; }
    .proof-img, .proof-card img { max-width: 240px; max-height: 170px; width: auto; height: auto; border-radius: 6px; border: 1px solid #cbd5e1; margin-top: 6px; }
    .chart-print-img { max-width: 100%; height: auto; display: block; margin: 6px auto; }
    .timeline-step { margin-bottom: 8px; padding-left: 10px; border-left: 2px solid #64748b; }
    .hidden, .row-actions, .btn, button, .filter-pills, .search-field, .toolbar, .no-print, .kpi-icon, .quick-actions-grid { display: none !important; }
    .print-footer { margin-top: 18px; padding-top: 8px; border-top: 1px dashed #94a3b8; display: flex; justify-content: space-between; font-size: 8pt; color: #64748b; }
    .sig-row { margin-top: 34px; display: flex; justify-content: space-between; break-inside: avoid; }
    .sig-box { width: 42%; border-top: 1px solid #334155; padding-top: 6px; font-size: 8.5pt; color: #334155; }
    i { font-style: normal; }
  </style>
</head>
<body>
  <div class="print-header">
    <div>
      <div class="print-brand">RentPulse PRO</div>
      <div class="print-meta-sub">${escapeHtml(appState.owner?.name || '')}${appState.owner?.phone ? ' &bull; ' + escapeHtml(appState.owner.phone) : ''}</div>
      ${appState.owner?.address ? `<div class="print-meta-sub">${escapeHtml(appState.owner.address)}</div>` : ''}
    </div>
    <div style="text-align:right;">
      <div class="print-doc-title">${escapeHtml(docTitle || 'Statement')}</div>
      <div class="print-meta-sub">Printed: ${new Date().toLocaleString('en-IN')}</div>
    </div>
  </div>
  ${bodyHtml}
  <div class="print-footer">
    <span>Generated by RentPulse PRO</span>
    <span>Computer-generated document</span>
  </div>
</body>
</html>`;

  const win = iframe.contentWindow;
  const doc = win.document;
  doc.open();
  doc.write(printHtmlDoc);
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.remove();
    }, 600);
  };

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    try {
      win.addEventListener('afterprint', cleanup, { once: true });
      win.focus();
      win.print();
      // Safety fallback only after 60s so Print Preview / Save as PDF never goes blank
      setTimeout(cleanup, 60000);
    } catch (err) {
      cleanup();
      // Popup fallback if iframe print is blocked
      const popup = window.open('', '_blank', 'width=900,height=700');
      if (popup) {
        popup.document.open();
        popup.document.write(printHtmlDoc);
        popup.document.close();
        setTimeout(() => { popup.focus(); popup.print(); }, 300);
      } else {
        window.print();
      }
    }
  };

  const imgs = Array.from(doc.images || []);
  if (!imgs.length) {
    setTimeout(triggerPrint, 220);
  } else {
    let pending = imgs.length;
    const done = () => { if (--pending <= 0) setTimeout(triggerPrint, 120); };
    imgs.forEach(img => {
      if (img.complete) done();
      else { img.addEventListener('load', done); img.addEventListener('error', done); }
    });
    setTimeout(triggerPrint, 2200);
  }
}

/* Clone any DOM node for clean printing — converts live Chart.js <canvas> to crisp PNG images & strips controls */
function cloneForPrint(node) {
  if (!node) return '';
  const clone = node.cloneNode(true);
  // Convert canvases (charts!) using the live source canvases
  const srcCanvases = node.querySelectorAll('canvas');
  const dstCanvases = clone.querySelectorAll('canvas');
  srcCanvases.forEach((sc, i) => {
    const dc = dstCanvases[i];
    if (!dc) return;
    try {
      const img = document.createElement('img');
      img.src = sc.toDataURL('image/png');
      img.className = 'chart-print-img';
      img.alt = 'Chart snapshot';
      dc.parentNode.replaceChild(img, dc);
    } catch {}
  });
  // Sync live form values into text nodes when cloning a form/preview
  clone.querySelectorAll('button, .btn, .row-actions, .toolbar, .filter-pills, .search-field, .no-print, .quick-actions-grid, .modal-close-btn, input[type="hidden"], input[type="file"]').forEach(el => el.remove());
  // Drop trailing empty action header columns
  clone.querySelectorAll('table').forEach(tbl => {
    const ths = tbl.querySelectorAll('thead th');
    if (ths.length) {
      const lastText = ths[ths.length - 1].textContent.trim().toLowerCase();
      if (['action', 'actions', 'review', 'manage', 'view', 'quick', 'audit actions'].includes(lastText)) {
        ths[ths.length - 1].remove();
        tbl.querySelectorAll('tbody tr').forEach(tr => {
          const tds = tr.querySelectorAll('td');
          if (tds.length > ths.length - 1) tds[tds.length - 1].remove();
        });
      }
    }
  });
  return clone.outerHTML;
}

function printElement(selectorOrEl, title = 'RentPulse Report') {
  const el = typeof selectorOrEl === 'string' ? document.querySelector(selectorOrEl) : selectorOrEl;
  if (!el) return showToast('Nothing available to print.', 'warning');
  printDocument(title, cloneForPrint(el));
}

function printCurrentView() {
  const active = document.querySelector('.view-panel.active');
  if (!active) return window.print();
  const title = document.getElementById('topbarTitle')?.textContent?.trim() || 'RentPulse Report';
  printElement(active, title);
}

function printLedgerReport(title = 'Billing Ledger Report', billsList = null) {
  const bills = billsList || appState.bills || [];
  if (!bills.length) return showToast('No billing records to print.', 'warning');
  const totalBilled = round2(bills.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0));
  const totalPaid = round2(bills.reduce((s, b) => s + (Number(b.paidAmount) || 0), 0));
  const totalDue = round2(Math.max(0, totalBilled - totalPaid));
  const rows = bills.map(b => `
    <tr>
      <td class="mono">${escapeHtml(b.billNumber)}</td>
      <td>${formatMonthYear(b.month)}</td>
      <td>${escapeHtml(b.tenantName || appState.room.tenant?.name || '—')}</td>
      <td class="mono">${b.prevReading} → ${b.currReading} (${b.unitsConsumed}u)</td>
      <td class="text-right mono">${formatMoney(b.roomRent)}</td>
      <td class="text-right mono">${formatMoney(b.elecCost)}</td>
      <td class="text-right mono">${formatMoney(b.totalAmount)}</td>
      <td class="text-right mono">${formatMoney(b.paidAmount || 0)}</td>
      <td><span class="badge">${escapeHtml(b.status)}</span></td>
    </tr>
  `).join('');

  printDocument(title, `
    <div class="section-box grid-2">
      <div><span class="kv-label">Total Invoices</span><span class="kv-val">${bills.length}</span></div>
      <div><span class="kv-label">Total Billed</span><span class="kv-val mono">${formatMoney(totalBilled)}</span></div>
      <div><span class="kv-label">Total Collected</span><span class="kv-val mono">${formatMoney(totalPaid)}</span></div>
      <div><span class="kv-label">Pending Balance</span><span class="kv-val mono">${formatMoney(totalDue)}</span></div>
    </div>
    <table>
      <thead><tr><th>Bill #</th><th>Month</th><th>Tenant</th><th>Meter</th><th class="text-right">Rent</th><th class="text-right">Elec</th><th class="text-right">Total</th><th class="text-right">Paid</th><th>Status</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  `);
}

/* ==================== RBAC SCOPING & AUDIT HELPERS ==================== */

function getCurrentOwnerId() {
  const u = appState.auth?.currentUser;
  if (!u) return null;
  return u.ownerId || (u.role === 'owner' ? 'owner-1' : null);
}

function getCurrentTenantId() {
  const u = appState.auth?.currentUser;
  if (!u) return null;
  return u.tenantId || (u.role === 'tenant' ? 'tenant-1' : null);
}

function getScopedProperties() {
  const props = appState.properties || [];
  const u = appState.auth?.currentUser;
  if (!u) return [];
  if (u.role === 'admin') return props;
  if (u.role === 'owner') {
    const oid = getCurrentOwnerId();
    return props.filter(p => !p.ownerId || p.ownerId === oid);
  }
  return [];
}

function getScopedAgreements() {
  const ags = appState.agreements || [];
  const u = appState.auth?.currentUser;
  if (!u) return [];
  if (u.role === 'admin') return ags;
  if (u.role === 'owner') {
    const oid = getCurrentOwnerId();
    return ags.filter(a => !a.ownerId || a.ownerId === oid);
  }
  if (u.role === 'tenant') {
    const tid = getCurrentTenantId();
    const uName = (u.name || '').toLowerCase();
    return ags.filter(a => (a.tenantId && a.tenantId === tid) || (a.tenantName && a.tenantName.toLowerCase() === uName));
  }
  return [];
}

function getScopedMaintenance() {
  const reqs = appState.maintenanceRequests || [];
  const u = appState.auth?.currentUser;
  if (!u) return [];
  if (u.role === 'admin') return reqs;
  if (u.role === 'owner') {
    const oid = getCurrentOwnerId();
    return reqs.filter(r => !r.ownerId || r.ownerId === oid);
  }
  if (u.role === 'tenant') {
    const tid = getCurrentTenantId();
    const uName = (u.name || '').toLowerCase();
    return reqs.filter(r => (r.tenantId && r.tenantId === tid) || (r.tenantName && r.tenantName.toLowerCase() === uName));
  }
  return [];
}

function logLocalAudit(action, targetEntity, targetRecordId, details) {
  const u = appState.auth?.currentUser || { userId: 'system', role: 'public' };
  appState.auditLogs = appState.auditLogs || [];
  appState.auditLogs.unshift({
    eventId: 'EVT-' + Date.now().toString().slice(-6),
    actorUserId: u.userId || u.username || 'system',
    actorRole: u.role || 'public',
    action,
    targetEntity,
    targetRecordId: targetRecordId || '',
    details: details || '',
    timestamp: new Date().toISOString()
  });
  if (appState.auditLogs.length > 200) appState.auditLogs = appState.auditLogs.slice(0, 200);
}
