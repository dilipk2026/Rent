/**
 * RentPulse PRO — Verified Tenant Self-Service Workspace Module
 * Strictly isolated to the active tenant's tenancy, bills, receipts, meter submissions & deposit
 */

let tenantMeterPhoto = null;
let tenantOcrDigits = null;
let tenantChart = null;

function getTenantBills() {
  const user = appState.auth?.currentUser;
  const bills = appState.bills || [];
  if (!user || user.role !== 'tenant') return bills;
  const uName = (user.name || '').toLowerCase();
  const uPhone = (user.phone || '').replace(/\D/g, '').slice(-10);
  // Strict isolation: match tenant name/phone or fallback when single-room belongs to this tenant
  const matched = bills.filter(b => {
    const bName = (b.tenantName || '').toLowerCase();
    const bPhone = (b.tenantPhone || '').replace(/\D/g, '').slice(-10);
    if (bName && uName && bName === uName) return true;
    if (bPhone && uPhone && bPhone === uPhone) return true;
    return !bName && !bPhone;
  });
  return matched;
}

function renderTenantHome() {
  const user = appState.auth?.currentUser || {};
  const room = appState.room || {};
  const owner = appState.owner || {};
  const bills = getTenantBills();
  const balance = round2(bills.reduce((s, b) => s + Math.max(0, (Number(b.totalAmount) || 0) - (Number(b.paidAmount) || 0)), 0));
  const upiLink = buildUpiLink(balance > 0 ? balance : (room.baseRent || 0), `Rent_${user.name || 'Tenant'}`);

  document.getElementById('tpTenantName').textContent = user.name || room.tenant?.name || 'Tenant';
  document.getElementById('tpRoomTitle').textContent = `${room.title || 'Room 1'} • ${formatCurrency(room.baseRent || 0)}/mo`;
  document.getElementById('tpMeterSerial').textContent = room.meterSerial || 'MTR-101';
  document.getElementById('tpDepositAmt').textContent = formatCurrency(room.tenant?.deposit || 0);
  document.getElementById('tpBalanceDue').textContent = formatMoney(balance);
  document.getElementById('tpBalanceDue').className = `hero-metric-value ${balance > 0 ? 'text-danger' : 'text-success'}`;
  document.getElementById('tpDueDateText').textContent = balance > 0 ? 'Please clear balance before due date' : 'All bills cleared!';

  document.getElementById('tpPayUpiBtn').href = upiLink;
  document.getElementById('tpUpiQrImg').src = getQrUrl(upiLink, 150);
  document.getElementById('tpUpiIdLabel').textContent = owner.upiId || '';
  document.getElementById('tpOwnerName').textContent = owner.name || 'Owner';
  document.getElementById('tpOwnerPhone').textContent = owner.phone || '—';
  document.getElementById('tpOwnerAddress').textContent = owner.address || '—';
  document.getElementById('tpCallOwnerBtn').href = `tel:${String(owner.phone || '').replace(/\s+/g, '')}`;
  document.getElementById('tpWaOwnerBtn').href = `https://wa.me/${sanitizePhoneForWa(owner.phone)}?text=${encodeURIComponent(`Hi ${owner.name || ''}, this is ${user.name || 'your tenant'} regarding ${room.title || 'the room'}.`)}`;

  const wrap = document.getElementById('tpRecentBillsWrap');
  if (!bills.length) {
    wrap.innerHTML = `<div class="empty-state"><i class="fa-solid fa-file-invoice"></i><h4>No invoices yet</h4><p>Your monthly rent &amp; electricity invoices will appear here.</p></div>`;
  } else {
    wrap.innerHTML = `<div class="table-wrap"><table class="data-table">
      <thead><tr><th>Invoice</th><th>Month</th><th>Total</th><th>Status</th><th class="text-right">Action</th></tr></thead>
      <tbody>
        ${bills.slice(0, 5).map(b => {
          const due = getDueStatus(b);
          return `<tr>
            <td class="mono fw-600">${escapeHtml(b.billNumber)}</td>
            <td>${formatMonthYear(b.month)}</td>
            <td class="mono">${formatMoney(b.totalAmount)}</td>
            <td><span class="badge ${due.cls}">${escapeHtml(due.label)}</span></td>
            <td class="text-right"><button type="button" class="btn btn-xs btn-outline" onclick="openInvoiceModal('${escapeHtml(b.id)}')">View</button></td>
          </tr>`;
        }).join('')}
      </tbody>
    </table></div>`;
  }
}

function renderTenantBills() {
  const bills = getTenantBills();
  document.getElementById('tpBillsCountBadge').textContent = `${bills.length} Bill${bills.length === 1 ? '' : 's'}`;
  const tbody = document.getElementById('tenantBillsTableBody');
  const empty = document.getElementById('tpEmptyBillsState');
  if (!bills.length) {
    tbody.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  tbody.innerHTML = bills.map(b => {
    const due = getDueStatus(b);
    return `
      <tr>
        <td class="mono fw-600">${escapeHtml(b.billNumber)}</td>
        <td><span class="cell-primary">${formatMonthYear(b.month)}</span><span class="cell-sub">${b.dueDate ? 'Due ' + formatDate(b.dueDate) : ''}</span></td>
        <td class="mono">${b.unitsConsumed} kWh</td>
        <td class="mono fw-600">${formatMoney(b.totalAmount)}</td>
        <td class="mono text-success">${formatMoney(b.paidAmount || 0)}</td>
        <td><span class="badge ${due.cls}">${escapeHtml(due.label)}</span></td>
        <td class="text-right">
          <div class="row-actions">
            <button type="button" class="btn btn-xs btn-outline" onclick="openInvoiceModal('${escapeHtml(b.id)}')">Invoice</button>
            ${b.status === 'Paid' ? `<button type="button" class="btn btn-xs btn-success-soft" onclick="openPaymentReceiptModal('${escapeHtml(b.id)}')">Receipt</button>` : ''}
            ${b.meterPhoto ? `<button type="button" class="btn btn-xs btn-secondary" onclick="viewMeterPhotoByBillId('${escapeHtml(b.id)}')"><i class="fa-solid fa-image"></i></button>` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderTenantMeter() {
  document.getElementById('tmSerialBadge').textContent = appState.room?.meterSerial || 'MTR-101';
  document.getElementById('tmPrevReading').value = appState.room?.currentMeter ?? 0;

  const list = appState.meterSubmissions || [];
  const el = document.getElementById('tmHistoryList');
  el.innerHTML = list.length ? list.slice(0, 8).map(m => `
    <div class="activity-item">
      <div class="activity-dot" style="background:var(--role-tenant-soft);color:var(--role-tenant);"><i class="fa-solid fa-bolt"></i></div>
      <div class="flex-1">
        <div class="activity-title mono">${m.prevReading} → ${m.currReading} kWh (${m.unitsConsumed} u)</div>
        <div class="activity-desc">${escapeHtml(m.notes || 'Submitted for landlord review')}</div>
        <div class="activity-time">${timeAgo(m.submittedAt)} &bull; <span class="badge ${m.synced ? 'badge-success' : 'badge-warning'}">${m.synced ? 'Synced' : 'Local / Queued'}</span></div>
      </div>
    </div>
  `).join('') : `<div class="empty-state" style="padding:1.25rem 0;"><i class="fa-solid fa-camera"></i><p>No readings submitted yet. Use the form to log today's reading.</p></div>`;
}

function renderTenantUsage() {
  const bills = [...getTenantBills()].reverse();
  if (window.Chart) {
    const ctx = document.getElementById('tenantUsageChart');
    if (ctx) {
      if (tenantChart) tenantChart.destroy();
      const cp = chartPalette();
      tenantChart = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: bills.length ? bills.map(b => formatMonthYear(b.month)) : ['No Data'],
          datasets: [{ label: 'My kWh Usage', data: bills.length ? bills.map(b => b.unitsConsumed || 0) : [0], backgroundColor: 'rgba(56,189,248,0.72)', borderRadius: 6 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: cp.text } } }, scales: { x: { ticks: { color: cp.text }, grid: { display: false } }, y: { ticks: { color: cp.text }, grid: { color: cp.grid } } } }
      });
    }
  }

  const depEl = document.getElementById('tenantDepositCard');
  const userName = (appState.auth?.currentUser?.name || '').toLowerCase();
  const dep = (appState.securityDeposits || []).find(d => (d.tenantName || '').toLowerCase() === userName)
    || { originalDeposit: appState.room.tenant?.deposit || 0, deductions: 0, refundPaid: 0, status: 'Active Escrow', paymentDate: appState.room.tenant?.moveInDate };
  const bal = round2(Math.max(0, (Number(dep.originalDeposit) || 0) - (Number(dep.deductions) || 0) - (Number(dep.refundPaid) || 0)));
  depEl.innerHTML = `
    <div class="credential-box mb-3">
      <div class="cred-row"><span>Escrow Status</span><span class="badge ${dep.status === 'Settled' ? 'badge-neutral' : 'badge-success'}">${escapeHtml(dep.status || 'Active Escrow')}</span></div>
      <div class="cred-row"><span>Original Deposit</span><strong class="mono">${formatCurrency(dep.originalDeposit)}</strong></div>
      <div class="cred-row"><span>Paid Date</span><span>${formatDate(dep.paymentDate)}</span></div>
      <div class="cred-row"><span>Approved Deductions</span><strong class="mono text-danger">${formatCurrency(dep.deductions || 0)}</strong></div>
      <div class="cred-row"><span>Current Escrow Balance</span><strong class="mono text-success fs-lg">${formatCurrency(bal)}</strong></div>
    </div>
    <p class="fs-xs text-muted"><i class="fa-solid fa-circle-info text-info"></i> Security deposits are held separately from monthly rent and settled transparently at move-out.</p>
  `;
}

function renderTenantProfile() {
  const u = appState.auth?.currentUser || {};
  document.getElementById('tpProfileInfoBox').innerHTML = `
    <div class="cred-row"><span>Full Name</span><strong>${escapeHtml(u.name || '—')}</strong></div>
    <div class="cred-row"><span>Username</span><span class="mono">${escapeHtml(u.username || '—')}</span></div>
    <div class="cred-row"><span>Phone</span><span class="mono">${escapeHtml(u.phone || '—')}</span></div>
    <div class="cred-row"><span>Email</span><span>${escapeHtml(u.email || '—')}</span></div>
  `;
  const phoneInp = document.getElementById('tpEditPhone');
  const emInp = document.getElementById('tpEditEmergency');
  if (phoneInp) phoneInp.value = u.phone || appState.room.tenant?.phone || '';
  if (emInp) emInp.value = appState.room.tenant?.emergency || '';
  renderNotificationPrefsInto('tenantNotifPrefsMount');
}

function setupTenantRole() {
  const currInp = document.getElementById('tmCurrReading');
  currInp?.addEventListener('input', () => {
    const prev = parseFloat(document.getElementById('tmPrevReading').value) || 0;
    const curr = parseFloat(currInp.value) || 0;
    const units = round2(Math.max(0, curr - prev));
    const est = round2(units * (appState.room.defaultElecRate || 8));
    document.getElementById('tmEstUnits').textContent = `${units.toFixed(1)} kWh`;
    document.getElementById('tmEstCost').textContent = formatMoney(est);
  });

  const drop = document.getElementById('tmDropzone');
  const inp = document.getElementById('tmPhotoInput');
  drop?.addEventListener('click', e => {
    if (e.target.id === 'tmClearPhotoBtn') return;
    inp?.click();
  });
  inp?.addEventListener('change', async () => {
    const file = inp.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      inp.value = '';
      return showToast('Please select a valid image file (JPG, PNG, WebP).', 'warning');
    }
    if (file.size > 8 * 1024 * 1024) {
      inp.value = '';
      return showToast('Image must be smaller than 8 MB.', 'warning');
    }
    tenantMeterPhoto = await compressImageFile(file, 960, 0.72);
    document.getElementById('tmPhotoPreview').src = tenantMeterPhoto;
    document.getElementById('tmDropPrompt').classList.add('hidden');
    document.getElementById('tmPhotoPreviewWrap').classList.remove('hidden');

    const banner = document.getElementById('tmOcrBanner');
    const msg = document.getElementById('tmOcrMsg');
    const apply = document.getElementById('tmOcrApplyBtn');
    banner.classList.remove('hidden');
    apply.classList.add('hidden');
    await runMeterOcr(tenantMeterPhoto, res => {
      msg.textContent = res.message;
      if (res.state === 'done') {
        tenantOcrDigits = res.digits;
        apply.textContent = `Use ${res.digits}`;
        apply.classList.remove('hidden');
      }
    });
  });
  document.getElementById('tmOcrApplyBtn')?.addEventListener('click', () => {
    if (tenantOcrDigits !== null) {
      currInp.value = tenantOcrDigits;
      currInp.dispatchEvent(new Event('input'));
    }
  });
  document.getElementById('tmClearPhotoBtn')?.addEventListener('click', e => {
    e.stopPropagation();
    tenantMeterPhoto = null;
    if (inp) inp.value = '';
    document.getElementById('tmDropPrompt').classList.remove('hidden');
    document.getElementById('tmPhotoPreviewWrap').classList.add('hidden');
    document.getElementById('tmOcrBanner').classList.add('hidden');
  });

  document.getElementById('tenantMeterForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const prev = parseFloat(document.getElementById('tmPrevReading').value) || 0;
    const curr = parseFloat(currInp.value) || 0;
    if (curr < prev) return showToast('Reading cannot be lower than previous value.', 'warning');

    const units = round2(curr - prev);
    const notes = document.getElementById('tmNotes').value.trim();
    const rec = {
      id: 'MR-' + Date.now().toString().slice(-6),
      meterSerial: appState.room.meterSerial || 'MTR-101',
      previousReading: prev,
      currentReading: curr,
      prevReading: prev,
      currReading: curr,
      unitsConsumed: units,
      notes,
      photoDataUrl: tenantMeterPhoto,
      submittedAt: new Date().toISOString(),
      synced: false
    };

    try {
      const r = await apiSubmitMeterReading({ ...rec, photoBase64: tenantMeterPhoto });
      if (r?.status === 'success') rec.synced = true;
      else throw new Error('offline');
    } catch {
      queueOfflineAction('submit_meter_reading', `Meter reading: ${curr} kWh`, { action: 'submit_meter_reading', ...rec });
    }

    appState.meterSubmissions = appState.meterSubmissions || [];
    appState.meterSubmissions.unshift(rec);
    addInAppNotification({
      title: 'Tenant Submitted Meter Reading',
      message: `${appState.auth.currentUser?.name || 'Tenant'} reported ${curr} kWh (${units} units).`,
      type: 'info',
      targetRole: 'owner'
    });
    saveState();

    e.target.reset();
    document.getElementById('tmClearPhotoBtn')?.click();
    renderTenantMeter();
    showToast(rec.synced ? 'Meter reading sent to landlord!' : 'Saved offline — will sync automatically.', 'success');
  });

  document.getElementById('tpChangePasswordForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const currentPassword = document.getElementById('tpCurrPwd').value;
    const newPassword = document.getElementById('tpNewPwd').value;
    const confirmPassword = document.getElementById('tpConfirmPwd').value;
    if (newPassword !== confirmPassword) return showToast('New passwords do not match.', 'warning');
    try {
      const r = await callApi({ action: 'auth_change_password', currentPassword, newPassword });
      if (r?.status === 'success') {
        e.target.reset();
        showToast('Password updated successfully!', 'success');
      } else {
        showToast(r?.message || 'Could not update password.', 'error');
      }
    } catch (err) {
      showToast(`Network error: ${err.message}`, 'error');
    }
  });
}
