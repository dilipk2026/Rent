/**
 * RentPulse PRO — Property Owner Workspace Module
 * Overview, Bill Generator + OCR + Anomaly Guard, Ledger, Deposits, Analytics, Tenants, Settings
 */

let ownerLedgerFilter = 'all';
let ownerMeterPhotoData = null;
let ownerOcrDigits = null;
let chartMini = null;
let chartEnergy = null;
let chartRevenue = null;
let chartBreakdown = null;

function renderOwnerOverview() {
  const room = appState.room || {};
  const t = room.tenant;
  document.getElementById('heroRoomTitle').textContent = room.title || 'Room 1';
  document.getElementById('heroOccupancyText').textContent = t ? 'OCCUPIED' : 'VACANT';
  document.getElementById('heroTenantMeta').innerHTML = t ? `<i class="fa-solid fa-user text-role"></i> ${escapeHtml(t.name)}` : `<i class="fa-solid fa-door-open text-warning"></i> No active tenant`;
  document.getElementById('heroPhoneMeta').innerHTML = t ? `<i class="fa-brands fa-whatsapp text-success"></i> ${escapeHtml(t.phone)}` : '';
  document.getElementById('heroRentMeta').innerHTML = `<i class="fa-solid fa-tag text-warning"></i> ${formatCurrency(room.baseRent || 0)}/mo`;
  document.getElementById('heroCurrentMeter').textContent = `${Number(room.currentMeter || 0).toFixed(1)} kWh`;
  document.getElementById('heroMeterSerial').textContent = `Sub-meter: ${room.meterSerial || 'MTR-101'}`;
  document.getElementById('vacateTenantBtn')?.classList.toggle('hidden', !t);

  const bills = appState.bills || [];
  const collected = round2(bills.reduce((s, b) => s + (Number(b.paidAmount) || 0), 0));
  const pending = round2(bills.reduce((s, b) => s + Math.max(0, (Number(b.totalAmount) || 0) - (Number(b.paidAmount) || 0)), 0));
  const unpaidCount = bills.filter(b => b.status !== 'Paid').length;
  const units = round2(bills.reduce((s, b) => s + (Number(b.unitsConsumed) || 0), 0));
  const elecCost = round2(bills.reduce((s, b) => s + (Number(b.elecCost) || 0), 0));
  const escrow = round2((appState.securityDeposits || []).reduce((s, d) => s + Math.max(0, (Number(d.originalDeposit) || 0) - (Number(d.deductions) || 0) - (Number(d.refundPaid) || 0)), 0));

  document.getElementById('kpiTotalCollected').textContent = formatCurrency(collected);
  document.getElementById('kpiPendingDue').textContent = formatCurrency(pending);
  document.getElementById('kpiPendingCount').textContent = `${unpaidCount} unpaid/partial bill(s)`;
  document.getElementById('kpiTotalUnits').textContent = `${units.toFixed(1)} kWh`;
  document.getElementById('kpiPowerCost').textContent = `${formatCurrency(elecCost)} energy billed`;
  document.getElementById('kpiEscrowHeld').textContent = formatCurrency(escrow || (t?.deposit || 0));
  document.getElementById('kpiTotalBillsFoot').textContent = `${bills.length} total invoice(s)`;

  const wrap = document.getElementById('ownerOverviewBillsWrap');
  if (wrap) {
    if (!bills.length) {
      wrap.innerHTML = `<div class="empty-state"><i class="fa-solid fa-calculator"></i><h4>No invoices yet</h4><p>Generate your first monthly rent &amp; electricity bill to start tracking dues.</p></div>`;
    } else {
      wrap.innerHTML = `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>Bill #</th><th>Month</th><th>Total</th><th>Status</th><th class="text-right">Quick</th></tr></thead>
        <tbody>
          ${bills.slice(0, 5).map(b => {
            const due = getDueStatus(b);
            return `<tr>
              <td class="mono fw-600">${escapeHtml(b.billNumber)}</td>
              <td>${formatMonthYear(b.month)}</td>
              <td class="mono">${formatMoney(b.totalAmount)}</td>
              <td><span class="badge ${due.cls}">${escapeHtml(due.label)}</span></td>
              <td class="text-right">
                <div class="row-actions">
                  ${b.status !== 'Paid' ? `<button type="button" class="btn btn-xs btn-success" onclick="openPaymentModal('${escapeHtml(b.id)}')">Pay</button>` : ''}
                  <button type="button" class="btn btn-xs btn-whatsapp" onclick="sendBillWhatsApp('${escapeHtml(b.id)}')"><i class="fa-brands fa-whatsapp"></i></button>
                </div>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table></div>`;
    }
  }
  renderOwnerMiniChart();
}

function prefillBillingForm() {
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const due = new Date(now.getFullYear(), now.getMonth(), 5);
  if (due < now) due.setMonth(due.getMonth() + 1);
  const dueStr = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-05`;

  const mEl = document.getElementById('billMonth');
  if (mEl && !mEl.value) mEl.value = ym;
  const dEl = document.getElementById('billDueDate');
  if (dEl && !dEl.value) dEl.value = dueStr;
  document.getElementById('billPrevReading').value = appState.room.currentMeter ?? 0;
  document.getElementById('billRatePerUnit').value = appState.room.defaultElecRate ?? 8;
  document.getElementById('billRoomRent').value = appState.room.baseRent ?? 5000;
  calculateLiveBill();
}

function calculateLiveBill() {
  const prev = parseFloat(document.getElementById('billPrevReading')?.value) || 0;
  const curr = parseFloat(document.getElementById('billCurrReading')?.value) || 0;
  const rate = parseFloat(document.getElementById('billRatePerUnit')?.value) || 0;
  const rent = parseFloat(document.getElementById('billRoomRent')?.value) || 0;
  const water = parseFloat(document.getElementById('billWaterCharge')?.value) || 0;
  const other = parseFloat(document.getElementById('billOtherCharge')?.value) || 0;
  const status = document.getElementById('billStatus')?.value || 'Unpaid';

  const units = round2(Math.max(0, curr - prev));
  const elec = round2(units * rate);
  const total = round2(rent + elec + water + other);
  const sym = getCurrency();

  document.getElementById('liveUnitsText').textContent = `${units.toFixed(1)} kWh`;
  document.getElementById('liveRateText').textContent = `${sym}${rate.toFixed(2)}`;
  document.getElementById('liveElecCostText').textContent = formatMoney(elec);

  // Preview card
  document.getElementById('prevOwnerName').textContent = appState.owner?.name || 'Owner';
  document.getElementById('prevPropName').textContent = appState.room?.title || 'Room 1';
  document.getElementById('prevTenantName').textContent = appState.room.tenant?.name || 'Tenant';
  document.getElementById('prevMonthYear').textContent = formatMonthYear(document.getElementById('billMonth')?.value);
  document.getElementById('prevMeterLine').textContent = `${prev.toFixed(1)} → ${curr.toFixed(1)} kWh`;
  document.getElementById('prevUnitsConsumed').textContent = `${units.toFixed(1)} kWh`;
  document.getElementById('prevRentAmt').textContent = formatMoney(rent);
  document.getElementById('prevElecUnits').textContent = units.toFixed(1);
  document.getElementById('prevElecRate').textContent = `${sym}${rate}`;
  document.getElementById('prevElecAmt').textContent = formatMoney(elec);
  document.getElementById('prevWaterAmt').textContent = formatMoney(water);
  document.getElementById('prevOtherAmt').textContent = formatMoney(other);
  document.getElementById('prevWaterRow').classList.toggle('hidden', water <= 0);
  document.getElementById('prevOtherRow').classList.toggle('hidden', other <= 0);
  document.getElementById('prevGrandTotal').textContent = formatMoney(total);
  document.getElementById('prevBadge').textContent = status;
  document.getElementById('prevBadge').className = `badge ${status === 'Paid' ? 'badge-success' : status === 'Partial' ? 'badge-warning' : 'badge-danger'}`;
  document.getElementById('prevUpiId').textContent = appState.owner?.upiId || '';
  const qr = document.getElementById('prevUpiQrImg');
  if (qr) qr.src = getQrUrl(buildUpiLink(total, 'Rent_Bill'), 140);

  // Consumption Anomaly Detector (>50% above historical baseline)
  const baseline = getHistoricalBaselineUnits();
  const alertEl = document.getElementById('consumptionAnomalyAlert');
  if (baseline > 0 && units > baseline * 1.5) {
    const pct = Math.round(((units - baseline) / baseline) * 100);
    document.getElementById('anomalyPercentBadge').textContent = `+${pct}%`;
    document.getElementById('anomalyBaselineText').textContent = `${baseline} kWh`;
    document.getElementById('anomalyCurrentText').textContent = `${units} kWh`;
    alertEl?.classList.remove('hidden');
  } else {
    alertEl?.classList.add('hidden');
  }
}

function renderOwnerLedger() {
  const q = (document.getElementById('recordSearch')?.value || '').trim().toLowerCase();
  const list = (appState.bills || []).filter(b => {
    if (ownerLedgerFilter !== 'all' && b.status !== ownerLedgerFilter) return false;
    if (!q) return true;
    return [b.billNumber, b.month, b.notes, b.tenantName].some(v => String(v || '').toLowerCase().includes(q));
  });

  const tbody = document.getElementById('recordsTableBody');
  const empty = document.getElementById('emptyRecordsState');
  if (!list.length) {
    tbody.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  tbody.innerHTML = list.map(b => {
    const due = getDueStatus(b);
    return `
      <tr>
        <td class="mono fw-600">${escapeHtml(b.billNumber)}</td>
        <td><span class="cell-primary">${formatMonthYear(b.month)}</span><span class="cell-sub">${b.dueDate ? 'Due ' + formatDate(b.dueDate) : ''}</span></td>
        <td class="mono fs-xs">${b.prevReading} → ${b.currReading}<span class="cell-sub text-warning">${b.unitsConsumed} kWh</span></td>
        <td class="mono">${formatMoney(b.elecCost)}</td>
        <td class="mono">${formatMoney(b.roomRent)}</td>
        <td><span class="cell-primary mono">${formatMoney(b.totalAmount)}</span><span class="cell-sub text-success">Paid ${formatMoney(b.paidAmount || 0)}</span></td>
        <td><span class="badge ${due.cls}">${escapeHtml(due.label)}</span></td>
        <td>${b.meterPhoto ? `<button type="button" class="btn btn-xs btn-outline" onclick="viewMeterPhotoByBillId('${escapeHtml(b.id)}')"><i class="fa-solid fa-image"></i></button>` : '<span class="text-dim">—</span>'}</td>
        <td class="text-right">
          <div class="row-actions">
            <button type="button" class="btn btn-xs btn-outline" onclick="openInvoiceModal('${escapeHtml(b.id)}')" title="View Invoice"><i class="fa-solid fa-eye"></i></button>
            ${b.status !== 'Paid' ? `<button type="button" class="btn btn-xs btn-success" onclick="openPaymentModal('${escapeHtml(b.id)}')" title="Record Payment"><i class="fa-solid fa-indian-rupee-sign"></i></button>` : `<button type="button" class="btn btn-xs btn-success-soft" onclick="openPaymentReceiptModal('${escapeHtml(b.id)}')" title="Receipt"><i class="fa-solid fa-stamp"></i></button>`}
            <button type="button" class="btn btn-xs btn-whatsapp" onclick="sendBillWhatsApp('${escapeHtml(b.id)}')" title="WhatsApp"><i class="fa-brands fa-whatsapp"></i></button>
            <button type="button" class="btn btn-xs btn-danger-soft" onclick="deleteBill('${escapeHtml(b.id)}')" title="Delete"><i class="fa-solid fa-trash"></i></button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function deleteBill(billId) {
  if (!confirm('Delete this bill permanently?')) return;
  appState.bills = (appState.bills || []).filter(b => b.id !== billId);
  saveState();
  renderAllViews();
  showToast('Bill deleted.', 'info');
  callApi({ action: 'delete_bill', billId }).catch(() => pushToGoogleSheets({ silent: true }));
}

function renderOwnerDeposits() {
  let deps = appState.securityDeposits || [];
  if (!deps.length && appState.room.tenant?.deposit > 0) {
    deps = [{
      id: 'DEP-INIT',
      tenantName: appState.room.tenant.name,
      originalDeposit: appState.room.tenant.deposit,
      paymentDate: appState.room.tenant.moveInDate,
      deductions: 0,
      refundPaid: 0,
      status: 'Active Escrow'
    }];
  }
  const orig = round2(deps.reduce((s, d) => s + (Number(d.originalDeposit) || 0), 0));
  const ded = round2(deps.reduce((s, d) => s + (Number(d.deductions) || 0), 0));
  const ref = round2(deps.reduce((s, d) => s + (Number(d.refundPaid) || 0), 0));
  const bal = round2(Math.max(0, orig - ded - ref));

  document.getElementById('depStatOriginal').textContent = formatCurrency(orig);
  document.getElementById('depStatDeductions').textContent = formatCurrency(ded);
  document.getElementById('depStatRefunds').textContent = formatCurrency(ref);
  document.getElementById('depStatBalance').textContent = formatCurrency(bal);

  document.getElementById('depositTableBody').innerHTML = deps.length ? deps.map(d => {
    const rowBal = round2(Math.max(0, (Number(d.originalDeposit) || 0) - (Number(d.deductions) || 0) - (Number(d.refundPaid) || 0)));
    return `<tr>
      <td class="mono">${escapeHtml(d.id)}</td>
      <td>${escapeHtml(d.tenantName)}</td>
      <td class="mono">${formatCurrency(d.originalDeposit)}</td>
      <td>${formatDate(d.paymentDate)}</td>
      <td class="mono text-danger">${formatCurrency(d.deductions || 0)}</td>
      <td class="mono text-warning">${formatCurrency(d.refundPaid || 0)}</td>
      <td class="mono text-success fw-600">${formatCurrency(rowBal)}</td>
      <td><span class="badge ${d.status === 'Settled' ? 'badge-neutral' : 'badge-success'}">${escapeHtml(d.status)}</span></td>
      <td class="text-right">${d.status !== 'Settled' ? `<button type="button" class="btn btn-xs btn-warning" onclick="openMoveOutSettlementModal('${escapeHtml(d.id)}')">Settle</button>` : '—'}</td>
    </tr>`;
  }).join('') : `<tr><td colspan="9" class="text-center text-muted" style="padding:1.5rem;">No deposits recorded yet.</td></tr>`;

  const sets = appState.settlements || [];
  const sBody = document.getElementById('settlementsTableBody');
  const sEmpty = document.getElementById('emptySettlementsState');
  if (!sets.length) {
    sBody.innerHTML = '';
    sEmpty.classList.remove('hidden');
  } else {
    sEmpty.classList.add('hidden');
    sBody.innerHTML = sets.map(s => `
      <tr>
        <td class="mono">${escapeHtml(s.id)}</td>
        <td>${escapeHtml(s.tenantName)}</td>
        <td class="mono">${formatCurrency(s.originalDeposit)}</td>
        <td class="mono text-danger">${formatCurrency(s.totalDeductions)}</td>
        <td class="mono text-success fw-600">${formatCurrency(s.refundPayable)}</td>
        <td>${formatDate(s.settledAt)}</td>
        <td class="text-right"><button type="button" class="btn btn-xs btn-outline" onclick="viewSettlementDetails('${escapeHtml(s.id)}')" title="View / Print"><i class="fa-solid fa-eye"></i></button></td>
      </tr>
    `).join('');
  }
}

function chartPalette() {
  const light = appState.theme === 'light';
  return {
    text: light ? '#475569' : '#94a3b8',
    grid: light ? 'rgba(15,23,42,0.08)' : 'rgba(148,163,184,0.12)'
  };
}

function renderOwnerMiniChart() {
  if (!window.Chart) return;
  const ctx = document.getElementById('ownerMiniChart');
  if (!ctx) return;
  const recent = [...(appState.bills || [])].slice(0, 6).reverse();
  if (chartMini) chartMini.destroy();
  const cp = chartPalette();
  chartMini = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: recent.length ? recent.map(b => formatMonthYear(b.month)) : ['No Data'],
      datasets: [{ label: 'kWh', data: recent.length ? recent.map(b => b.unitsConsumed || 0) : [0], backgroundColor: 'rgba(245, 158, 11, 0.72)', borderRadius: 6 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { ticks: { color: cp.text, font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: cp.text, font: { size: 10 } }, grid: { color: cp.grid } } }
    }
  });
}

function renderOwnerAnalytics() {
  const bills = [...(appState.bills || [])].reverse();
  const avgKwh = bills.length ? round2(bills.reduce((s, b) => s + (Number(b.unitsConsumed) || 0), 0) / bills.length) : 0;
  const avgBill = bills.length ? round2(bills.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0) / bills.length) : 0;
  const totalBilled = bills.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
  const totalPaid = bills.reduce((s, b) => s + (Number(b.paidAmount) || 0), 0);
  const rate = totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0;
  const peak = bills.reduce((m, b) => (Number(b.unitsConsumed) || 0) > (m?.unitsConsumed || 0) ? b : m, null);

  document.getElementById('anAvgKwh').textContent = `${avgKwh} kWh`;
  document.getElementById('anAvgBill').textContent = formatCurrency(avgBill);
  document.getElementById('anCollectionRate').textContent = `${rate}%`;
  document.getElementById('anPeakKwh').textContent = `${peak?.unitsConsumed || 0} kWh`;
  document.getElementById('anPeakMonth').textContent = peak ? formatMonthYear(peak.month) : 'No data yet';

  if (!window.Chart) return;
  const cp = chartPalette();
  const labels = bills.length ? bills.map(b => formatMonthYear(b.month)) : ['—'];

  if (chartEnergy) chartEnergy.destroy();
  chartEnergy = new Chart(document.getElementById('energyChart'), {
    type: 'line',
    data: {
      labels,
      datasets: [{ label: 'Electricity (kWh)', data: bills.length ? bills.map(b => b.unitsConsumed || 0) : [0], borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.16)', fill: true, tension: 0.35 }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: cp.text } } }, scales: { x: { ticks: { color: cp.text }, grid: { color: cp.grid } }, y: { ticks: { color: cp.text }, grid: { color: cp.grid } } } }
  });

  if (chartRevenue) chartRevenue.destroy();
  chartRevenue = new Chart(document.getElementById('revenueChart'), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Billed', data: bills.length ? bills.map(b => b.totalAmount || 0) : [0], backgroundColor: 'rgba(20,184,166,0.75)', borderRadius: 6 },
        { label: 'Collected', data: bills.length ? bills.map(b => b.paidAmount || 0) : [0], backgroundColor: 'rgba(16,185,129,0.55)', borderRadius: 6 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: cp.text } } }, scales: { x: { ticks: { color: cp.text }, grid: { display: false } }, y: { ticks: { color: cp.text }, grid: { color: cp.grid } } } }
  });

  if (chartBreakdown) chartBreakdown.destroy();
  const sumRent = bills.reduce((s, b) => s + (Number(b.roomRent) || 0), 0);
  const sumElec = bills.reduce((s, b) => s + (Number(b.elecCost) || 0), 0);
  const sumOther = bills.reduce((s, b) => s + (Number(b.waterCharge) || 0) + (Number(b.otherCharge) || 0), 0);
  chartBreakdown = new Chart(document.getElementById('breakdownChart'), {
    type: 'doughnut',
    data: {
      labels: ['Room Rent', 'Electricity', 'Water & Other'],
      datasets: [{ data: (sumRent + sumElec + sumOther) > 0 ? [sumRent, sumElec, sumOther] : [1, 0, 0], backgroundColor: ['#14b8a6', '#f59e0b', '#6366f1'], borderWidth: 0 }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: cp.text } } } }
  });
}

function renderOwnerTenants() {
  const pending = (appState.registrations || []).filter(r => (r.status || 'pending').toLowerCase() === 'pending');
  document.getElementById('ownerRegPendingTag').textContent = `${pending.length} pending`;
  const rBody = document.getElementById('ownerRegistrationsTbody');
  const rEmpty = document.getElementById('ownerNoRegState');
  if (!pending.length) {
    rBody.innerHTML = '';
    rEmpty.classList.remove('hidden');
  } else {
    rEmpty.classList.add('hidden');
    rBody.innerHTML = pending.map(r => `
      <tr>
        <td class="mono fw-600">${escapeHtml(r.registrationId)}</td>
        <td><span class="cell-primary">${escapeHtml(r.fullName)}</span><span class="cell-sub">${escapeHtml(r.email)}</span></td>
        <td>${escapeHtml(r.unitNumber || '—')}</td>
        <td class="mono fs-xs">${escapeHtml(r.phone)}</td>
        <td><span class="badge badge-info">${escapeHtml(r.idProofType || 'ID')}</span></td>
        <td><span class="badge badge-warning">Pending</span></td>
        <td class="text-right">
          <div class="row-actions">
            <button type="button" class="btn btn-xs btn-outline" onclick="openIdProofModal('${escapeHtml(r.registrationId)}')"><i class="fa-solid fa-eye"></i></button>
            <button type="button" class="btn btn-xs btn-success" onclick="approveRegistration('${escapeHtml(r.registrationId)}')"><i class="fa-solid fa-check"></i></button>
            <button type="button" class="btn btn-xs btn-danger-soft" onclick="openRejectModal('${escapeHtml(r.registrationId)}')"><i class="fa-solid fa-xmark"></i></button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  const tenants = (appState.accounts || []).filter(a => a.role === 'tenant');
  document.getElementById('ownerTenantsTbody').innerHTML = tenants.length ? tenants.map(t => `
    <tr>
      <td><span class="cell-primary">${escapeHtml(t.name)}</span><span class="cell-sub mono">@${escapeHtml(t.username)}</span></td>
      <td class="mono fs-xs">${escapeHtml(t.phone || '—')}</td>
      <td>${escapeHtml(t.roomTitle || appState.room.title)}</td>
      <td><span class="badge ${t.status === 'active' ? 'badge-success' : 'badge-danger'}">${escapeHtml(t.status || 'active')}</span></td>
      <td class="text-right">
        <button type="button" class="btn btn-xs btn-outline" onclick="openResetPwdModal('${escapeHtml(t.userId)}')"><i class="fa-solid fa-key"></i></button>
        <button type="button" class="btn btn-xs ${t.status === 'active' ? 'btn-danger-soft' : 'btn-success-soft'}" onclick="toggleAccountStatus('${escapeHtml(t.userId)}')"><i class="fa-solid ${t.status === 'active' ? 'fa-ban' : 'fa-check'}"></i></button>
      </td>
    </tr>
  `).join('') : `<tr><td colspan="5" class="text-center text-muted" style="padding:1.5rem;">No tenant accounts provisioned yet.</td></tr>`;
}

function renderOwnerSettings() {
  document.getElementById('setOwnerName').value = appState.owner?.name || '';
  document.getElementById('setOwnerPhone').value = appState.owner?.phone || '';
  document.getElementById('setPropAddress').value = appState.owner?.address || '';
  document.getElementById('setRoomTitle').value = appState.room?.title || '';
  document.getElementById('setBaseRent').value = appState.room?.baseRent ?? 5000;
  document.getElementById('setDefaultElecRate').value = appState.room?.defaultElecRate ?? 8;
  document.getElementById('setMeterId').value = appState.room?.meterSerial || '';
  document.getElementById('setCurrency').value = appState.room?.currency || '₹';
  document.getElementById('setUpiId').value = appState.owner?.upiId || '';
  document.getElementById('setGracePeriodDays').value = appState.gracePeriodDays ?? 5;
  document.getElementById('setLateFeeAmount').value = appState.lateFeeAmount ?? 100;
  document.getElementById('gsheetWebAppUrl').value = appState.googleSheet?.webAppUrl || '';
  updateSyncMetaLabels();
  renderNotificationPrefsInto('ownerNotifPrefsMount');
}

function setupOwnerRole() {
  // Edit Tenant / Vacate
  document.getElementById('editTenantBtn')?.addEventListener('click', () => {
    const t = appState.room.tenant || {};
    document.getElementById('tName').value = t.name || '';
    document.getElementById('tPhone').value = t.phone || '';
    document.getElementById('tMoveIn').value = t.moveInDate || '';
    document.getElementById('tDeposit').value = t.deposit ?? 0;
    document.getElementById('tIdProof').value = t.idProof || '';
    document.getElementById('tEmergency').value = t.emergency || '';
    openModal('tenantModal');
  });
  document.getElementById('tenantForm')?.addEventListener('submit', e => {
    e.preventDefault();
    appState.room.tenant = {
      name: document.getElementById('tName').value.trim(),
      phone: document.getElementById('tPhone').value.trim(),
      moveInDate: document.getElementById('tMoveIn').value,
      deposit: round2(parseFloat(document.getElementById('tDeposit').value) || 0),
      idProof: document.getElementById('tIdProof').value.trim(),
      emergency: document.getElementById('tEmergency').value.trim()
    };
    saveState();
    closeModal('tenantModal');
    renderAllViews();
    showToast('Room occupant updated.', 'success');
    pushToGoogleSheets({ silent: true });
  });
  document.getElementById('vacateTenantBtn')?.addEventListener('click', () => {
    if (!confirm('Mark this unit as vacant? Open Move-Out Settlement first if you need to deduct from deposit.')) return;
    appState.room.tenant = null;
    saveState();
    renderAllViews();
    showToast('Unit marked vacant.', 'info');
    callApi({ action: 'vacate_tenancy' }).catch(() => pushToGoogleSheets({ silent: true }));
  });

  // Billing Live Calc
  ['billMonth', 'billPrevReading', 'billCurrReading', 'billRatePerUnit', 'billRoomRent', 'billWaterCharge', 'billOtherCharge', 'billStatus'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', calculateLiveBill);
    document.getElementById(id)?.addEventListener('change', calculateLiveBill);
  });
  document.getElementById('billStatus')?.addEventListener('change', e => {
    const v = e.target.value;
    document.getElementById('paymentModeGroup')?.classList.toggle('hidden', v === 'Unpaid');
    document.getElementById('partialAmountGroup')?.classList.toggle('hidden', v !== 'Partial');
  });

  // Meter Photo Upload + OCR
  const drop = document.getElementById('uploadDropzone');
  const inp = document.getElementById('billMeterPhotoInput');
  drop?.addEventListener('click', () => inp?.click());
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
    ownerMeterPhotoData = await compressImageFile(file, 960, 0.72);
    document.getElementById('meterPhotoPreview').src = ownerMeterPhotoData;
    document.getElementById('dropzonePrompt').classList.add('hidden');
    document.getElementById('photoPreviewWrapper').classList.remove('hidden');
    document.getElementById('clearPhotoBtn').classList.remove('hidden');
    document.getElementById('prevPhotoThumbRow').classList.remove('hidden');

    const banner = document.getElementById('ocrScanBanner');
    const msg = document.getElementById('ocrStatusMsg');
    const resWrap = document.getElementById('ocrResultWrap');
    banner.classList.remove('hidden');
    resWrap.classList.add('hidden');
    await runMeterOcr(ownerMeterPhotoData, res => {
      msg.textContent = res.message;
      if (res.state === 'done') {
        ownerOcrDigits = res.digits;
        document.getElementById('ocrConfidenceBadge').textContent = `${res.confidence}%`;
        document.getElementById('ocrDetectedDigits').textContent = res.digits;
        resWrap.classList.remove('hidden');
      }
    });
  });
  document.getElementById('ocrApplyBtn')?.addEventListener('click', () => {
    if (ownerOcrDigits !== null) {
      document.getElementById('billCurrReading').value = ownerOcrDigits;
      calculateLiveBill();
      showToast('OCR reading applied.', 'success');
    }
  });
  document.getElementById('clearPhotoBtn')?.addEventListener('click', () => {
    ownerMeterPhotoData = null;
    if (inp) inp.value = '';
    document.getElementById('dropzonePrompt').classList.remove('hidden');
    document.getElementById('photoPreviewWrapper').classList.add('hidden');
    document.getElementById('clearPhotoBtn').classList.add('hidden');
    document.getElementById('ocrScanBanner').classList.add('hidden');
    document.getElementById('prevPhotoThumbRow').classList.add('hidden');
  });

  // Save Bill
  document.getElementById('singleBillForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const prev = parseFloat(document.getElementById('billPrevReading').value) || 0;
    const curr = parseFloat(document.getElementById('billCurrReading').value) || 0;
    if (curr < prev) return showToast('Current reading cannot be less than previous reading.', 'warning');

    const selMonth = document.getElementById('billMonth').value;
    const curTenant = appState.room.tenant?.name || 'Tenant';
    const dupBill = (appState.bills || []).find(b => b.month === selMonth && (b.tenantName || 'Tenant') === curTenant);
    if (dupBill && !confirm(`A bill (${dupBill.billNumber}) already exists for ${formatMonthYear(selMonth)}. Generate another bill anyway?`)) {
      return;
    }

    const rate = parseFloat(document.getElementById('billRatePerUnit').value) || 0;
    const rent = parseFloat(document.getElementById('billRoomRent').value) || 0;
    const water = parseFloat(document.getElementById('billWaterCharge').value) || 0;
    const other = parseFloat(document.getElementById('billOtherCharge').value) || 0;
    const status = document.getElementById('billStatus').value;
    const units = round2(curr - prev);
    const elec = round2(units * rate);
    const total = round2(rent + elec + water + other);
    const paid = status === 'Paid' ? total : (status === 'Partial' ? Math.min(total, round2(parseFloat(document.getElementById('billPaidAmount').value) || 0)) : 0);

    const bill = {
      id: 'BILL-' + Date.now(),
      billNumber: `RP-${new Date().getFullYear()}-${String((appState.bills || []).length + 1).padStart(3, '0')}`,
      month: document.getElementById('billMonth').value,
      dueDate: document.getElementById('billDueDate').value,
      tenantName: appState.room.tenant?.name || 'Tenant',
      tenantPhone: appState.room.tenant?.phone || '',
      prevReading: prev,
      currReading: curr,
      unitsConsumed: units,
      ratePerUnit: rate,
      elecCost: elec,
      roomRent: rent,
      waterCharge: water,
      otherCharge: other,
      totalAmount: total,
      paidAmount: paid,
      balanceDue: round2(total - paid),
      status: paid >= total ? 'Paid' : (paid > 0 ? 'Partial' : 'Unpaid'),
      paymentMode: status !== 'Unpaid' ? document.getElementById('billPaymentMode').value : '',
      notes: document.getElementById('billNotes').value.trim(),
      meterPhoto: ownerMeterPhotoData,
      verified: status === 'Paid',
      createdAt: new Date().toISOString()
    };

    appState.bills = appState.bills || [];
    appState.bills.unshift(bill);
    appState.room.currentMeter = curr;
    saveState();

    const baseline = getHistoricalBaselineUnits();
    if (baseline > 0 && units > baseline * 1.5) {
      addInAppNotification({
        title: `Electricity Spike (${bill.billNumber})`,
        message: `${units} kWh consumed vs ${baseline} kWh average.`,
        type: 'danger',
        targetRole: 'all'
      });
    } else {
      addInAppNotification({
        title: `New Bill Issued (${bill.billNumber})`,
        message: `${formatMonthYear(bill.month)} bill of ${formatMoney(total)} generated.`,
        type: 'info',
        targetRole: 'all'
      });
    }

    ownerMeterPhotoData = null;
    document.getElementById('clearPhotoBtn')?.click();
    document.getElementById('singleBillForm').reset();
    prefillBillingForm();
    renderAllViews();
    showToast(`Bill ${bill.billNumber} generated!`, 'success');
    pushToGoogleSheets({ silent: true });
    openInvoiceModal(bill.id);
  });

  // Ledger filters & CSV
  document.querySelectorAll('#ownerLedgerPills .filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      ownerLedgerFilter = btn.dataset.status;
      document.querySelectorAll('#ownerLedgerPills .filter-pill').forEach(b => b.classList.toggle('active', b === btn));
      renderOwnerLedger();
    });
  });
  document.getElementById('recordSearch')?.addEventListener('input', renderOwnerLedger);
  document.getElementById('ownerRemindersBtn')?.addEventListener('click', openOverdueRemindersModal);
  document.getElementById('printLedgerBtn')?.addEventListener('click', () => printLedgerReport('Owner Billing Ledger Report'));
  document.getElementById('exportCsvBtn')?.addEventListener('click', exportBillsToCsv);

  // Deposit & Settlement buttons
  document.getElementById('openRecordDepositBtn')?.addEventListener('click', () => {
    document.getElementById('depTenantName').value = appState.room.tenant?.name || '';
    document.getElementById('depAmount').value = appState.room.tenant?.deposit || '';
    document.getElementById('depDate').value = new Date().toISOString().slice(0, 10);
    openModal('recordDepositModal');
  });
  document.getElementById('openMoveOutSettlementBtn')?.addEventListener('click', () => openMoveOutSettlementModal());

  // Settings
  document.getElementById('settingsForm')?.addEventListener('submit', e => {
    e.preventDefault();
    appState.owner = {
      name: document.getElementById('setOwnerName').value.trim(),
      phone: document.getElementById('setOwnerPhone').value.trim(),
      address: document.getElementById('setPropAddress').value.trim(),
      upiId: document.getElementById('setUpiId').value.trim()
    };
    appState.room.title = document.getElementById('setRoomTitle').value.trim();
    appState.room.baseRent = round2(parseFloat(document.getElementById('setBaseRent').value) || 0);
    appState.room.defaultElecRate = round2(parseFloat(document.getElementById('setDefaultElecRate').value) || 0);
    appState.room.meterSerial = document.getElementById('setMeterId').value.trim();
    appState.room.currency = document.getElementById('setCurrency').value;
    appState.gracePeriodDays = Number(document.getElementById('setGracePeriodDays').value) || 0;
    appState.lateFeeAmount = round2(parseFloat(document.getElementById('setLateFeeAmount').value) || 0);
    saveState();
    updateCurrencyLabels();
    renderAllViews();
    showToast('Property settings saved.', 'success');
    pushToGoogleSheets({ silent: true });
  });

  document.getElementById('googleSheetConfigForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const url = document.getElementById('gsheetWebAppUrl').value.trim();
    if (!isValidWebhookUrl(url)) return showToast('Enter a valid Apps Script /exec URL.', 'warning');
    appState.googleSheet.webAppUrl = url;
    saveState();
    updateSyncMetaLabels();
    await testCloudConnection(url, false);
  });
  document.getElementById('testGsheetConnectionBtn')?.addEventListener('click', () => testCloudConnection(document.getElementById('gsheetWebAppUrl').value.trim()));
  document.getElementById('testGsheetSyncBtn')?.addEventListener('click', () => syncAll({ silent: false }));
  document.getElementById('exportBackupBtn')?.addEventListener('click', exportJsonBackup);
  document.getElementById('importBackupInput')?.addEventListener('change', e => importJsonBackup(e.target.files?.[0]));
  document.getElementById('resetAllBtn')?.addEventListener('click', resetLocalRecords);
}
