/**
 * RentPulse PRO — Shared Feature Modules
 * Notifications, OCR Engine, Anomaly Detection, Payments, Receipts,
 * WhatsApp Dispatch, Deposits/Settlements, Credential Display & Offline Queue
 */

let lastCredentialShare = null;

/* ==================== NOTIFICATION CENTER ==================== */

function getVisibleNotifications() {
  const user = appState.auth?.currentUser;
  if (!user) return [];
  return (appState.notifications || []).filter(n => {
    const targetRole = (n.targetRole || 'all').toLowerCase();
    if (targetRole === 'all') return true;
    if (targetRole === user.role) return true;
    if (n.targetUser && (n.targetUser === user.userId || n.targetUser === user.name || n.targetUser === user.username)) return true;
    return false;
  });
}

function addInAppNotification({ title, message, type = 'info', targetRole = 'all', targetUser = null }) {
  appState.notifications = appState.notifications || [];
  appState.notifications.unshift({
    id: 'NTF-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    title,
    message,
    type,
    targetRole,
    targetUser,
    isRead: false,
    createdAt: new Date().toISOString()
  });
  if (appState.notifications.length > 60) appState.notifications = appState.notifications.slice(0, 60);
  saveState();
  renderNotifications();

  if (appState.notificationPreferences?.push && 'Notification' in window && Notification.permission === 'granted') {
    try { new Notification(title, { body: message, icon: 'assets/hero-banner.svg' }); } catch {}
  }
}

function renderNotifications() {
  const list = getVisibleNotifications();
  const unread = list.filter(n => !n.isRead).length;
  const badge = document.getElementById('notificationUnreadBadge');
  if (badge) {
    badge.textContent = unread > 99 ? '99+' : unread;
    badge.classList.toggle('hidden', unread === 0);
  }
  const container = document.getElementById('notifDrawerList');
  if (!container) return;
  if (!list.length) {
    container.innerHTML = `<div class="empty-state"><i class="fa-regular fa-bell-slash"></i><h4>All caught up</h4><p>No notifications yet for your role.</p></div>`;
    return;
  }
  container.innerHTML = list.map(n => `
    <div class="notif-item ${n.isRead ? '' : 'unread'}">
      <div class="notif-item-head">
        <span class="notif-item-title">${escapeHtml(n.title)}</span>
        <span class="badge badge-${n.type === 'danger' ? 'danger' : n.type === 'warning' ? 'warning' : n.type === 'success' ? 'success' : 'info'}">${escapeHtml(n.type)}</span>
      </div>
      <div class="notif-item-msg">${escapeHtml(n.message)}</div>
      <div class="notif-item-foot">
        <span>${timeAgo(n.createdAt)}</span>
        ${n.isRead ? '<span>Read</span>' : `<button type="button" class="btn btn-xs btn-ghost" data-mark-read="${escapeHtml(n.id)}">Mark read</button>`}
      </div>
    </div>
  `).join('');

  container.querySelectorAll('[data-mark-read]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = appState.notifications.find(x => x.id === btn.dataset.markRead);
      if (target) { target.isRead = true; saveState(); renderNotifications(); }
      callApi({ action: 'mark_notification_read', notificationId: btn.dataset.markRead }).catch(() => {});
    });
  });
}

function openNotificationDrawer() {
  document.getElementById('notificationDrawer')?.classList.add('open');
  document.getElementById('notificationBackdrop')?.classList.add('open');
  document.getElementById('notificationDrawer')?.setAttribute('aria-hidden', 'false');
  renderNotifications();
}

function closeNotificationDrawer() {
  document.getElementById('notificationDrawer')?.classList.remove('open');
  document.getElementById('notificationBackdrop')?.classList.remove('open');
  document.getElementById('notificationDrawer')?.setAttribute('aria-hidden', 'true');
}

/* Shared Notification Preferences widget mounted into Admin, Owner & Tenant settings */
function renderNotificationPrefsInto(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const p = appState.notificationPreferences || {};
  el.innerHTML = `
    <div class="switch-row">
      <div><strong>In-App Drawer Alerts</strong><small>Show unread counters &amp; slide-out alert cards.</small></div>
      <label class="toggle-switch"><input type="checkbox" data-pref="inApp" ${p.inApp !== false ? 'checked' : ''}><span class="toggle-slider"></span></label>
    </div>
    <div class="switch-row">
      <div><strong>Email Invoices &amp; Approvals</strong><small>Automated MailApp notices from Google Sheets backend.</small></div>
      <label class="toggle-switch"><input type="checkbox" data-pref="email" ${p.email !== false ? 'checked' : ''}><span class="toggle-slider"></span></label>
    </div>
    <div class="switch-row">
      <div><strong>Browser Web Push</strong><small>Desktop / mobile alerts when the tab is in the background.</small></div>
      <label class="toggle-switch"><input type="checkbox" data-pref="push" ${p.push ? 'checked' : ''}><span class="toggle-slider"></span></label>
    </div>
    <div class="switch-row">
      <div><strong>1-Click WhatsApp Reminders</strong><small>Enable pre-filled WhatsApp bill &amp; UPI link messages.</small></div>
      <label class="toggle-switch"><input type="checkbox" data-pref="whatsapp" ${p.whatsapp !== false ? 'checked' : ''}><span class="toggle-slider"></span></label>
    </div>
    <div class="d-flex gap-2 mt-3 flex-wrap">
      <button type="button" class="btn btn-primary btn-sm" data-save-prefs="${containerId}"><i class="fa-solid fa-floppy-disk"></i> Save Preferences</button>
      <button type="button" class="btn btn-outline btn-sm" data-enable-push><i class="fa-solid fa-bell"></i> Enable Web Push</button>
    </div>
  `;
  el.querySelector('[data-save-prefs]')?.addEventListener('click', async () => {
    const next = { ...appState.notificationPreferences };
    el.querySelectorAll('[data-pref]').forEach(cb => { next[cb.dataset.pref] = cb.checked; });
    appState.notificationPreferences = next;
    saveState();
    showToast('Notification preferences saved.', 'success');
    callApi({ action: 'update_notification_preferences', ...next }).catch(() => {});
  });
  el.querySelector('[data-enable-push]')?.addEventListener('click', async () => {
    if (!('Notification' in window)) return showToast('Browser does not support Web Push.', 'warning');
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      appState.notificationPreferences.push = true;
      saveState();
      renderNotificationPrefsInto(containerId);
      showToast('Browser push notifications enabled!', 'success');
    } else {
      showToast('Push notification permission denied.', 'warning');
    }
  });
}

/* ==================== METER OCR ENGINE ==================== */

async function runMeterOcr(dataUrl, onStatus) {
  if (!window.Tesseract || typeof window.Tesseract.recognize !== 'function') {
    onStatus?.({ state: 'unavailable', message: 'OCR engine still loading — enter reading manually.' });
    return null;
  }
  onStatus?.({ state: 'scanning', message: 'Reading numeric digits from meter dial...' });
  try {
    const result = await window.Tesseract.recognize(dataUrl, 'eng', {
      tessedit_char_whitelist: '0123456789.'
    });
    const raw = (result?.data?.text || '').replace(/[^0-9.]/g, ' ').trim();
    const matches = raw.match(/\d{2,7}(\.\d)?/g) || [];
    const digits = matches.sort((a, b) => b.length - a.length)[0] || '';
    const conf = Math.round(result?.data?.confidence || 0);
    if (digits) {
      onStatus?.({ state: 'done', digits, confidence: conf, message: `Detected ${digits} kWh (${conf}% confidence)` });
      return { digits: parseFloat(digits), confidence: conf };
    }
    onStatus?.({ state: 'empty', message: 'Could not clearly read digits — please type manually.' });
    return null;
  } catch (err) {
    onStatus?.({ state: 'error', message: 'OCR scan failed — please type reading manually.' });
    return null;
  }
}

/* ==================== PHOTO VIEWER ==================== */

function viewPhotoProof(dataUrl, title = 'Photo Proof') {
  if (!dataUrl) return showToast('No photo available.', 'info');
  const img = document.getElementById('photoViewerImg');
  const t = document.getElementById('photoViewerTitle');
  if (img) img.src = dataUrl;
  if (t) t.innerHTML = `<i class="fa-solid fa-image text-role"></i> ${escapeHtml(title)}`;
  openModal('photoViewerModal');
}

function viewMeterPhotoByBillId(billId) {
  const bill = (appState.bills || []).find(b => b.id === billId);
  if (!bill?.meterPhoto) return showToast('No meter photo attached to this bill.', 'info');
  viewPhotoProof(bill.meterPhoto, `Meter Proof — ${bill.billNumber} (${formatMonthYear(bill.month)})`);
}

/* ==================== WHATSAPP DISPATCH ==================== */

function buildBillWhatsAppText(bill) {
  const sym = getCurrency();
  const bal = round2((bill.totalAmount || 0) - (bill.paidAmount || 0));
  const upi = buildUpiLink(bal > 0 ? bal : bill.totalAmount, `Rent_${bill.billNumber}`);
  const lines = [
    `🏠 *RENT & ELECTRICITY BILL — ${(appState.owner?.name || 'OWNER').toUpperCase()}*`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `📄 Invoice: ${bill.billNumber}`,
    `🗓 Period: ${formatMonthYear(bill.month)}`,
    `👤 Tenant: ${bill.tenantName || appState.room.tenant?.name || 'Tenant'}`,
    `📍 Unit: ${appState.room.title}`,
    ``,
    `⚡ *Electricity Breakdown*`,
    `• Meter: ${bill.prevReading} → ${bill.currReading} kWh`,
    `• Consumed: ${bill.unitsConsumed} kWh @ ${sym}${bill.ratePerUnit}/unit`,
    `• Power Cost: ${formatMoney(bill.elecCost)}`,
    ``,
    `🏠 *Rent & Charges*`,
    `• Base Rent: ${formatMoney(bill.roomRent)}`
  ];
  if (bill.waterCharge > 0) lines.push(`• Water / Maint.: ${formatMoney(bill.waterCharge)}`);
  if (bill.otherCharge > 0) lines.push(`• Other Charges: ${formatMoney(bill.otherCharge)}`);
  lines.push(`━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`💰 *GRAND TOTAL: ${formatMoney(bill.totalAmount)}*`);
  lines.push(`💳 Status: ${bill.status.toUpperCase()}`);
  if (bal > 0) lines.push(`⚠️ Balance Due: ${formatMoney(bal)}`);
  if (bill.dueDate) lines.push(`📅 Due Date: ${formatDate(bill.dueDate)}`);
  if (bal > 0) {
    lines.push(`📲 UPI ID: ${appState.owner?.upiId || ''}`);
    lines.push(`🔗 Pay Now: ${upi}`);
  }
  lines.push(``, `Thank you! 🙏`);
  return lines.join('\n');
}

function sendBillWhatsApp(billId) {
  const bill = (appState.bills || []).find(b => b.id === billId);
  if (!bill) return;
  const phone = sanitizePhoneForWa(bill.tenantPhone || appState.room.tenant?.phone || '');
  const text = encodeURIComponent(buildBillWhatsAppText(bill));
  window.open(`https://wa.me/${phone}?text=${text}`, '_blank', 'noopener');
}

/* ==================== INVOICE & VERIFIED RECEIPT MODALS ==================== */

function openInvoiceModal(billId) {
  const bill = (appState.bills || []).find(b => b.id === billId);
  if (!bill) return;
  const bal = round2((bill.totalAmount || 0) - (bill.paidAmount || 0));
  const upi = buildUpiLink(bal > 0 ? bal : bill.totalAmount, `Bill_${bill.billNumber}`);
  const dueInfo = getDueStatus(bill);

  document.getElementById('invoiceModalBody').innerHTML = `
    <div class="printable-doc">
      <div class="d-flex justify-between align-start flex-wrap gap-2 mb-3">
        <div>
          <h3 class="mb-1">${escapeHtml(appState.owner?.name || 'Landlord')}</h3>
          <p class="fs-xs text-muted">${escapeHtml(appState.owner?.address || '')}</p>
          <p class="fs-xs text-muted">${escapeHtml(appState.owner?.phone || '')}</p>
        </div>
        <div class="text-right">
          <div class="mono fw-700">${escapeHtml(bill.billNumber)}</div>
          <span class="badge ${dueInfo.cls} mt-1">${escapeHtml(dueInfo.label)}</span>
        </div>
      </div>
      <hr class="divider">
      <div class="d-flex justify-between flex-wrap gap-2 fs-sm mb-3">
        <div><span class="text-muted">Billed To:</span> <strong>${escapeHtml(bill.tenantName || appState.room.tenant?.name || 'Tenant')}</strong></div>
        <div><span class="text-muted">Unit:</span> <strong>${escapeHtml(appState.room.title)}</strong></div>
        <div><span class="text-muted">Month:</span> <strong>${formatMonthYear(bill.month)}</strong></div>
      </div>
      <div class="receipt-meter mb-3">
        <div class="receipt-line"><span>Meter Readings</span><strong class="mono">${bill.prevReading} &rarr; ${bill.currReading} kWh</strong></div>
        <div class="receipt-line"><span>Units Consumed</span><strong class="mono text-warning">${bill.unitsConsumed} kWh @ ${getCurrency()}${bill.ratePerUnit}/unit</strong></div>
      </div>
      <div class="receipt-line"><span>Base Room Rent</span><strong class="mono">${formatMoney(bill.roomRent)}</strong></div>
      <div class="receipt-line"><span>Electricity Charges</span><strong class="mono">${formatMoney(bill.elecCost)}</strong></div>
      ${bill.waterCharge > 0 ? `<div class="receipt-line"><span>Water / Maintenance</span><strong class="mono">${formatMoney(bill.waterCharge)}</strong></div>` : ''}
      ${bill.otherCharge > 0 ? `<div class="receipt-line"><span>Other Charges</span><strong class="mono">${formatMoney(bill.otherCharge)}</strong></div>` : ''}
      <div class="receipt-total"><span>Total Amount</span><strong>${formatMoney(bill.totalAmount)}</strong></div>
      <div class="receipt-line mt-2"><span>Amount Paid</span><strong class="mono text-success">${formatMoney(bill.paidAmount || 0)}</strong></div>
      <div class="receipt-line"><span>Balance Due</span><strong class="mono ${bal > 0 ? 'text-danger' : 'text-success'}">${formatMoney(bal)}</strong></div>
      ${bal > 0 ? `
        <div class="upi-qr-box">
          <img src="${getQrUrl(upi, 140)}" alt="UPI QR">
          <div>
            <strong class="fs-sm d-block">Scan to Pay Balance</strong>
            <span class="mono fs-xs text-muted">${escapeHtml(appState.owner?.upiId || '')}</span>
          </div>
        </div>` : ''}
      ${bill.meterPhoto ? `<div class="mt-3"><span class="fs-xs text-muted d-block mb-1">Meter Photo Proof</span><img src="${bill.meterPhoto}" alt="Meter proof" style="max-height:140px;border-radius:8px;cursor:pointer;" onclick="viewMeterPhotoByBillId('${escapeHtml(bill.id)}')"></div>` : ''}
    </div>
  `;

  const isManager = ['admin', 'owner'].includes(appState.auth?.currentUser?.role);
  document.getElementById('invoiceModalFooter').innerHTML = `
    <button type="button" class="btn btn-outline btn-sm" id="invPrintBtn"><i class="fa-solid fa-print"></i> Print A4</button>
    ${isManager ? `<button type="button" class="btn btn-outline btn-sm" id="invEmailBtn"><i class="fa-solid fa-envelope"></i> Email</button>` : ''}
    <button type="button" class="btn btn-whatsapp btn-sm" onclick="sendBillWhatsApp('${escapeHtml(bill.id)}')"><i class="fa-brands fa-whatsapp"></i> WhatsApp</button>
    ${bal > 0 && appState.auth?.currentUser?.role === 'tenant' ? `<a href="${upi}" class="btn btn-success btn-sm"><i class="fa-solid fa-mobile-screen"></i> Pay UPI</a>` : ''}
    <button type="button" class="btn btn-primary btn-sm" data-close-modal="invoiceModal">Close</button>
  `;
  document.getElementById('invPrintBtn')?.addEventListener('click', () => printBillInvoice(bill.id));
  document.getElementById('invEmailBtn')?.addEventListener('click', async () => {
    try {
      const r = await apiSendBillEmail(bill);
      showToast(r?.status === 'success' ? 'Invoice emailed to tenant.' : (r?.message || 'Email dispatch unavailable.'), r?.status === 'success' ? 'success' : 'warning');
    } catch (e) {
      showToast(`Email failed: ${e.message}`, 'error');
    }
  });
  openModal('invoiceModal');
}

function openPaymentReceiptModal(billId) {
  const bill = (appState.bills || []).find(b => b.id === billId);
  if (!bill) return;
  const receiptId = 'RCPT-' + String(bill.billNumber || bill.id).replace(/[^A-Z0-9-]/gi, '').slice(-8);
  document.getElementById('paymentReceiptBody').innerHTML = `
    <div class="printable-doc text-center">
      <div class="verified-stamp mb-3"><i class="fa-solid fa-circle-check"></i> ${bill.verified ? 'Verified & Cleared' : 'Payment Recorded'}</div>
      <h3 class="mb-1">${formatMoney(bill.paidAmount || bill.totalAmount)}</h3>
      <p class="fs-xs text-muted mb-3">Receipt ID: <span class="mono">${escapeHtml(receiptId)}</span></p>
      <div class="credential-box text-left">
        <div class="cred-row"><span>Invoice #</span><strong class="mono">${escapeHtml(bill.billNumber)}</strong></div>
        <div class="cred-row"><span>Billing Month</span><strong>${formatMonthYear(bill.month)}</strong></div>
        <div class="cred-row"><span>Tenant</span><strong>${escapeHtml(bill.tenantName || appState.room.tenant?.name || 'Tenant')}</strong></div>
        <div class="cred-row"><span>Unit</span><strong>${escapeHtml(appState.room.title)}</strong></div>
        <div class="cred-row"><span>Payment Mode</span><strong>${escapeHtml(bill.paymentMode || 'UPI / Online')}</strong></div>
        <div class="cred-row"><span>Payment Date</span><strong>${formatDate(bill.paymentDate || new Date().toISOString())}</strong></div>
      </div>
      <p class="fs-xs text-dim mt-3">Received by ${escapeHtml(appState.owner?.name || 'Landlord')} &bull; RentPulse PRO</p>
    </div>
  `;
  document.getElementById('paymentReceiptFooter').innerHTML = `
    <button type="button" class="btn btn-outline btn-sm" id="rcptPrintBtn"><i class="fa-solid fa-print"></i> Print A4</button>
    <button type="button" class="btn btn-whatsapp btn-sm" onclick="sendBillWhatsApp('${escapeHtml(bill.id)}')"><i class="fa-brands fa-whatsapp"></i> Share</button>
    <button type="button" class="btn btn-primary btn-sm" data-close-modal="paymentReceiptModal">Done</button>
  `;
  document.getElementById('rcptPrintBtn')?.addEventListener('click', () => printPaymentReceipt(bill.id));
  openModal('paymentReceiptModal');
}

function printBillInvoice(billId) {
  const bill = (appState.bills || []).find(b => b.id === billId);
  if (!bill) return;
  const bal = round2((bill.totalAmount || 0) - (bill.paidAmount || 0));
  const upi = buildUpiLink(bal > 0 ? bal : bill.totalAmount, `Bill_${bill.billNumber}`);
  const dueInfo = getDueStatus(bill);
  printDocument(`Invoice ${bill.billNumber}`, `
    <div class="section-box grid-2">
      <div><span class="kv-label">Invoice Number</span><span class="kv-val mono">${escapeHtml(bill.billNumber)}</span></div>
      <div><span class="kv-label">Status</span><span class="badge">${escapeHtml(dueInfo.label)}</span></div>
      <div><span class="kv-label">Billed To</span><span class="kv-val">${escapeHtml(bill.tenantName || appState.room.tenant?.name || 'Tenant')}</span></div>
      <div><span class="kv-label">Property / Unit</span><span class="kv-val">${escapeHtml(appState.room.title || '—')}</span></div>
      <div><span class="kv-label">Billing Month</span><span class="kv-val">${formatMonthYear(bill.month)}</span></div>
      <div><span class="kv-label">Due Date</span><span class="kv-val">${bill.dueDate ? formatDate(bill.dueDate) : '—'}</span></div>
    </div>
    <div class="section-box">
      <div class="section-title">Sub-Meter Reading</div>
      <div class="grid-2">
        <div><span class="kv-label">Previous &rarr; Current</span><span class="kv-val mono">${bill.prevReading} &rarr; ${bill.currReading} kWh</span></div>
        <div><span class="kv-label">Units Consumed</span><span class="kv-val mono">${bill.unitsConsumed} kWh @ ${getCurrency()}${bill.ratePerUnit}/unit</span></div>
      </div>
    </div>
    <table>
      <thead><tr><th>Description</th><th class="text-right">Amount</th></tr></thead>
      <tbody>
        <tr><td>Base Room Rent</td><td class="text-right mono">${formatMoney(bill.roomRent)}</td></tr>
        <tr><td>Electricity Charges (${bill.unitsConsumed} kWh)</td><td class="text-right mono">${formatMoney(bill.elecCost)}</td></tr>
        ${bill.waterCharge > 0 ? `<tr><td>Water / Maintenance</td><td class="text-right mono">${formatMoney(bill.waterCharge)}</td></tr>` : ''}
        ${bill.otherCharge > 0 ? `<tr><td>Other Charges</td><td class="text-right mono">${formatMoney(bill.otherCharge)}</td></tr>` : ''}
        <tr class="total-row"><td>Grand Total</td><td class="text-right mono">${formatMoney(bill.totalAmount)}</td></tr>
        <tr><td>Amount Paid</td><td class="text-right mono">${formatMoney(bill.paidAmount || 0)}</td></tr>
        <tr><td><strong>Balance Due</strong></td><td class="text-right mono"><strong>${formatMoney(bal)}</strong></td></tr>
      </tbody>
    </table>
    ${bill.notes ? `<div class="section-box"><span class="kv-label">Notes</span><div class="kv-val">${escapeHtml(bill.notes)}</div></div>` : ''}
    ${bal > 0 ? `<div class="qr-row"><img src="${getQrUrl(upi, 180)}" alt="UPI QR"><div><div class="kv-val">Scan to Pay Balance via UPI</div><div class="print-meta-sub mono">${escapeHtml(appState.owner?.upiId || '')}</div><div class="print-meta-sub">Supports GPay, PhonePe, Paytm, BHIM</div></div></div>` : ''}
    ${bill.meterPhoto ? `<div class="section-box" style="margin-top:12px;"><span class="kv-label">Attached Meter Dial Photo Proof</span><img class="proof-img" src="${bill.meterPhoto}" alt="Meter proof"></div>` : ''}
    <div class="sig-row"><div class="sig-box">Tenant Signature</div><div class="sig-box" style="text-align:right;">Landlord / Owner Signature</div></div>
  `);
}

function printPaymentReceipt(billId) {
  const bill = (appState.bills || []).find(b => b.id === billId);
  if (!bill) return;
  const receiptId = 'RCPT-' + String(bill.billNumber || bill.id).replace(/[^A-Z0-9-]/gi, '').slice(-8);
  printDocument(`Payment Receipt ${receiptId}`, `
    <div style="text-align:center;margin:14px 0 22px;">
      <div class="stamp">${bill.verified ? 'Verified & Cleared' : 'Payment Recorded'}</div>
      <div style="font-size:24pt;font-weight:800;margin-top:12px;" class="mono">${formatMoney(bill.paidAmount || bill.totalAmount)}</div>
      <div class="print-meta-sub">Receipt ID: <span class="mono">${escapeHtml(receiptId)}</span></div>
    </div>
    <div class="section-box grid-2">
      <div><span class="kv-label">Invoice Number</span><span class="kv-val mono">${escapeHtml(bill.billNumber)}</span></div>
      <div><span class="kv-label">Billing Month</span><span class="kv-val">${formatMonthYear(bill.month)}</span></div>
      <div><span class="kv-label">Received From</span><span class="kv-val">${escapeHtml(bill.tenantName || appState.room.tenant?.name || 'Tenant')}</span></div>
      <div><span class="kv-label">Property / Unit</span><span class="kv-val">${escapeHtml(appState.room.title || '—')}</span></div>
      <div><span class="kv-label">Payment Mode</span><span class="kv-val">${escapeHtml(bill.paymentMode || 'UPI / Online')}</span></div>
      <div><span class="kv-label">Payment Date</span><span class="kv-val">${formatDate(bill.paymentDate || new Date().toISOString())}</span></div>
    </div>
    <div class="sig-row"><div class="sig-box">Tenant Acknowledgement</div><div class="sig-box" style="text-align:right;">Received by ${escapeHtml(appState.owner?.name || 'Landlord')}</div></div>
  `);
}

/* ==================== RECORD PAYMENT MODAL ==================== */

function openPaymentModal(billId) {
  const bill = (appState.bills || []).find(b => b.id === billId);
  if (!bill) return;
  const due = round2((bill.totalAmount || 0) - (bill.paidAmount || 0));
  document.getElementById('payBillId').value = bill.id;
  document.getElementById('payBillSummary').innerHTML = `<div><strong>${escapeHtml(bill.billNumber)}</strong> (${formatMonthYear(bill.month)}) &bull; Remaining: <strong class="mono">${formatMoney(due)}</strong></div>`;
  document.getElementById('payAmountInput').value = due > 0 ? due : bill.totalAmount;
  document.getElementById('payDateInput').value = new Date().toISOString().slice(0, 10);
  document.getElementById('payNotesInput').value = '';
  openModal('paymentModal');
}

function setupSharedPaymentForm() {
  document.getElementById('paymentForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const id = document.getElementById('payBillId').value;
    const amt = round2(parseFloat(document.getElementById('payAmountInput').value) || 0);
    const mode = document.getElementById('payModeInput').value;
    const date = document.getElementById('payDateInput').value || new Date().toISOString().slice(0, 10);
    const notes = document.getElementById('payNotesInput').value.trim();

    const bill = (appState.bills || []).find(b => b.id === id);
    if (!bill) return;
    if (amt <= 0) return showToast('Enter a valid payment amount.', 'warning');

    bill.paidAmount = round2(Math.min(bill.totalAmount, (bill.paidAmount || 0) + amt));
    bill.balanceDue = round2(Math.max(0, bill.totalAmount - bill.paidAmount));
    bill.status = bill.balanceDue <= 0.01 ? 'Paid' : 'Partial';
    bill.paymentMode = mode;
    bill.paymentDate = date;
    bill.verified = true;
    if (notes) bill.notes = bill.notes ? `${bill.notes} | ${notes}` : notes;

    saveState();
    closeModal('paymentModal');
    addInAppNotification({
      title: `Payment Received (${bill.billNumber})`,
      message: `${formatMoney(amt)} received via ${mode}. Status: ${bill.status}.`,
      type: 'success',
      targetRole: 'all'
    });
    if (typeof renderAllViews === 'function') renderAllViews();
    showToast(`Recorded ${formatMoney(amt)} payment.`, 'success');
    pushToGoogleSheets({ silent: true });
  });
}

/* ==================== CREDENTIAL DISPLAY MODAL ==================== */

function displayCredentialsModal({ role, name, username, password, phone = '' }) {
  lastCredentialShare = { role, name, username, password, phone };
  document.getElementById('credRole').textContent = role.toUpperCase();
  document.getElementById('credName').textContent = name;
  document.getElementById('credUsername').textContent = username;
  document.getElementById('credPassword').textContent = password;
  openModal('credentialDisplayModal');
}

function setupSharedCredentialModal() {
  document.getElementById('copyCredentialsBtn')?.addEventListener('click', () => {
    if (!lastCredentialShare) return;
    const c = lastCredentialShare;
    copyText(`RentPulse PRO Login (${c.role})\nName: ${c.name}\nUsername: ${c.username}\nPassword: ${c.password}`, 'Credentials copied!');
  });
  document.getElementById('shareCredsWaBtn')?.addEventListener('click', () => {
    if (!lastCredentialShare) return;
    const c = lastCredentialShare;
    const phone = sanitizePhoneForWa(c.phone);
    const msg = encodeURIComponent(`Welcome to RentPulse PRO!\nRole: ${c.role}\nUsername: ${c.username}\nTemporary Password: ${c.password}\n\nPlease sign in and update your password on first login.`);
    window.open(`https://wa.me/${phone}?text=${msg}`, '_blank', 'noopener');
  });
}

/* ==================== DEPOSITS & MOVE-OUT SETTLEMENT ==================== */

function setupSharedDepositModals() {
  document.getElementById('recordDepositForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const dep = {
      id: 'DEP-' + Date.now().toString().slice(-6),
      tenantName: document.getElementById('depTenantName').value.trim(),
      originalDeposit: round2(parseFloat(document.getElementById('depAmount').value) || 0),
      paymentDate: document.getElementById('depDate').value,
      deductions: 0,
      refundPaid: 0,
      status: 'Active Escrow',
      notes: document.getElementById('depNotes').value.trim(),
      updatedAt: new Date().toISOString()
    };
    appState.securityDeposits = appState.securityDeposits || [];
    appState.securityDeposits.unshift(dep);
    saveState();
    closeModal('recordDepositModal');
    addInAppNotification({
      title: 'Security Deposit Recorded',
      message: `${formatCurrency(dep.originalDeposit)} recorded in escrow for ${dep.tenantName}.`,
      type: 'info',
      targetRole: 'all'
    });
    if (typeof renderAllViews === 'function') renderAllViews();
    showToast('Security deposit recorded.', 'success');
    callApi({ action: 'record_security_deposit', ...dep }).catch(() => pushToGoogleSheets({ silent: true }));
  });

  const recalc = () => {
    const orig = parseFloat(document.getElementById('settleOriginalDep')?.value) || 0;
    const rent = parseFloat(document.getElementById('settleUnpaidRent')?.value) || 0;
    const elec = parseFloat(document.getElementById('settleUnpaidElec')?.value) || 0;
    const dmg = parseFloat(document.getElementById('settleDamage')?.value) || 0;
    const oth = parseFloat(document.getElementById('settleOther')?.value) || 0;
    const ded = round2(rent + elec + dmg + oth);
    const refund = round2(Math.max(0, orig - ded));
    const shortfall = round2(Math.max(0, ded - orig));
    document.getElementById('settleTotalDeductions').textContent = formatMoney(ded);
    document.getElementById('settleRefundPayable').textContent = formatMoney(refund);
    document.getElementById('settleShortfallRow').classList.toggle('hidden', shortfall <= 0);
    document.getElementById('settleShortfall').textContent = formatMoney(shortfall);
  };
  ['settleOriginalDep', 'settleUnpaidRent', 'settleUnpaidElec', 'settleDamage', 'settleOther'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', recalc);
  });

  document.getElementById('moveOutSettlementForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const depId = document.getElementById('settleDepId').value;
    const tenantName = document.getElementById('settleTenantName').value.trim();
    const orig = round2(parseFloat(document.getElementById('settleOriginalDep').value) || 0);
    const unpaidRent = round2(parseFloat(document.getElementById('settleUnpaidRent').value) || 0);
    const unpaidElec = round2(parseFloat(document.getElementById('settleUnpaidElec').value) || 0);
    const damage = round2(parseFloat(document.getElementById('settleDamage').value) || 0);
    const other = round2(parseFloat(document.getElementById('settleOther').value) || 0);
    const totalDed = round2(unpaidRent + unpaidElec + damage + other);
    const refundPayable = round2(Math.max(0, orig - totalDed));

    const settlement = {
      id: 'SET-' + Date.now().toString().slice(-6),
      tenantName,
      originalDeposit: orig,
      unpaidRent,
      unpaidElec,
      damage,
      other,
      totalDeductions: totalDed,
      refundPayable,
      settledAt: new Date().toISOString()
    };
    appState.settlements = appState.settlements || [];
    appState.settlements.unshift(settlement);

    if (depId) {
      const d = (appState.securityDeposits || []).find(x => x.id === depId);
      if (d) { d.deductions = totalDed; d.refundPaid = refundPayable; d.status = 'Settled'; d.updatedAt = settlement.settledAt; }
    }
    saveState();
    closeModal('moveOutSettlementModal');
    addInAppNotification({
      title: `Move-Out Settlement (${tenantName})`,
      message: `Deductions: ${formatCurrency(totalDed)} • Net Refund: ${formatCurrency(refundPayable)}.`,
      type: 'info',
      targetRole: 'all'
    });
    if (typeof renderAllViews === 'function') renderAllViews();
    showToast('Move-out settlement recorded.', 'success');
    callApi({ action: 'calculate_move_out_settlement', ...settlement }).catch(() => pushToGoogleSheets({ silent: true }));
  });
}

function openMoveOutSettlementModal(depId = null) {
  const deposits = appState.securityDeposits || [];
  const d = depId ? deposits.find(x => x.id === depId) : deposits[0];
  document.getElementById('settleDepId').value = d?.id || '';
  document.getElementById('settleTenantName').value = d?.tenantName || appState.room.tenant?.name || '';
  document.getElementById('settleOriginalDep').value = d?.originalDeposit ?? appState.room.tenant?.deposit ?? 0;

  const unpaid = (appState.bills || []).filter(b => b.status !== 'Paid');
  const unpaidElec = round2(unpaid.reduce((s, b) => s + (Number(b.elecCost) || 0), 0));
  const unpaidRent = round2(unpaid.reduce((s, b) => s + Math.max(0, (Number(b.totalAmount) || 0) - (Number(b.paidAmount) || 0) - (Number(b.elecCost) || 0)), 0));
  document.getElementById('settleUnpaidRent').value = unpaidRent;
  document.getElementById('settleUnpaidElec').value = unpaidElec;
  document.getElementById('settleDamage').value = 0;
  document.getElementById('settleOther').value = 0;
  document.getElementById('settleOriginalDep').dispatchEvent(new Event('input'));
  openModal('moveOutSettlementModal');
}

/* ==================== OFFLINE QUEUE MODAL ==================== */

function renderOfflineSyncModal() {
  const body = document.getElementById('offlineSyncBody');
  if (!body) return;
  const q = appState.offlineQueue || [];
  if (!q.length) {
    body.innerHTML = `<div class="empty-state" style="padding:1.5rem 0;"><i class="fa-solid fa-cloud-check text-success"></i><h4>All synced</h4><p>No pending offline drafts or actions in queue.</p></div>`;
    return;
  }
  body.innerHTML = q.map(item => `
    <div class="switch-row">
      <div><strong>${escapeHtml(item.label || item.type)}</strong><small>${timeAgo(item.createdAt)}</small></div>
      <span class="badge badge-warning">Pending</span>
    </div>
  `).join('');
}

function setupSharedFeatures() {
  setupSharedPaymentForm();
  setupSharedCredentialModal();
  setupSharedDepositModals();

  document.getElementById('notificationBellBtn')?.addEventListener('click', openNotificationDrawer);
  document.getElementById('closeNotifDrawerBtn')?.addEventListener('click', closeNotificationDrawer);
  document.getElementById('notificationBackdrop')?.addEventListener('click', closeNotificationDrawer);
  document.getElementById('markAllNotifsReadBtn')?.addEventListener('click', () => {
    getVisibleNotifications().forEach(n => { n.isRead = true; });
    saveState();
    renderNotifications();
    showToast('All notifications marked read.', 'info');
  });

  document.getElementById('offlineStatusBtn')?.addEventListener('click', () => {
    renderOfflineSyncModal();
    openModal('offlineSyncModal');
  });
  document.getElementById('runOfflineSyncBtn')?.addEventListener('click', syncOfflineQueue);
  document.getElementById('clearOfflineQueueBtn')?.addEventListener('click', () => {
    appState.offlineQueue = [];
    saveState();
    updateNetworkStatus();
    renderOfflineSyncModal();
    showToast('Offline queue cleared.', 'info');
  });
}

/* ==================== OVERDUE REMINDERS CENTER ==================== */

function openOverdueRemindersModal() {
  const unpaid = (appState.bills || []).filter(b => b.status !== 'Paid');
  const body = document.getElementById('remindersModalBody');
  if (!body) return;
  if (!unpaid.length) {
    body.innerHTML = `<div class="empty-state" style="padding:1.5rem 0;"><i class="fa-solid fa-circle-check text-success"></i><h4>All rent bills are paid!</h4><p>No pending or overdue invoices require reminders.</p></div>`;
  } else {
    const totalPending = round2(unpaid.reduce((s, b) => s + Math.max(0, (Number(b.totalAmount) || 0) - (Number(b.paidAmount) || 0)), 0));
    body.innerHTML = `
      <div class="alert-banner warning mb-3">
        <span><strong>${unpaid.length}</strong> pending bill(s) totaling <strong class="mono">${formatMoney(totalPending)}</strong></span>
      </div>
      <div style="display:flex;flex-direction:column;gap:0.6rem;">
        ${unpaid.map(b => {
          const bal = round2(Math.max(0, (Number(b.totalAmount) || 0) - (Number(b.paidAmount) || 0)));
          const due = getDueStatus(b);
          return `<div class="switch-row" style="margin-bottom:0;">
            <div>
              <strong>${escapeHtml(b.billNumber)} — ${escapeHtml(b.tenantName || appState.room.tenant?.name || 'Tenant')}</strong>
              <small>${formatMonthYear(b.month)} &bull; Due: <span class="mono">${formatMoney(bal)}</span> &bull; <span class="badge ${due.cls}">${escapeHtml(due.label)}</span></small>
            </div>
            <div class="row-actions">
              <button type="button" class="btn btn-xs btn-outline" onclick="closeModal('remindersModal');openInvoiceModal('${escapeHtml(b.id)}')">View</button>
              <button type="button" class="btn btn-xs btn-whatsapp" onclick="sendBillWhatsApp('${escapeHtml(b.id)}')"><i class="fa-brands fa-whatsapp"></i> Send</button>
            </div>
          </div>`;
        }).join('')}
      </div>
    `;
  }
  openModal('remindersModal');
}
