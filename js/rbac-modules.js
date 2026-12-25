/**
 * RentPulse PRO — RBAC Extension Modules
 * Owner Self-Registration, Scoped Properties CRUD, Rental Agreements,
 * Maintenance Requests, Tenant Permitted Profile Update, RBAC Matrix & Audit Logs
 */

/* ==================== PUBLIC OWNER SELF-REGISTRATION ==================== */

function setupOwnerSelfRegistration() {
  document.getElementById('gateOpenOwnerRegBtn')?.addEventListener('click', () => {
    document.getElementById('ownerRegistrationForm')?.reset();
    document.getElementById('regOwnerErrBox')?.classList.add('hidden');
    openModal('ownerRegistrationModal');
  });

  document.getElementById('ownerRegistrationForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const errBox = document.getElementById('regOwnerErrBox');
    const showErr = msg => { errBox.textContent = msg; errBox.classList.remove('hidden'); };
    errBox.classList.add('hidden');

    const name = document.getElementById('regOwnerName').value.trim();
    const username = document.getElementById('regOwnerUsername').value.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    const email = document.getElementById('regOwnerEmail').value.trim().toLowerCase();
    const phone = document.getElementById('regOwnerPhone').value.trim();
    const upiId = document.getElementById('regOwnerUpi').value.trim();
    const password = document.getElementById('regOwnerPassword').value;
    const address = document.getElementById('regOwnerAddress').value.trim();

    if (!name || !username || !email || phone.replace(/\D/g, '').length < 10 || password.length < 6) {
      return showErr('Complete all required fields (10-digit phone & min 6-char password).');
    }

    const dup = (appState.accounts || []).some(a =>
      (a.username || '').toLowerCase() === username || (a.email || '').toLowerCase() === email
    );
    if (dup) return showErr('Username or email is already registered.');

    const btn = document.getElementById('regOwnerSubmitBtn');
    const prev = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Registering...';

    let ownerId = 'owner-' + Date.now();
    let userId = 'usr-own-' + Date.now();
    try {
      const r = await apiRegisterOwner({ name, username, email, phone, upiId, password, address });
      if (r?.status === 'success' && r.owner) {
        ownerId = r.owner.ownerId || ownerId;
        userId = r.owner.userId || userId;
      } else if (r?.status === 'error') {
        return showErr(r.message || 'Registration failed.');
      }
    } catch {
      // Offline registration allowed strictly as role: 'owner'
    } finally {
      btn.disabled = false;
      btn.innerHTML = prev;
    }

    const hash = await hashPasscodeClient(password);
    appState.accounts.unshift({
      userId,
      ownerId,
      role: 'owner', // HARDCODED: public users can NEVER become admin
      name, username, email, phone, identifier: phone, upiId, address,
      status: 'active',
      mustChangePassword: false,
      passcodeHash: hash,
      createdAt: new Date().toISOString()
    });
    logLocalAudit('OWNER_SELF_REGISTER', 'Owners', ownerId, `Owner registered: ${name}`);
    saveState();
    closeModal('ownerRegistrationModal');
    setGateRole('owner');
    document.getElementById('gatePhoneInput').value = username;
    showToast('Owner account created! Sign in with your username and password.', 'success');
  });
}

/* ==================== PROPERTIES CRUD (SCOPED) ==================== */

function getEffectiveProperties() {
  const scoped = getScopedProperties();
  if (scoped.length > 0) return scoped;
  // Surface existing room seamlessly if no multi-property rows exist yet
  if (appState.room?.title && (appState.auth?.currentUser?.role === 'admin' || getCurrentOwnerId() === 'owner-1')) {
    return [{
      id: 'prop-1',
      ownerId: 'owner-1',
      title: appState.room.title,
      baseRent: appState.room.baseRent || 5000,
      elecRate: appState.room.defaultElecRate || 8,
      meterSerial: appState.room.meterSerial || 'MTR-101',
      currentMeter: appState.room.currentMeter || 0
    }];
  }
  return [];
}

function openPropertyModal(propId = null) {
  const p = propId ? getEffectiveProperties().find(x => x.id === propId) : null;
  document.getElementById('propertyModalTitle').innerHTML = `<i class="fa-solid fa-building text-role"></i> ${p ? 'Edit Property' : 'Add Property'}`;
  document.getElementById('propEditId').value = p?.id || '';
  document.getElementById('propTitle').value = p?.title || '';
  document.getElementById('propRent').value = p?.baseRent ?? 5000;
  document.getElementById('propRate').value = p?.elecRate ?? 8;
  document.getElementById('propSerial').value = p?.meterSerial || '';
  document.getElementById('propMeter').value = p?.currentMeter ?? 0;
  openModal('propertyModal');
}

function deletePropertyRecord(propId) {
  if (!confirm('Delete this property record?')) return;
  const target = (appState.properties || []).find(p => p.id === propId);
  if (target && appState.auth?.currentUser?.role !== 'admin' && target.ownerId !== getCurrentOwnerId()) {
    return showToast('Permission denied: cannot delete another owner’s property.', 'error');
  }
  appState.properties = (appState.properties || []).filter(p => p.id !== propId);
  logLocalAudit('DELETE_PROPERTY', 'Properties', propId, 'Deleted property');
  saveState();
  renderAllViews();
  showToast('Property removed.', 'info');
  apiDeleteProperty(propId).catch(() => {});
}

function renderOwnerProperties() {
  const list = getEffectiveProperties();
  const tbody = document.getElementById('ownerPropertiesTbody');
  if (!tbody) return;
  tbody.innerHTML = list.length ? list.map(p => `
    <tr>
      <td><span class="cell-primary">${escapeHtml(p.title)}</span><span class="cell-sub mono">${escapeHtml(p.id)}</span></td>
      <td class="mono">${formatCurrency(p.baseRent)}</td>
      <td class="mono">${getCurrency()}${Number(p.elecRate || 0).toFixed(2)}</td>
      <td class="mono">${escapeHtml(p.meterSerial || '—')}</td>
      <td class="mono">${Number(p.currentMeter || 0).toFixed(1)} kWh</td>
      <td class="text-right">
        <div class="row-actions">
          <button type="button" class="btn btn-xs btn-outline" onclick="viewPropertyDetails('${escapeHtml(p.id)}')" title="View Details"><i class="fa-solid fa-eye"></i></button>
          <button type="button" class="btn btn-xs btn-outline" onclick="openPropertyModal('${escapeHtml(p.id)}')" title="Edit"><i class="fa-solid fa-pen"></i></button>
          <button type="button" class="btn btn-xs btn-danger-soft" onclick="deletePropertyRecord('${escapeHtml(p.id)}')" title="Delete"><i class="fa-solid fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join('') : `<tr><td colspan="6" class="text-center text-muted" style="padding:1.5rem;">No properties yet. Add your first property above.</td></tr>`;
}

/* ==================== RENTAL AGREEMENTS ==================== */

function openAgreementModal() {
  document.getElementById('agreementForm')?.reset();
  document.getElementById('agPropertyTitle').value = appState.room?.title || 'Room 1';
  document.getElementById('agTenantName').value = appState.room?.tenant?.name || '';
  document.getElementById('agStartDate').value = new Date().toISOString().slice(0, 10);
  const end = new Date(); end.setMonth(end.getMonth() + 11);
  document.getElementById('agEndDate').value = end.toISOString().slice(0, 10);
  document.getElementById('agMonthlyRent').value = appState.room?.baseRent ?? 5000;
  document.getElementById('agDeposit').value = appState.room?.tenant?.deposit ?? 10000;
  openModal('agreementModal');
}

function renderOwnerAgreements() {
  const list = getScopedAgreements();
  const tbody = document.getElementById('ownerAgreementsTbody');
  if (!tbody) return;
  tbody.innerHTML = list.length ? list.map(a => `
    <tr>
      <td class="mono fw-600">${escapeHtml(a.id)}</td>
      <td>${escapeHtml(a.propertyTitle || '—')}</td>
      <td>${escapeHtml(a.tenantName || '—')}</td>
      <td class="fs-xs">${formatDate(a.startDate)} &rarr; ${formatDate(a.endDate)}</td>
      <td class="mono">${formatCurrency(a.monthlyRent)} / ${formatCurrency(a.securityDeposit)}</td>
      <td><span class="badge ${a.status === 'active' ? 'badge-success' : 'badge-neutral'}">${escapeHtml(a.status)}</span></td>
      <td class="text-right">
        <div class="row-actions">
          <button type="button" class="btn btn-xs btn-outline" onclick="viewAgreementDetails('${escapeHtml(a.id)}')" title="View / Print"><i class="fa-solid fa-eye"></i></button>
          ${a.status === 'active' ? `<button type="button" class="btn btn-xs btn-danger-soft" onclick="endAgreement('${escapeHtml(a.id)}')">End</button>` : ''}
        </div>
      </td>
    </tr>
  `).join('') : `<tr><td colspan="7" class="text-center text-muted" style="padding:1.5rem;">No rental agreements created yet.</td></tr>`;
}

function endAgreement(id) {
  const a = (appState.agreements || []).find(x => x.id === id);
  if (!a) return;
  if (appState.auth?.currentUser?.role !== 'admin' && a.ownerId && a.ownerId !== getCurrentOwnerId()) {
    return showToast('Permission denied.', 'error');
  }
  a.status = 'ended';
  logLocalAudit('END_AGREEMENT', 'Rental_Agreements', id, `Ended agreement for ${a.tenantName}`);
  saveState();
  renderAllViews();
  showToast('Agreement marked ended.', 'info');
  apiUpdateAgreement({ id, status: 'ended' }).catch(() => {});
}

function renderTenantAgreement() {
  const list = getScopedAgreements();
  const box = document.getElementById('tenantAgreementBody');
  if (!box) return;
  const a = list[0];
  if (!a) {
    box.innerHTML = `<div class="empty-state"><i class="fa-solid fa-file-contract"></i><h4>No formal agreement uploaded yet</h4><p>Once your landlord issues a digital rental agreement, your terms and dates will appear here.</p></div>`;
    return;
  }
  box.innerHTML = `
    <div class="credential-box">
      <div class="cred-row"><span>Agreement ID</span><strong class="mono">${escapeHtml(a.id)}</strong></div>
      <div class="cred-row"><span>Status</span><span class="badge ${a.status === 'active' ? 'badge-success' : 'badge-neutral'}">${escapeHtml(a.status)}</span></div>
      <div class="cred-row"><span>Property</span><strong>${escapeHtml(a.propertyTitle)}</strong></div>
      <div class="cred-row"><span>Lease Period</span><span>${formatDate(a.startDate)} &rarr; ${formatDate(a.endDate)}</span></div>
      <div class="cred-row"><span>Monthly Rent</span><strong class="mono">${formatCurrency(a.monthlyRent)}</strong></div>
      <div class="cred-row"><span>Security Deposit</span><strong class="mono">${formatCurrency(a.securityDeposit)}</strong></div>
    </div>
    ${a.terms ? `<div class="mt-3"><strong class="fs-sm d-block mb-1">Terms &amp; Conditions</strong><div class="code-box">${escapeHtml(a.terms)}</div></div>` : ''}
    <div class="d-flex justify-end gap-2 mt-3">
      <button type="button" class="btn btn-outline btn-sm" onclick="viewAgreementDetails('${escapeHtml(a.id)}')"><i class="fa-solid fa-print"></i> View &amp; Print Agreement</button>
    </div>
  `;
}

/* ==================== MAINTENANCE REQUESTS ==================== */

function openMaintenanceModal() {
  document.getElementById('maintenanceForm')?.reset();
  openModal('maintenanceModal');
}

function openManageMaintenanceModal(id) {
  const r = (appState.maintenanceRequests || []).find(x => x.id === id);
  if (!r) return;
  document.getElementById('mgrMntId').value = r.id;
  document.getElementById('mgrMntTitle').textContent = `${r.title} (${r.tenantName || 'Tenant'})`;
  document.getElementById('mgrMntStatus').value = r.status || 'open';
  document.getElementById('mgrMntNotes').value = r.ownerNotes || '';
  openModal('manageMaintenanceModal');
}

function renderOwnerMaintenance() {
  const list = getScopedMaintenance();
  const tbody = document.getElementById('ownerMaintenanceTbody');
  if (!tbody) return;
  tbody.innerHTML = list.length ? list.map(m => `
    <tr>
      <td class="mono fw-600">${escapeHtml(m.id)}</td>
      <td><span class="cell-primary">${escapeHtml(m.title)}</span><span class="cell-sub">${escapeHtml(m.category)}</span></td>
      <td>${escapeHtml(m.tenantName || '—')}</td>
      <td><span class="badge ${m.priority === 'high' ? 'badge-danger' : m.priority === 'medium' ? 'badge-warning' : 'badge-info'}">${escapeHtml(m.priority)}</span></td>
      <td><span class="badge ${m.status === 'resolved' || m.status === 'closed' ? 'badge-success' : m.status === 'in_progress' ? 'badge-warning' : 'badge-neutral'}">${escapeHtml(m.status)}</span></td>
      <td class="text-right">
        <div class="row-actions">
          <button type="button" class="btn btn-xs btn-outline" onclick="viewMaintenanceDetails('${escapeHtml(m.id)}')" title="View"><i class="fa-solid fa-eye"></i></button>
          <button type="button" class="btn btn-xs btn-outline" onclick="openManageMaintenanceModal('${escapeHtml(m.id)}')">Manage</button>
        </div>
      </td>
    </tr>
  `).join('') : `<tr><td colspan="6" class="text-center text-muted" style="padding:1.5rem;">No maintenance requests.</td></tr>`;
}

function renderTenantMaintenance() {
  const list = getScopedMaintenance();
  const tbody = document.getElementById('tenantMaintenanceTbody');
  if (!tbody) return;
  tbody.innerHTML = list.length ? list.map(m => `
    <tr>
      <td class="mono fw-600">${escapeHtml(m.id)}</td>
      <td><span class="cell-primary">${escapeHtml(m.title)}</span><span class="cell-sub">${escapeHtml(m.category)}</span></td>
      <td><span class="badge ${m.priority === 'high' ? 'badge-danger' : m.priority === 'medium' ? 'badge-warning' : 'badge-info'}">${escapeHtml(m.priority)}</span></td>
      <td><span class="badge ${m.status === 'resolved' || m.status === 'closed' ? 'badge-success' : m.status === 'in_progress' ? 'badge-warning' : 'badge-neutral'}">${escapeHtml(m.status)}</span></td>
      <td class="fs-xs text-muted">${escapeHtml(m.ownerNotes || 'Pending landlord review')}</td>
      <td class="text-right"><button type="button" class="btn btn-xs btn-outline" onclick="viewMaintenanceDetails('${escapeHtml(m.id)}')" title="View Details"><i class="fa-solid fa-eye"></i></button></td>
    </tr>
  `).join('') : `<tr><td colspan="5" class="text-center text-muted" style="padding:1.5rem;">No maintenance requests submitted yet.</td></tr>`;
}

/* ==================== SUPER ADMIN GLOBAL VIEWS & RBAC MATRIX ==================== */

function renderAdminPropertiesView() {
  const props = getEffectiveProperties();
  document.getElementById('adminPropertiesTbody').innerHTML = props.length ? props.map(p => `
    <tr>
      <td><span class="cell-primary">${escapeHtml(p.title)}</span><span class="cell-sub mono">${escapeHtml(p.id)}</span></td>
      <td class="mono fs-xs">${escapeHtml(p.ownerId || 'owner-1')}</td>
      <td class="mono">${formatCurrency(p.baseRent)}</td>
      <td class="mono">${getCurrency()}${Number(p.elecRate || 0).toFixed(2)}</td>
      <td class="mono">${escapeHtml(p.meterSerial || '—')}</td>
      <td class="text-right">
        <div class="row-actions">
          <button type="button" class="btn btn-xs btn-outline" onclick="viewPropertyDetails('${escapeHtml(p.id)}')" title="View Details"><i class="fa-solid fa-eye"></i></button>
          <button type="button" class="btn btn-xs btn-outline" onclick="openPropertyModal('${escapeHtml(p.id)}')" title="Edit"><i class="fa-solid fa-pen"></i></button>
          <button type="button" class="btn btn-xs btn-danger-soft" onclick="deletePropertyRecord('${escapeHtml(p.id)}')" title="Delete"><i class="fa-solid fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join('') : `<tr><td colspan="6" class="text-center text-muted" style="padding:1.5rem;">No properties recorded.</td></tr>`;

  const ags = appState.agreements || [];
  document.getElementById('adminAgreementsTbody').innerHTML = ags.length ? ags.map(a => `
    <tr>
      <td class="mono">${escapeHtml(a.id)}</td>
      <td>${escapeHtml(a.propertyTitle)}</td>
      <td>${escapeHtml(a.tenantName)}</td>
      <td class="fs-xs">${formatDate(a.startDate)} &rarr; ${formatDate(a.endDate)}</td>
      <td class="mono">${formatCurrency(a.monthlyRent)}</td>
      <td><span class="badge ${a.status === 'active' ? 'badge-success' : 'badge-neutral'}">${escapeHtml(a.status)}</span></td>
      <td class="text-right"><button type="button" class="btn btn-xs btn-outline" onclick="viewAgreementDetails('${escapeHtml(a.id)}')" title="View / Print"><i class="fa-solid fa-eye"></i></button></td>
    </tr>
  `).join('') : `<tr><td colspan="6" class="text-center text-muted" style="padding:1.5rem;">No rental agreements recorded.</td></tr>`;

  const mnts = appState.maintenanceRequests || [];
  document.getElementById('adminMaintenanceTbody').innerHTML = mnts.length ? mnts.map(m => `
    <tr>
      <td class="mono">${escapeHtml(m.id)}</td>
      <td><span class="cell-primary">${escapeHtml(m.title)}</span><span class="cell-sub">${escapeHtml(m.category)}</span></td>
      <td>${escapeHtml(m.tenantName || '—')}</td>
      <td><span class="badge ${m.priority === 'high' ? 'badge-danger' : 'badge-warning'}">${escapeHtml(m.priority)}</span></td>
      <td><span class="badge ${m.status === 'resolved' || m.status === 'closed' ? 'badge-success' : 'badge-info'}">${escapeHtml(m.status)}</span></td>
      <td class="text-right">
        <div class="row-actions">
          <button type="button" class="btn btn-xs btn-outline" onclick="viewMaintenanceDetails('${escapeHtml(m.id)}')" title="View"><i class="fa-solid fa-eye"></i></button>
          <button type="button" class="btn btn-xs btn-outline" onclick="openManageMaintenanceModal('${escapeHtml(m.id)}')">Manage</button>
        </div>
      </td>
    </tr>
  `).join('') : `<tr><td colspan="6" class="text-center text-muted" style="padding:1.5rem;">No maintenance requests recorded.</td></tr>`;
}

const RBAC_ALL_PERMS = [
  'manage_owners', 'manage_tenants', 'manage_properties', 'manage_agreements',
  'manage_bills', 'manage_maintenance', 'manage_roles', 'view_audit_logs',
  'manage_system', 'view_global_reports', 'manage_own_properties', 'manage_own_tenants',
  'manage_own_agreements', 'manage_own_bills', 'manage_own_maintenance',
  'view_own_property', 'view_own_agreement', 'view_own_bills',
  'download_own_receipts', 'submit_meter_reading', 'submit_maintenance', 'update_own_profile'
];

function renderAdminRbacView() {
  const mount = document.getElementById('rbacMatrixMount');
  const perms = appState.rolePermissions || {};
  if (mount) {
    mount.innerHTML = `<div class="table-wrap"><table class="data-table">
      <thead><tr><th>Permission Key</th><th>Super Admin</th><th>Property Owner</th><th>Tenant</th></tr></thead>
      <tbody>
        ${RBAC_ALL_PERMS.map(pk => `
          <tr>
            <td class="mono fs-xs">${pk}</td>
            ${['admin', 'owner', 'tenant'].map(rk => `
              <td><input type="checkbox" data-rbac-role="${rk}" data-rbac-perm="${pk}" ${(perms[rk] || []).includes(pk) ? 'checked' : ''} ${rk === 'admin' && pk === 'manage_roles' ? 'disabled' : ''}></td>
            `).join('')}
          </tr>
        `).join('')}
      </tbody>
    </table></div>`;
  }

  const logs = appState.auditLogs || [];
  const tbody = document.getElementById('adminAuditLogsTbody');
  if (tbody) {
    tbody.innerHTML = logs.length ? logs.slice(0, 80).map(l => `
      <tr>
        <td class="fs-xs mono">${formatDate(l.timestamp)}</td>
        <td class="mono fs-xs">${escapeHtml(l.actorUserId)}</td>
        <td><span class="badge badge-${l.actorRole === 'admin' ? 'admin' : l.actorRole === 'owner' ? 'owner' : 'tenant'}">${escapeHtml(l.actorRole)}</span></td>
        <td class="mono fw-600 fs-xs">${escapeHtml(l.action)}</td>
        <td class="fs-xs">${escapeHtml(l.targetEntity)}</td>
        <td class="fs-xs text-muted">${escapeHtml(l.details)}</td>
      </tr>
    `).join('') : `<tr><td colspan="6" class="text-center text-muted" style="padding:1.5rem;">No audit logs recorded yet.</td></tr>`;
  }
}

function deleteOwnerAccount(ownerId) {
  if (appState.auth?.currentUser?.role !== 'admin') return showToast('Only Super Admin can delete owners.', 'error');
  if (!confirm('Delete this owner account permanently?')) return;
  appState.accounts = (appState.accounts || []).filter(a => !(a.role === 'owner' && (a.userId === ownerId || a.ownerId === ownerId)));
  logLocalAudit('ADMIN_DELETE_OWNER', 'Owners', ownerId, 'Deleted owner account');
  saveState();
  renderAllViews();
  showToast('Owner account deleted.', 'info');
  apiDeleteOwner(ownerId).catch(() => {});
}

/* ==================== SETUP LISTENERS ==================== */

function setupRbacModules() {
  setupOwnerSelfRegistration();

  // Property save
  document.getElementById('propertyForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const id = document.getElementById('propEditId').value;
    const payload = {
      title: document.getElementById('propTitle').value.trim(),
      baseRent: round2(parseFloat(document.getElementById('propRent').value) || 0),
      elecRate: round2(parseFloat(document.getElementById('propRate').value) || 8),
      meterSerial: document.getElementById('propSerial').value.trim(),
      currentMeter: round2(parseFloat(document.getElementById('propMeter').value) || 0)
    };
    appState.properties = appState.properties || [];
    if (id) {
      const idx = appState.properties.findIndex(p => p.id === id);
      if (idx !== -1) {
        if (appState.auth.currentUser?.role !== 'admin' && appState.properties[idx].ownerId !== getCurrentOwnerId()) {
          return showToast('Permission denied.', 'error');
        }
        appState.properties[idx] = { ...appState.properties[idx], ...payload };
      } else {
        appState.properties.unshift({ id, ownerId: getCurrentOwnerId() || 'owner-1', ...payload });
      }
      logLocalAudit('UPDATE_PROPERTY', 'Properties', id, payload.title);
      apiUpdateProperty({ id, ...payload }).catch(() => {});
    } else {
      const newId = 'prop-' + Date.now();
      appState.properties.unshift({ id: newId, ownerId: getCurrentOwnerId() || 'owner-1', ...payload, createdAt: new Date().toISOString() });
      logLocalAudit('CREATE_PROPERTY', 'Properties', newId, payload.title);
      apiCreateProperty(payload).catch(() => {});
    }
    saveState();
    closeModal('propertyModal');
    renderAllViews();
    showToast('Property saved.', 'success');
  });

  // Agreement save
  document.getElementById('agreementForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const ag = {
      id: 'AGR-' + Date.now().toString().slice(-6),
      ownerId: getCurrentOwnerId() || 'owner-1',
      propertyTitle: document.getElementById('agPropertyTitle').value.trim(),
      tenantName: document.getElementById('agTenantName').value.trim(),
      startDate: document.getElementById('agStartDate').value,
      endDate: document.getElementById('agEndDate').value,
      monthlyRent: round2(parseFloat(document.getElementById('agMonthlyRent').value) || 0),
      securityDeposit: round2(parseFloat(document.getElementById('agDeposit').value) || 0),
      terms: document.getElementById('agTerms').value.trim(),
      status: 'active',
      createdAt: new Date().toISOString()
    };
    appState.agreements = appState.agreements || [];
    appState.agreements.unshift(ag);
    logLocalAudit('CREATE_AGREEMENT', 'Rental_Agreements', ag.id, ag.tenantName);
    saveState();
    closeModal('agreementModal');
    renderAllViews();
    showToast('Rental agreement created.', 'success');
    apiCreateAgreement(ag).catch(() => {});
  });

  // Maintenance submit
  document.getElementById('maintenanceForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const u = appState.auth?.currentUser || {};
    const req = {
      id: 'MNT-' + Date.now().toString().slice(-6),
      ownerId: getCurrentOwnerId() || 'owner-1',
      tenantId: getCurrentTenantId() || '',
      tenantName: u.role === 'tenant' ? u.name : (appState.room.tenant?.name || 'Owner'),
      propertyTitle: appState.room.title || 'Room 1',
      title: document.getElementById('mntTitle').value.trim(),
      category: document.getElementById('mntCategory').value,
      priority: document.getElementById('mntPriority').value,
      description: document.getElementById('mntDesc').value.trim(),
      status: 'open',
      ownerNotes: '',
      createdAt: new Date().toISOString()
    };
    appState.maintenanceRequests = appState.maintenanceRequests || [];
    appState.maintenanceRequests.unshift(req);
    addInAppNotification({
      title: `Maintenance: ${req.title}`,
      message: `${req.tenantName} reported a ${req.priority} priority ${req.category} issue.`,
      type: req.priority === 'high' ? 'danger' : 'warning',
      targetRole: 'owner'
    });
    logLocalAudit('CREATE_MAINTENANCE', 'Maintenance_Requests', req.id, req.title);
    saveState();
    closeModal('maintenanceModal');
    renderAllViews();
    showToast('Maintenance request submitted.', 'success');
    apiCreateMaintenance(req).catch(() => {});
  });

  // Manage maintenance (Owner/Admin)
  document.getElementById('manageMaintenanceForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const id = document.getElementById('mgrMntId').value;
    const status = document.getElementById('mgrMntStatus').value;
    const ownerNotes = document.getElementById('mgrMntNotes').value.trim();
    const r = (appState.maintenanceRequests || []).find(x => x.id === id);
    if (!r) return;
    r.status = status;
    r.ownerNotes = ownerNotes;
    logLocalAudit('UPDATE_MAINTENANCE', 'Maintenance_Requests', id, `Status -> ${status}`);
    saveState();
    closeModal('manageMaintenanceModal');
    renderAllViews();
    showToast('Maintenance request updated.', 'success');
    apiUpdateMaintenance({ id, status, ownerNotes }).catch(() => {});
  });

  // Tenant permitted profile update
  document.getElementById('tpPermittedProfileForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const phone = document.getElementById('tpEditPhone').value.trim();
    const emergency = document.getElementById('tpEditEmergency').value.trim();
    if (appState.auth?.currentUser?.role !== 'tenant') return showToast('Tenant-only endpoint.', 'error');
    if (phone) appState.auth.currentUser.phone = phone;
    if (appState.room?.tenant) {
      if (phone) appState.room.tenant.phone = phone;
      appState.room.tenant.emergency = emergency;
    }
    logLocalAudit('TENANT_UPDATE_PROFILE', 'Tenants', getCurrentTenantId(), 'Updated permitted contact details');
    saveState();
    showToast('Personal contact details updated.', 'success');
    apiTenantUpdateProfile({ phone, emergency }).catch(() => {});
  });

  // Save RBAC Matrix (Admin only)
  document.getElementById('saveRbacMatrixBtn')?.addEventListener('click', () => {
    if (appState.auth?.currentUser?.role !== 'admin') return showToast('Super Admin only.', 'error');
    const next = { admin: ['manage_roles'], owner: [], tenant: [] };
    document.querySelectorAll('[data-rbac-role]').forEach(cb => {
      if (cb.checked) {
        const rk = cb.dataset.rbacRole;
        const pk = cb.dataset.rbacPerm;
        if (!next[rk].includes(pk)) next[rk].push(pk);
      }
    });
    appState.rolePermissions = next;
    logLocalAudit('UPDATE_ROLE_PERMISSIONS', 'Permissions', 'RBAC', 'Updated role matrix');
    saveState();
    renderAdminRbacView();
    showToast('RBAC permissions matrix saved.', 'success');
    apiUpdateRolePermissions(next).catch(() => {});
  });

  document.getElementById('refreshAuditLogsBtn')?.addEventListener('click', async () => {
    try {
      const r = await apiGetAuditLogs();
      if (r?.status === 'success' && Array.isArray(r.logs)) {
        appState.auditLogs = r.logs;
        saveState();
        renderAdminRbacView();
        showToast('Audit logs refreshed from Google Sheets.', 'success');
      }
    } catch {
      showToast('Showing local audit logs (cloud unreachable).', 'info');
    }
  });
}

/* ==================== UNIVERSAL VIEW & PRINT DETAIL MODALS ==================== */

function openDetailView(title, iconCls, bodyHtml, printDocTitle = null, printHtml = null) {
  document.getElementById('detailViewTitle').innerHTML = `<i class="${iconCls} text-role"></i> ${escapeHtml(title)}`;
  document.getElementById('detailViewBody').innerHTML = bodyHtml;
  const footer = document.getElementById('detailViewFooter');
  footer.innerHTML = `
    ${printHtml ? `<button type="button" class="btn btn-outline btn-sm" id="detailViewPrintBtn"><i class="fa-solid fa-print"></i> Print A4</button>` : ''}
    <button type="button" class="btn btn-primary btn-sm" data-close-modal="detailViewModal">Close</button>
  `;
  if (printHtml) {
    document.getElementById('detailViewPrintBtn')?.addEventListener('click', () => printDocument(printDocTitle || title, printHtml));
  }
  openModal('detailViewModal');
}

function viewPropertyDetails(propId) {
  const p = getEffectiveProperties().find(x => x.id === propId);
  if (!p) return;
  const body = `
    <div class="detail-grid mb-3">
      <div class="detail-item"><span class="detail-item-label">Property ID</span><span class="detail-item-value mono">${escapeHtml(p.id)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Owner ID</span><span class="detail-item-value mono">${escapeHtml(p.ownerId || 'owner-1')}</span></div>
      <div class="detail-item"><span class="detail-item-label">Property / Unit</span><span class="detail-item-value">${escapeHtml(p.title)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Monthly Rent</span><span class="detail-item-value mono">${formatCurrency(p.baseRent)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Electricity Rate</span><span class="detail-item-value mono">${getCurrency()}${Number(p.elecRate || 0).toFixed(2)} / kWh</span></div>
      <div class="detail-item"><span class="detail-item-label">Sub-Meter Serial</span><span class="detail-item-value mono">${escapeHtml(p.meterSerial || '—')}</span></div>
      <div class="detail-item"><span class="detail-item-label">Last Reading</span><span class="detail-item-value mono">${Number(p.currentMeter || 0).toFixed(1)} kWh</span></div>
      <div class="detail-item"><span class="detail-item-label">Current Occupant</span><span class="detail-item-value">${escapeHtml(appState.room.tenant?.name || 'Vacant')}</span></div>
    </div>
  `;
  const printHtml = `
    <div class="section-box grid-2">
      <div><span class="kv-label">Property ID</span><span class="kv-val mono">${escapeHtml(p.id)}</span></div>
      <div><span class="kv-label">Owner ID</span><span class="kv-val mono">${escapeHtml(p.ownerId || 'owner-1')}</span></div>
      <div><span class="kv-label">Property / Unit</span><span class="kv-val">${escapeHtml(p.title)}</span></div>
      <div><span class="kv-label">Monthly Rent</span><span class="kv-val mono">${formatCurrency(p.baseRent)}</span></div>
      <div><span class="kv-label">Electricity Rate</span><span class="kv-val mono">${getCurrency()}${Number(p.elecRate || 0).toFixed(2)} / kWh</span></div>
      <div><span class="kv-label">Sub-Meter Serial</span><span class="kv-val mono">${escapeHtml(p.meterSerial || '—')}</span></div>
      <div><span class="kv-label">Last Reading</span><span class="kv-val mono">${Number(p.currentMeter || 0).toFixed(1)} kWh</span></div>
      <div><span class="kv-label">Current Occupant</span><span class="kv-val">${escapeHtml(appState.room.tenant?.name || 'Vacant')}</span></div>
    </div>
  `;
  openDetailView(`Property — ${p.title}`, 'fa-solid fa-building', body, `Property Summary — ${p.title}`, printHtml);
}

function viewAgreementDetails(id) {
  const a = (appState.agreements || []).find(x => x.id === id);
  if (!a) return;
  const body = `
    <div class="detail-grid mb-3">
      <div class="detail-item"><span class="detail-item-label">Agreement ID</span><span class="detail-item-value mono">${escapeHtml(a.id)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Status</span><span class="badge ${a.status === 'active' ? 'badge-success' : 'badge-neutral'}">${escapeHtml(a.status)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Property / Unit</span><span class="detail-item-value">${escapeHtml(a.propertyTitle)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Tenant</span><span class="detail-item-value">${escapeHtml(a.tenantName)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Start Date</span><span class="detail-item-value">${formatDate(a.startDate)}</span></div>
      <div class="detail-item"><span class="detail-item-label">End Date</span><span class="detail-item-value">${formatDate(a.endDate)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Monthly Rent</span><span class="detail-item-value mono">${formatCurrency(a.monthlyRent)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Security Deposit</span><span class="detail-item-value mono">${formatCurrency(a.securityDeposit)}</span></div>
    </div>
    ${a.terms ? `<div class="code-box">${escapeHtml(a.terms)}</div>` : ''}
  `;
  const printHtml = `
    <div class="section-box grid-2">
      <div><span class="kv-label">Agreement ID</span><span class="kv-val mono">${escapeHtml(a.id)}</span></div>
      <div><span class="kv-label">Status</span><span class="badge">${escapeHtml(a.status)}</span></div>
      <div><span class="kv-label">Property / Unit</span><span class="kv-val">${escapeHtml(a.propertyTitle)}</span></div>
      <div><span class="kv-label">Tenant</span><span class="kv-val">${escapeHtml(a.tenantName)}</span></div>
      <div><span class="kv-label">Lease Period</span><span class="kv-val">${formatDate(a.startDate)} &rarr; ${formatDate(a.endDate)}</span></div>
      <div><span class="kv-label">Monthly Rent</span><span class="kv-val mono">${formatCurrency(a.monthlyRent)}</span></div>
      <div><span class="kv-label">Security Deposit</span><span class="kv-val mono">${formatCurrency(a.securityDeposit)}</span></div>
      <div><span class="kv-label">Landlord</span><span class="kv-val">${escapeHtml(appState.owner?.name || 'Owner')}</span></div>
    </div>
    ${a.terms ? `<div class="section-box"><div class="section-title">Terms &amp; Clauses</div><p style="white-space:pre-wrap;font-size:10pt;">${escapeHtml(a.terms)}</p></div>` : ''}
    <div class="sig-row"><div class="sig-box">Tenant Signature (${escapeHtml(a.tenantName)})</div><div class="sig-box" style="text-align:right;">Landlord Signature (${escapeHtml(appState.owner?.name || 'Owner')})</div></div>
  `;
  openDetailView(`Rental Agreement — ${a.id}`, 'fa-solid fa-file-contract', body, `Rental Agreement ${a.id}`, printHtml);
}

function viewMaintenanceDetails(id) {
  const m = (appState.maintenanceRequests || []).find(x => x.id === id);
  if (!m) return;
  const body = `
    <div class="detail-grid mb-3">
      <div class="detail-item"><span class="detail-item-label">Request ID</span><span class="detail-item-value mono">${escapeHtml(m.id)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Status</span><span class="badge ${m.status === 'resolved' || m.status === 'closed' ? 'badge-success' : 'badge-warning'}">${escapeHtml(m.status)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Category</span><span class="detail-item-value">${escapeHtml(m.category)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Priority</span><span class="badge ${m.priority === 'high' ? 'badge-danger' : 'badge-info'}">${escapeHtml(m.priority)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Tenant</span><span class="detail-item-value">${escapeHtml(m.tenantName || '—')}</span></div>
      <div class="detail-item"><span class="detail-item-label">Submitted</span><span class="detail-item-value">${formatDate(m.createdAt)}</span></div>
    </div>
    <div class="mb-2"><strong class="fs-sm d-block mb-1">Issue Description</strong><div class="code-box">${escapeHtml(m.description || m.title)}</div></div>
    <div><strong class="fs-sm d-block mb-1">Landlord / Resolution Notes</strong><div class="code-box">${escapeHtml(m.ownerNotes || 'Pending review')}</div></div>
  `;
  const printHtml = `
    <div class="section-box grid-2">
      <div><span class="kv-label">Request ID</span><span class="kv-val mono">${escapeHtml(m.id)}</span></div>
      <div><span class="kv-label">Status</span><span class="badge">${escapeHtml(m.status)}</span></div>
      <div><span class="kv-label">Issue</span><span class="kv-val">${escapeHtml(m.title)}</span></div>
      <div><span class="kv-label">Category / Priority</span><span class="kv-val">${escapeHtml(m.category)} (${escapeHtml(m.priority)})</span></div>
      <div><span class="kv-label">Tenant</span><span class="kv-val">${escapeHtml(m.tenantName || '—')}</span></div>
      <div><span class="kv-label">Property</span><span class="kv-val">${escapeHtml(m.propertyTitle || appState.room.title || '—')}</span></div>
    </div>
    <div class="section-box"><div class="section-title">Description</div><p>${escapeHtml(m.description || m.title)}</p></div>
    <div class="section-box"><div class="section-title">Resolution Notes</div><p>${escapeHtml(m.ownerNotes || 'Pending review')}</p></div>
  `;
  openDetailView(`Maintenance — ${m.title}`, 'fa-solid fa-screwdriver-wrench', body, `Maintenance Ticket ${m.id}`, printHtml);
}

function viewSettlementDetails(id) {
  const s = (appState.settlements || []).find(x => x.id === id);
  if (!s) return;
  const shortfall = round2(Math.max(0, (Number(s.totalDeductions) || 0) - (Number(s.originalDeposit) || 0)));
  const body = `
    <div class="detail-grid mb-3">
      <div class="detail-item"><span class="detail-item-label">Settlement ID</span><span class="detail-item-value mono">${escapeHtml(s.id)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Tenant</span><span class="detail-item-value">${escapeHtml(s.tenantName)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Settled Date</span><span class="detail-item-value">${formatDate(s.settledAt)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Original Deposit</span><span class="detail-item-value mono">${formatMoney(s.originalDeposit)}</span></div>
    </div>
    <div class="credential-box">
      <div class="cred-row"><span>Unpaid Rent</span><span class="mono">${formatMoney(s.unpaidRent || 0)}</span></div>
      <div class="cred-row"><span>Unpaid Electricity</span><span class="mono">${formatMoney(s.unpaidElec || 0)}</span></div>
      <div class="cred-row"><span>Damage / Cleaning</span><span class="mono">${formatMoney(s.damage || 0)}</span></div>
      <div class="cred-row"><span>Other Deductions</span><span class="mono">${formatMoney(s.other || 0)}</span></div>
      <div class="cred-row"><strong>Total Deductions</strong><strong class="mono text-danger">${formatMoney(s.totalDeductions || 0)}</strong></div>
      <div class="cred-row"><strong>Net Refund Payable</strong><strong class="mono text-success fs-lg">${formatMoney(s.refundPayable || 0)}</strong></div>
      ${shortfall > 0 ? `<div class="cred-row"><strong>Extra Due from Tenant</strong><strong class="mono text-danger">${formatMoney(shortfall)}</strong></div>` : ''}
    </div>
  `;
  const printHtml = `
    <div class="section-box grid-2">
      <div><span class="kv-label">Settlement ID</span><span class="kv-val mono">${escapeHtml(s.id)}</span></div>
      <div><span class="kv-label">Tenant</span><span class="kv-val">${escapeHtml(s.tenantName)}</span></div>
      <div><span class="kv-label">Settled Date</span><span class="kv-val">${formatDate(s.settledAt)}</span></div>
      <div><span class="kv-label">Original Deposit</span><span class="kv-val mono">${formatMoney(s.originalDeposit)}</span></div>
    </div>
    <table>
      <thead><tr><th>Item</th><th class="text-right">Amount</th></tr></thead>
      <tbody>
        <tr><td>Security Deposit Held</td><td class="text-right mono">${formatMoney(s.originalDeposit)}</td></tr>
        <tr><td>Less: Unpaid Rent</td><td class="text-right mono">${formatMoney(s.unpaidRent || 0)}</td></tr>
        <tr><td>Less: Unpaid Electricity</td><td class="text-right mono">${formatMoney(s.unpaidElec || 0)}</td></tr>
        <tr><td>Less: Damage / Cleaning</td><td class="text-right mono">${formatMoney(s.damage || 0)}</td></tr>
        <tr><td>Less: Other Deductions</td><td class="text-right mono">${formatMoney(s.other || 0)}</td></tr>
        <tr><td><strong>Total Deductions</strong></td><td class="text-right mono"><strong>${formatMoney(s.totalDeductions || 0)}</strong></td></tr>
        <tr class="total-row"><td>Net Refund Payable</td><td class="text-right mono">${formatMoney(s.refundPayable || 0)}</td></tr>
      </tbody>
    </table>
    <div class="sig-row"><div class="sig-box">Tenant Signature</div><div class="sig-box" style="text-align:right;">Landlord Signature</div></div>
  `;
  openDetailView(`Move-Out Settlement — ${s.id}`, 'fa-solid fa-file-signature', body, `Move-Out Settlement ${s.id}`, printHtml);
}

function viewAccountDetails(userId) {
  const a = (appState.accounts || []).find(x => x.userId === userId);
  if (!a) return;
  const body = `
    <div class="detail-grid">
      <div class="detail-item"><span class="detail-item-label">Full Name</span><span class="detail-item-value">${escapeHtml(a.name)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Role</span><span class="badge badge-${escapeHtml(a.role)}">${escapeHtml(a.role)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Username</span><span class="detail-item-value mono">@${escapeHtml(a.username || a.userId)}</span></div>
      <div class="detail-item"><span class="detail-item-label">Status</span><span class="badge ${a.status === 'active' ? 'badge-success' : 'badge-danger'}">${escapeHtml(a.status || 'active')}</span></div>
      <div class="detail-item"><span class="detail-item-label">Phone</span><span class="detail-item-value mono">${escapeHtml(a.phone || a.identifier || '—')}</span></div>
      <div class="detail-item"><span class="detail-item-label">Email</span><span class="detail-item-value">${escapeHtml(a.email || '—')}</span></div>
      <div class="detail-item"><span class="detail-item-label">Assigned Room</span><span class="detail-item-value">${escapeHtml(a.roomTitle || '—')}</span></div>
      <div class="detail-item"><span class="detail-item-label">Created</span><span class="detail-item-value">${formatDate(a.createdAt)}</span></div>
    </div>
  `;
  const printHtml = `
    <div class="section-box grid-2">
      <div><span class="kv-label">Full Name</span><span class="kv-val">${escapeHtml(a.name)}</span></div>
      <div><span class="kv-label">Role</span><span class="badge">${escapeHtml(a.role)}</span></div>
      <div><span class="kv-label">Username</span><span class="kv-val mono">@${escapeHtml(a.username || a.userId)}</span></div>
      <div><span class="kv-label">Status</span><span class="badge">${escapeHtml(a.status || 'active')}</span></div>
      <div><span class="kv-label">Phone</span><span class="kv-val mono">${escapeHtml(a.phone || a.identifier || '—')}</span></div>
      <div><span class="kv-label">Email</span><span class="kv-val">${escapeHtml(a.email || '—')}</span></div>
      <div><span class="kv-label">Assigned Room</span><span class="kv-val">${escapeHtml(a.roomTitle || '—')}</span></div>
      <div><span class="kv-label">Created</span><span class="kv-val">${formatDate(a.createdAt)}</span></div>
    </div>
  `;
  openDetailView(`Account — ${a.name}`, 'fa-solid fa-circle-user', body, `Account Profile — ${a.name}`, printHtml);
}
