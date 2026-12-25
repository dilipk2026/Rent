/**
 * RentPulse PRO — Administrator Workspace Module
 * Platform Overview, KYC Approval Queue, User Directory CRUD, Ledger Oversight, System Ops
 */

let adminRegFilter = 'pending';
let adminAccRoleFilter = 'all';

function renderAdminOverview() {
  const regs = appState.registrations || [];
  const accs = appState.accounts || [];
  const bills = appState.bills || [];
  const deps = appState.securityDeposits || [];

  const pendingRegs = regs.filter(r => (r.status || 'pending').toLowerCase() === 'pending');
  const owners = accs.filter(a => a.role === 'owner');
  const activeTenants = accs.filter(a => a.role === 'tenant' && a.status === 'active');
  const suspended = accs.filter(a => a.status !== 'active');
  const volume = round2(bills.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0));
  const escrow = round2(deps.reduce((s, d) => s + Math.max(0, (Number(d.originalDeposit) || 0) - (Number(d.deductions) || 0) - (Number(d.refundPaid) || 0)), 0));

  document.getElementById('admKpiPending').textContent = pendingRegs.length;
  document.getElementById('admKpiOwners').textContent = owners.length;
  document.getElementById('admKpiActiveTenants').textContent = activeTenants.length;
  document.getElementById('admKpiSuspendedSub').textContent = `${suspended.length} suspended account(s)`;
  document.getElementById('admKpiVolume').textContent = formatCurrency(volume);
  document.getElementById('admKpiBillsSub').textContent = `${bills.length} invoices tracked`;
  document.getElementById('admKpiEscrow').textContent = formatCurrency(escrow);

  const qWrap = document.getElementById('adminOverviewQueueWrap');
  if (qWrap) {
    if (!pendingRegs.length) {
      qWrap.innerHTML = `<div class="empty-state"><i class="fa-solid fa-check-double text-success"></i><h4>Approval queue is clear</h4><p>All tenant registration applications have been reviewed.</p></div>`;
    } else {
      qWrap.innerHTML = `
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Applicant</th><th>Unit</th><th>Submitted</th><th class="text-right">Action</th></tr></thead>
          <tbody>
            ${pendingRegs.slice(0, 5).map(r => `
              <tr>
                <td><span class="cell-primary">${escapeHtml(r.fullName)}</span><span class="cell-sub mono">${escapeHtml(r.registrationId)}</span></td>
                <td>${escapeHtml(r.unitNumber || '—')}</td>
                <td class="fs-xs">${timeAgo(r.submittedAt)}</td>
                <td class="text-right"><button type="button" class="btn btn-xs btn-primary" onclick="openIdProofModal('${escapeHtml(r.registrationId)}')">Review</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table></div>`;
    }
  }

  const feed = document.getElementById('adminActivityFeed');
  if (feed) {
    const items = (appState.notifications || []).slice(0, 5);
    feed.innerHTML = items.length ? items.map(n => `
      <div class="activity-item">
        <div class="activity-dot" style="background:var(--role-admin-soft);color:var(--role-admin);"><i class="fa-solid fa-bell"></i></div>
        <div class="flex-1">
          <div class="activity-title">${escapeHtml(n.title)}</div>
          <div class="activity-desc">${escapeHtml(n.message)}</div>
          <div class="activity-time">${timeAgo(n.createdAt)}</div>
        </div>
      </div>
    `).join('') : `<p class="fs-xs text-muted">No recent platform events logged yet.</p>`;
  }
}

function renderAdminApplications() {
  const q = (document.getElementById('adminRegSearch')?.value || '').trim().toLowerCase();
  const list = (appState.registrations || []).filter(r => {
    const st = (r.status || 'pending').toLowerCase();
    if (adminRegFilter !== 'all' && st !== adminRegFilter) return false;
    if (!q) return true;
    return [r.registrationId, r.fullName, r.phone, r.email, r.unitNumber, r.idProofNumber]
      .some(v => String(v || '').toLowerCase().includes(q));
  });

  document.getElementById('adminRegCountTag').textContent = `${list.length} application${list.length === 1 ? '' : 's'}`;
  const tbody = document.getElementById('adminRegistrationsTbody');
  const empty = document.getElementById('adminNoRegistrationsState');
  if (!list.length) {
    tbody.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  tbody.innerHTML = list.map(r => {
    const st = (r.status || 'pending').toLowerCase();
    const bCls = st === 'approved' ? 'badge-success' : st === 'rejected' ? 'badge-danger' : 'badge-warning';
    return `
      <tr>
        <td><span class="cell-primary mono">${escapeHtml(r.registrationId)}</span><span class="cell-sub">${formatDate(r.submittedAt)}</span></td>
        <td><span class="cell-primary">${escapeHtml(r.fullName)}</span><span class="cell-sub">${escapeHtml(r.email)}</span></td>
        <td><span class="cell-primary">${escapeHtml(r.unitNumber || '—')}</span><span class="cell-sub">Move-in: ${formatDate(r.intendedMoveIn)}</span></td>
        <td class="mono fs-xs">${escapeHtml(r.phone)}</td>
        <td><span class="badge badge-info">${escapeHtml(r.idProofType || 'ID')}</span><span class="cell-sub mono">${escapeHtml(r.idProofNumber || '—')}</span></td>
        <td><span class="badge ${bCls}">${escapeHtml(st)}</span></td>
        <td class="text-right">
          <div class="row-actions">
            <button type="button" class="btn btn-xs btn-outline" onclick="openIdProofModal('${escapeHtml(r.registrationId)}')" title="Inspect ID"><i class="fa-solid fa-eye"></i></button>
            ${st === 'pending' ? `
              <button type="button" class="btn btn-xs btn-success" onclick="approveRegistration('${escapeHtml(r.registrationId)}')" title="Approve"><i class="fa-solid fa-check"></i></button>
              <button type="button" class="btn btn-xs btn-danger-soft" onclick="openRejectModal('${escapeHtml(r.registrationId)}')" title="Reject"><i class="fa-solid fa-xmark"></i></button>
            ` : ''}
          </div>
        </td>
      </tr>`;
  }).join('');
}

function renderAdminAccounts() {
  const q = (document.getElementById('adminTenantSearch')?.value || '').trim().toLowerCase();
  const stFilter = document.getElementById('adminStatusFilter')?.value || 'all';
  const list = (appState.accounts || []).filter(a => {
    if (adminAccRoleFilter !== 'all' && a.role !== adminAccRoleFilter) return false;
    if (stFilter !== 'all' && (a.status || 'active') !== stFilter) return false;
    if (!q) return true;
    return [a.userId, a.name, a.username, a.phone, a.identifier, a.email, a.roomTitle]
      .some(v => String(v || '').toLowerCase().includes(q));
  });

  document.getElementById('adminAccountsCountTag').textContent = `${list.length} account${list.length === 1 ? '' : 's'}`;
  const tbody = document.getElementById('adminTenantsTbody');
  const empty = document.getElementById('adminNoTenantsState');
  if (!list.length) {
    tbody.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  tbody.innerHTML = list.map(a => `
    <tr>
      <td><span class="cell-primary">${escapeHtml(a.name)}</span><span class="cell-sub mono">@${escapeHtml(a.username || a.userId)}</span></td>
      <td><span class="badge badge-${escapeHtml(a.role)}">${escapeHtml(a.role)}</span></td>
      <td><span class="cell-primary mono fs-xs">${escapeHtml(a.phone || a.identifier || '—')}</span><span class="cell-sub">${escapeHtml(a.email || '')}</span></td>
      <td>${escapeHtml(a.roomTitle || '—')}</td>
      <td><span class="badge ${a.status === 'active' ? 'badge-success' : 'badge-danger'}">${escapeHtml(a.status || 'active')}</span></td>
      <td><span class="badge ${a.mustChangePassword ? 'badge-warning' : 'badge-neutral'}">${a.mustChangePassword ? 'Change Req.' : 'Verified'}</span></td>
      <td class="text-right">
        <div class="row-actions">
          <button type="button" class="btn btn-xs btn-outline" onclick="viewAccountDetails('${escapeHtml(a.userId)}')" title="View Details"><i class="fa-solid fa-eye"></i></button>
          <button type="button" class="btn btn-xs btn-outline" onclick="openEditAccountModal('${escapeHtml(a.userId)}')" title="Edit"><i class="fa-solid fa-pen"></i></button>
          <button type="button" class="btn btn-xs btn-outline" onclick="openResetPwdModal('${escapeHtml(a.userId)}')" title="Reset Password"><i class="fa-solid fa-key"></i></button>
          <button type="button" class="btn btn-xs ${a.status === 'active' ? 'btn-danger-soft' : 'btn-success-soft'}" onclick="toggleAccountStatus('${escapeHtml(a.userId)}')" title="${a.status === 'active' ? 'Suspend' : 'Activate'}">
            <i class="fa-solid ${a.status === 'active' ? 'fa-ban' : 'fa-check'}"></i>
          </button>
          ${a.role === 'owner' ? `<button type="button" class="btn btn-xs btn-danger-soft" onclick="deleteOwnerAccount('${escapeHtml(a.ownerId || a.userId)}')" title="Delete Owner"><i class="fa-solid fa-trash"></i></button>` : ''}
        </div>
      </td>
    </tr>
  `).join('');
}

function renderAdminLedger() {
  const bills = appState.bills || [];
  const deps = appState.securityDeposits || [];
  const totalBilled = round2(bills.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0));
  const totalPaid = round2(bills.reduce((s, b) => s + (Number(b.paidAmount) || 0), 0));
  const escrow = round2(deps.reduce((s, d) => s + Math.max(0, (Number(d.originalDeposit) || 0) - (Number(d.deductions) || 0) - (Number(d.refundPaid) || 0)), 0));

  document.getElementById('admLedBilled').textContent = formatCurrency(totalBilled);
  document.getElementById('admLedBillsCount').textContent = `${bills.length} total invoice(s)`;
  document.getElementById('admLedCollected').textContent = formatCurrency(totalPaid);
  document.getElementById('admLedEscrow').textContent = formatCurrency(escrow);

  const tbody = document.getElementById('adminLedgerTbody');
  const empty = document.getElementById('adminEmptyLedgerState');
  if (!bills.length) {
    tbody.innerHTML = '';
    empty.classList.remove('hidden');
  } else {
    empty.classList.add('hidden');
    tbody.innerHTML = bills.map(b => `
      <tr>
        <td class="mono fw-600">${escapeHtml(b.billNumber)}</td>
        <td>${escapeHtml(b.tenantName || appState.room.tenant?.name || '—')}</td>
        <td>${formatMonthYear(b.month)}</td>
        <td class="mono">${formatMoney(b.totalAmount)}</td>
        <td class="mono text-success">${formatMoney(b.paidAmount || 0)}</td>
        <td><span class="badge ${b.status === 'Paid' ? 'badge-success' : b.status === 'Partial' ? 'badge-warning' : 'badge-danger'}">${escapeHtml(b.status)}</span></td>
        <td class="text-right">
          <div class="row-actions">
            <button type="button" class="btn btn-xs btn-outline" onclick="openInvoiceModal('${escapeHtml(b.id)}')" title="Invoice"><i class="fa-solid fa-eye"></i></button>
            ${b.status === 'Paid' && !b.verified ? `<button type="button" class="btn btn-xs btn-success" onclick="verifyBillPayment('${escapeHtml(b.id)}')" title="Verify Payment"><i class="fa-solid fa-shield-check"></i></button>` : ''}
            ${b.status === 'Paid' ? `<button type="button" class="btn btn-xs btn-success-soft" onclick="openPaymentReceiptModal('${escapeHtml(b.id)}')" title="Receipt"><i class="fa-solid fa-stamp"></i></button>` : ''}
          </div>
        </td>
      </tr>
    `).join('');
  }

  const dBody = document.getElementById('adminDepositsTbody');
  if (dBody) {
    dBody.innerHTML = deps.length ? deps.map(d => {
      const bal = round2(Math.max(0, (Number(d.originalDeposit) || 0) - (Number(d.deductions) || 0) - (Number(d.refundPaid) || 0)));
      return `<tr>
        <td class="mono">${escapeHtml(d.id)}</td>
        <td>${escapeHtml(d.tenantName)}</td>
        <td class="mono">${formatCurrency(d.originalDeposit)}</td>
        <td class="mono text-danger">${formatCurrency(d.deductions || 0)}</td>
        <td class="mono text-warning">${formatCurrency(d.refundPaid || 0)}</td>
        <td class="mono text-success fw-600">${formatCurrency(bal)}</td>
        <td><span class="badge ${d.status === 'Settled' ? 'badge-neutral' : 'badge-success'}">${escapeHtml(d.status || 'Active Escrow')}</span></td>
      </tr>`;
    }).join('') : `<tr><td colspan="7" class="text-center text-muted" style="padding:1.5rem;">No security deposit records yet.</td></tr>`;
  }
}

function renderAdminSystem() {
  const urlInp = document.getElementById('admGsheetUrl');
  if (urlInp) urlInp.value = appState.googleSheet?.webAppUrl || '';
  updateSyncMetaLabels();
  renderNotificationPrefsInto('adminNotifPrefsMount');
}

/* ==================== APPROVAL & ACCOUNT ACTIONS ==================== */

async function openIdProofModal(regId) {
  const r = (appState.registrations || []).find(x => x.registrationId === regId);
  if (!r) return;
  const st = (r.status || 'pending').toLowerCase();
  const body = document.getElementById('idProofModalBody');
  const footer = document.getElementById('idProofModalFooter');

  body.innerHTML = `
    <div class="credential-box mb-3">
      <div class="cred-row"><span>Application ID</span><strong class="mono">${escapeHtml(r.registrationId)}</strong></div>
      <div class="cred-row"><span>Applicant</span><strong>${escapeHtml(r.fullName)}</strong></div>
      <div class="cred-row"><span>Phone / Email</span><span>${escapeHtml(r.phone)} &bull; ${escapeHtml(r.email)}</span></div>
      <div class="cred-row"><span>Requested Unit</span><strong>${escapeHtml(r.unitNumber || '—')}</strong></div>
      <div class="cred-row"><span>ID Document</span><span class="mono">${escapeHtml(r.idProofType || 'ID')}: ${escapeHtml(r.idProofNumber || '—')}</span></div>
      <div class="cred-row"><span>Emergency Contact</span><span>${escapeHtml(r.emergencyName || '—')} ${escapeHtml(r.emergencyPhone || '')}</span></div>
    </div>
    <div class="proof-grid">
      <div class="proof-card">
        ${r.photoData ? `<img src="${r.photoData}" alt="Portrait" data-proof-key="photoData" data-proof-title="Portrait — ${escapeHtml(r.fullName)}">` : `<div class="empty-state" style="padding:1.2rem;"><i class="fa-solid fa-user"></i><p class="fs-xs">Stored in Drive</p></div>`}
        <span class="fs-xs fw-600">Portrait Photo</span>
      </div>
      <div class="proof-card">
        ${r.idFrontData ? `<img src="${r.idFrontData}" alt="ID Front" data-proof-key="idFrontData" data-proof-title="ID Front — ${escapeHtml(r.fullName)}">` : `<div class="empty-state" style="padding:1.2rem;"><i class="fa-solid fa-id-card"></i><p class="fs-xs">Stored in Drive</p></div>`}
        <span class="fs-xs fw-600">ID Proof (Front)</span>
      </div>
      <div class="proof-card">
        ${r.idBackData ? `<img src="${r.idBackData}" alt="ID Back" data-proof-key="idBackData" data-proof-title="ID Back — ${escapeHtml(r.fullName)}">` : `<div class="empty-state" style="padding:1.2rem;"><i class="fa-solid fa-address-card"></i><p class="fs-xs">Not uploaded</p></div>`}
        <span class="fs-xs fw-600">ID Proof (Back)</span>
      </div>
    </div>
  `;

  body.querySelectorAll('[data-proof-key]').forEach(img => {
    img.addEventListener('click', () => {
      const dataUrl = r[img.dataset.proofKey];
      viewPhotoProof(dataUrl, img.dataset.proofTitle);
    });
  });

  footer.innerHTML = `
    <button type="button" class="btn btn-outline btn-sm" id="idProofPrintBtn"><i class="fa-solid fa-print"></i> Print KYC</button>
    <button type="button" class="btn btn-outline btn-sm" data-close-modal="viewIdProofModal">Close</button>
    ${st === 'pending' ? `
      <button type="button" class="btn btn-danger-soft btn-sm" onclick="closeModal('viewIdProofModal');openRejectModal('${escapeHtml(r.registrationId)}');"><i class="fa-solid fa-xmark"></i> Reject</button>
      <button type="button" class="btn btn-success btn-sm" onclick="closeModal('viewIdProofModal');approveRegistration('${escapeHtml(r.registrationId)}');"><i class="fa-solid fa-check"></i> Approve &amp; Provision</button>
    ` : ''}
  `;
  document.getElementById('idProofPrintBtn')?.addEventListener('click', () => printElement('#idProofModalBody', `Applicant KYC — ${r.fullName}`));
  openModal('viewIdProofModal');
}

async function approveRegistration(regId) {
  const r = (appState.registrations || []).find(x => x.registrationId === regId);
  if (!r) return;
  const username = (r.fullName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'tenant') + Math.floor(10 + Math.random() * 89);
  const tempPassword = generateTempPassword(8);
  const hash = await hashPasscodeClient(tempPassword);

  r.status = 'approved';
  r.reviewedBy = appState.auth.currentUser?.name || 'Admin';
  r.reviewedAt = new Date().toISOString();

  const acc = {
    userId: 'usr_' + Date.now(),
    role: 'tenant',
    name: r.fullName,
    username,
    phone: r.phone,
    identifier: r.phone,
    email: r.email,
    roomTitle: r.unitNumber || appState.room.title,
    status: 'active',
    mustChangePassword: true,
    passcodeHash: hash,
    createdAt: new Date().toISOString()
  };
  appState.accounts = appState.accounts || [];
  appState.accounts.unshift(acc);
  saveState();

  addInAppNotification({
    title: 'Registration Approved',
    message: `${r.fullName} approved for ${acc.roomTitle}. Credentials provisioned (@${username}).`,
    type: 'success',
    targetRole: 'all'
  });

  renderAllViews();
  displayCredentialsModal({ role: 'tenant', name: r.fullName, username, password: tempPassword, phone: r.phone });
  callApi({ action: 'admin_approve_registration', registrationId: regId, username, password: tempPassword }).catch(() => pushToGoogleSheets({ silent: true }));
}

function openRejectModal(regId) {
  const r = (appState.registrations || []).find(x => x.registrationId === regId);
  if (!r) return;
  document.getElementById('rejectRegId').value = regId;
  document.getElementById('rejectApplicantName').textContent = r.fullName;
  document.getElementById('rejectReasonInput').value = '';
  openModal('rejectApplicationModal');
}

function openEditAccountModal(userId) {
  const a = (appState.accounts || []).find(x => x.userId === userId);
  if (!a) return;
  document.getElementById('editAccUserId').value = a.userId;
  document.getElementById('editAccName').value = a.name || '';
  document.getElementById('editAccPhone').value = a.phone || a.identifier || '';
  document.getElementById('editAccEmail').value = a.email || '';
  document.getElementById('editAccRoom').value = a.roomTitle || '';
  openModal('adminEditTenantModal');
}

function openResetPwdModal(userId) {
  const a = (appState.accounts || []).find(x => x.userId === userId);
  if (!a) return;
  document.getElementById('resetPwdUserId').value = a.userId;
  document.getElementById('resetPwdUserLabel').textContent = `${a.name} (@${a.username})`;
  document.getElementById('adminNewPwdInput').value = generateTempPassword(8);
  openModal('adminResetPasswordModal');
}

function toggleAccountStatus(userId) {
  const a = (appState.accounts || []).find(x => x.userId === userId);
  if (!a) return;
  a.status = a.status === 'active' ? 'inactive' : 'active';
  saveState();
  renderAllViews();
  showToast(`${a.name} marked ${a.status}.`, 'info');
  callApi({ action: 'admin_update_account_status', userId, status: a.status }).catch(() => pushToGoogleSheets({ silent: true }));
}

async function verifyBillPayment(billId) {
  const b = (appState.bills || []).find(x => x.id === billId);
  if (!b) return;
  b.verified = true;
  saveState();
  renderAllViews();
  showToast(`Verified payment for ${b.billNumber}.`, 'success');
  apiVerifyPayment(billId, true).catch(() => pushToGoogleSheets({ silent: true }));
}

function setupAdminRole() {
  // Filter pills for registrations
  document.querySelectorAll('#adminRegStatusPills .filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      adminRegFilter = btn.dataset.status;
      document.querySelectorAll('#adminRegStatusPills .filter-pill').forEach(b => b.classList.toggle('active', b === btn));
      renderAdminApplications();
    });
  });
  document.getElementById('adminRegSearch')?.addEventListener('input', renderAdminApplications);
  document.getElementById('refreshRegistrationsBtn')?.addEventListener('click', () => pullFromGoogleSheets({ silent: false }));

  // Filter pills for accounts
  document.querySelectorAll('#adminAccountRolePills .filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      adminAccRoleFilter = btn.dataset.roleFilter;
      document.querySelectorAll('#adminAccountRolePills .filter-pill').forEach(b => b.classList.toggle('active', b === btn));
      renderAdminAccounts();
    });
  });
  document.getElementById('adminTenantSearch')?.addEventListener('input', renderAdminAccounts);
  document.getElementById('adminStatusFilter')?.addEventListener('change', renderAdminAccounts);

  // Add Owner
  document.getElementById('addOwnerForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const name = document.getElementById('newOwnerName').value.trim();
    const username = document.getElementById('newOwnerUsername').value.trim();
    const phone = document.getElementById('newOwnerPhone').value.trim();
    const email = document.getElementById('newOwnerEmail').value.trim();
    const upiId = document.getElementById('newOwnerUpi').value.trim();
    const password = document.getElementById('newOwnerPassword').value.trim();
    const hash = await hashPasscodeClient(password);
    const acc = { userId: 'own_' + Date.now(), role: 'owner', name, username, phone, identifier: phone, email, upiId, status: 'active', mustChangePassword: true, passcodeHash: hash, createdAt: new Date().toISOString() };
    appState.accounts.unshift(acc);
    saveState();
    e.target.reset();
    closeModal('addOwnerModal');
    renderAllViews();
    displayCredentialsModal({ role: 'owner', name, username, password, phone });
    callApi({ action: 'admin_create_owner', name, username, phone, email, upiId, password }).catch(() => pushToGoogleSheets({ silent: true }));
  });

  // Add Tenant
  document.getElementById('addTenantForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const name = document.getElementById('newTenantName').value.trim();
    const username = document.getElementById('newTenantUsername').value.trim();
    const phone = document.getElementById('newTenantPhone').value.trim();
    const email = document.getElementById('newTenantEmail').value.trim();
    const roomTitle = document.getElementById('newTenantRoom').value.trim();
    const password = document.getElementById('newTenantPassword').value.trim();
    const hash = await hashPasscodeClient(password);
    const acc = { userId: 'ten_' + Date.now(), role: 'tenant', name, username, phone, identifier: phone, email, roomTitle, status: 'active', mustChangePassword: true, passcodeHash: hash, createdAt: new Date().toISOString() };
    appState.accounts.unshift(acc);
    saveState();
    e.target.reset();
    closeModal('addTenantModal');
    renderAllViews();
    displayCredentialsModal({ role: 'tenant', name, username, password, phone });
    callApi({ action: 'admin_create_tenant', name, username, phone, email, roomTitle, password }).catch(() => pushToGoogleSheets({ silent: true }));
  });

  // Edit account
  document.getElementById('adminEditTenantForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const id = document.getElementById('editAccUserId').value;
    const a = appState.accounts.find(x => x.userId === id);
    if (!a) return;
    a.name = document.getElementById('editAccName').value.trim();
    a.phone = document.getElementById('editAccPhone').value.trim();
    a.identifier = a.phone;
    a.email = document.getElementById('editAccEmail').value.trim();
    a.roomTitle = document.getElementById('editAccRoom').value.trim();
    saveState();
    closeModal('adminEditTenantModal');
    renderAllViews();
    showToast('Account updated.', 'success');
    callApi({ action: 'admin_edit_account', userId: id, name: a.name, phone: a.phone, email: a.email, roomTitle: a.roomTitle }).catch(() => pushToGoogleSheets({ silent: true }));
  });

  // Reset password
  document.getElementById('adminResetPasswordForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const id = document.getElementById('resetPwdUserId').value;
    const newPassword = document.getElementById('adminNewPwdInput').value.trim();
    const a = appState.accounts.find(x => x.userId === id);
    if (!a) return;
    a.passcodeHash = await hashPasscodeClient(newPassword);
    a.mustChangePassword = true;
    saveState();
    closeModal('adminResetPasswordModal');
    renderAllViews();
    displayCredentialsModal({ role: a.role, name: a.name, username: a.username, password: newPassword, phone: a.phone });
    callApi({ action: 'admin_reset_account_password', userId: id, newPassword }).catch(() => pushToGoogleSheets({ silent: true }));
  });

  // Reject registration
  document.getElementById('rejectApplicationForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const regId = document.getElementById('rejectRegId').value;
    const reason = document.getElementById('rejectReasonInput').value.trim();
    const r = (appState.registrations || []).find(x => x.registrationId === regId);
    if (!r) return;
    r.status = 'rejected';
    r.rejectionReason = reason;
    r.reviewedBy = appState.auth.currentUser?.name || 'Admin';
    r.reviewedAt = new Date().toISOString();
    saveState();
    closeModal('rejectApplicationModal');
    renderAllViews();
    showToast('Application rejected.', 'info');
    callApi({ action: 'admin_reject_registration', registrationId: regId, reason }).catch(() => pushToGoogleSheets({ silent: true }));
  });

  // System actions
  document.getElementById('adminPrintLedgerBtn')?.addEventListener('click', () => printLedgerReport('Platform Ledger Audit Report'));
  document.getElementById('adminExportCsvBtn')?.addEventListener('click', exportBillsToCsv);
  document.getElementById('admExportJsonBtn')?.addEventListener('click', exportJsonBackup);
  document.getElementById('admImportJsonInput')?.addEventListener('change', e => importJsonBackup(e.target.files?.[0]));
  document.getElementById('admResetAllBtn')?.addEventListener('click', resetLocalRecords);
  document.getElementById('admTestConnBtn')?.addEventListener('click', () => testCloudConnection(document.getElementById('admGsheetUrl').value.trim()));
  document.getElementById('admPullBtn')?.addEventListener('click', () => pullFromGoogleSheets({ silent: false }));
  document.getElementById('admPushBtn')?.addEventListener('click', () => pushToGoogleSheets({ silent: false }));
  document.getElementById('adminWebhookForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const url = document.getElementById('admGsheetUrl').value.trim();
    if (!isValidWebhookUrl(url)) return showToast('Enter a valid Google Apps Script /exec URL.', 'warning');
    appState.googleSheet.webAppUrl = url;
    saveState();
    updateSyncMetaLabels();
    document.getElementById('admWebhookStatus').innerHTML = `<span class="text-success">Webhook saved. Testing connection...</span>`;
    await testCloudConnection(url, false);
    callApi({ action: 'admin_update_webhook_config', webhookUrl: url }).catch(() => {});
  });
}
