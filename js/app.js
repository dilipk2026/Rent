/**
 * RentPulse PRO — Role Router, Sidebar Shell Builder & App Bootstrap
 */

const ROLE_CONFIGS = {
  admin: {
    label: 'Admin Console',
    sub: 'Platform Governance',
    icon: 'fa-solid fa-user-shield',
    defaultView: 'admin-overview',
    sections: [
      {
        title: 'Governance',
        items: [
          { view: 'admin-overview', label: 'Overview', icon: 'fa-solid fa-gauge', title: 'Command Center', sub: 'Platform-wide KPIs, approvals & health' },
          { view: 'admin-applications', label: 'Applications', icon: 'fa-solid fa-id-card', badge: () => pendingRegCount(), badgeCls: 'urgent', title: 'Tenant Applications', sub: 'KYC review & approval workflow' },
          { view: 'admin-accounts', label: 'User Directory', icon: 'fa-solid fa-users-gear', badge: () => (appState.accounts || []).length, title: 'User & Role Directory', sub: 'Provision owners, tenants & security controls' }
        ]
      },
      {
        title: 'Oversight',
        items: [
          { view: 'admin-ledger', label: 'Ledger Audit', icon: 'fa-solid fa-scale-balanced', title: 'Billing & Escrow Oversight', sub: 'Platform invoices, verifications & deposits' },
          { view: 'admin-properties', label: 'Properties & Ops', icon: 'fa-solid fa-building', title: 'Properties, Agreements & Maintenance', sub: 'Global visibility across all owners' },
          { view: 'admin-rbac', label: 'Roles & Audit', icon: 'fa-solid fa-shield-halved', title: 'RBAC Matrix & Audit Logs', sub: 'Manage permissions and monitor system activity' },
          { view: 'admin-system', label: 'Cloud & System', icon: 'fa-solid fa-cloud', title: 'Cloud & System Settings', sub: 'Google Sheets webhook, backups & alerts' }
        ]
      }
    ],
    mobileBottom: ['admin-overview', 'admin-applications', 'admin-accounts', 'admin-system']
  },
  owner: {
    label: 'Owner Workspace',
    sub: 'Property Operations',
    icon: 'fa-solid fa-crown',
    defaultView: 'owner-overview',
    sections: [
      {
        title: 'Operations',
        items: [
          { view: 'owner-overview', label: 'Dashboard', icon: 'fa-solid fa-house-chimney', title: 'Property Dashboard', sub: 'Room occupancy, dues & quick actions' },
          { view: 'owner-billing', label: 'Bill Generator', icon: 'fa-solid fa-calculator', title: 'Generate Rent Bill', sub: 'Sub-meter OCR & live UPI invoice preview' },
          { view: 'owner-ledger', label: 'Ledger', icon: 'fa-solid fa-receipt', badge: () => (appState.bills || []).filter(b => b.status !== 'Paid').length, badgeCls: 'danger', title: 'Ledger & Collections', sub: 'Invoices, countdown chips & WhatsApp dispatch' },
          { view: 'owner-deposits', label: 'Deposits', icon: 'fa-solid fa-vault', title: 'Security Deposits', sub: 'Escrow ledger & move-out settlement calculator' }
        ]
      },
      {
        title: 'Management',
        items: [
          { view: 'owner-analytics', label: 'Analytics', icon: 'fa-solid fa-chart-line', title: 'Analytics & Insights', sub: 'Power usage trends & collection metrics' },
          { view: 'owner-properties', label: 'Properties', icon: 'fa-solid fa-building', title: 'My Properties', sub: 'Add, edit & manage properties owned by you' },
          { view: 'owner-agreements', label: 'Agreements', icon: 'fa-solid fa-file-contract', title: 'Rental Agreements', sub: 'Lease dates, rent terms & renewals' },
          { view: 'owner-maintenance', label: 'Maintenance', icon: 'fa-solid fa-screwdriver-wrench', badge: () => getScopedMaintenance().filter(m => m.status === 'open').length, badgeCls: 'urgent', title: 'Maintenance Requests', sub: 'Track & resolve tenant repair tickets' },
          { view: 'owner-tenants', label: 'Tenants', icon: 'fa-solid fa-users', badge: () => pendingRegCount(), badgeCls: 'urgent', title: 'Tenants & Requests', sub: 'Approve applicants & manage tenant accounts' },
          { view: 'owner-settings', label: 'Settings', icon: 'fa-solid fa-sliders', title: 'Property & Cloud Settings', sub: 'Rates, UPI ID, grace period & Google Sheets' }
        ]
      }
    ],
    mobileBottom: ['owner-overview', 'owner-billing', 'owner-ledger', 'owner-deposits']
  },
  tenant: {
    label: 'Tenant Portal',
    sub: 'Self-Service Access',
    icon: 'fa-solid fa-user-check',
    defaultView: 'tenant-home',
    sections: [
      {
        title: 'My Tenancy',
        items: [
          { view: 'tenant-home', label: 'My Home', icon: 'fa-solid fa-house', title: 'My Home & Balance', sub: 'Outstanding dues, UPI QR & landlord contact' },
          { view: 'tenant-bills', label: 'Bills & Receipts', icon: 'fa-solid fa-file-invoice-dollar', badge: () => getTenantBills().filter(b => b.status !== 'Paid').length, badgeCls: 'danger', title: 'My Bills & Receipts', sub: 'Invoices, meter proofs & payment receipts' },
          { view: 'tenant-meter', label: 'Submit Meter', icon: 'fa-solid fa-camera', title: 'Submit Meter Reading', sub: 'Upload dial photo for landlord verification' }
        ]
      },
      {
        title: 'Account',
        items: [
          { view: 'tenant-usage', label: 'Usage & Deposit', icon: 'fa-solid fa-chart-column', title: 'Usage & Security Deposit', sub: 'Power consumption history & escrow transparency' },
          { view: 'tenant-agreement', label: 'Agreement', icon: 'fa-solid fa-file-contract', title: 'My Rental Agreement', sub: 'Read-only lease details & terms' },
          { view: 'tenant-maintenance', label: 'Maintenance', icon: 'fa-solid fa-screwdriver-wrench', title: 'Maintenance Requests', sub: 'Submit & track repair requests' },
          { view: 'tenant-profile', label: 'Profile', icon: 'fa-solid fa-shield-halved', title: 'Profile & Preferences', sub: 'Personal details, password & alerts' }
        ]
      }
    ],
    mobileBottom: ['tenant-home', 'tenant-bills', 'tenant-meter', 'tenant-usage']
  }
};

let activeViewId = null;

function pendingRegCount() {
  return (appState.registrations || []).filter(r => (r.status || 'pending').toLowerCase() === 'pending').length;
}

function findViewMeta(role, viewId) {
  const cfg = ROLE_CONFIGS[role];
  if (!cfg) return null;
  for (const s of cfg.sections) {
    for (const item of s.items) {
      if (item.view === viewId) return item;
    }
  }
  return null;
}

function buildRoleNavigation(role) {
  const cfg = ROLE_CONFIGS[role] || ROLE_CONFIGS.owner;
  const user = appState.auth?.currentUser || {};

  document.getElementById('sidebarBrandSub').textContent = cfg.sub;
  document.getElementById('sidebarRoleIcon').className = cfg.icon;
  document.getElementById('sidebarRoleText').textContent = cfg.label;
  document.getElementById('sidebarUserAvatar').textContent = getInitials(user.name);
  document.getElementById('sidebarUserName').textContent = user.name || 'User';
  document.getElementById('sidebarUserRole').textContent = role === 'admin' ? 'Administrator' : role === 'owner' ? 'Property Owner' : 'Verified Tenant';

  const nav = document.getElementById('sidebarNav');
  nav.innerHTML = cfg.sections.map(sec => `
    <div class="sidebar-section-label">${escapeHtml(sec.title)}</div>
    ${sec.items.map(item => {
      const bVal = item.badge ? item.badge() : 0;
      const badgeHtml = item.badge && bVal > 0 ? `<span class="nav-badge ${item.badgeCls || ''}">${bVal}</span>` : '';
      return `<button type="button" class="nav-item ${activeViewId === item.view ? 'active' : ''}" data-view="${item.view}" role="tab">
        <i class="${item.icon}"></i><span>${escapeHtml(item.label)}</span>${badgeHtml}
      </button>`;
    }).join('')}
  `).join('');

  nav.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      switchView(btn.dataset.view);
      closeMobileSidebar();
    });
  });

  // Mobile Bottom Nav
  const mob = document.getElementById('mobileBottomNav');
  mob.innerHTML = cfg.mobileBottom.map(vId => {
    const item = findViewMeta(role, vId);
    if (!item) return '';
    const bVal = item.badge ? item.badge() : 0;
    return `<button type="button" class="bottom-nav-btn ${activeViewId === item.view ? 'active' : ''}" data-view="${item.view}">
      <i class="${item.icon}"></i><span>${escapeHtml(item.label)}</span>
      ${item.badge && bVal > 0 ? `<span class="bottom-badge">${bVal}</span>` : ''}
    </button>`;
  }).join('');

  mob.querySelectorAll('.bottom-nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
}

function switchView(viewId) {
  const role = appState.auth?.currentUser?.role || 'owner';
  const meta = findViewMeta(role, viewId);
  if (!meta) return;

  activeViewId = viewId;
  document.querySelectorAll('.view-panel').forEach(p => {
    p.classList.toggle('active', p.id === `view-${viewId}`);
  });
  document.getElementById('topbarTitle').textContent = meta.title;
  document.getElementById('topbarSubtitle').textContent = meta.sub;

  // Dynamic contextual primary action in topbar
  const cta = document.getElementById('topbarPrimaryAction');
  if (cta) {
    if (viewId === 'owner-overview' || viewId === 'owner-ledger') {
      cta.classList.remove('hidden');
      cta.innerHTML = '<i class="fa-solid fa-plus"></i> <span>New Bill</span>';
      cta.onclick = () => switchView('owner-billing');
    } else if (viewId === 'admin-accounts') {
      cta.classList.remove('hidden');
      cta.innerHTML = '<i class="fa-solid fa-user-plus"></i> <span>Add Tenant</span>';
      cta.onclick = () => openModal('addTenantModal');
    } else if (viewId === 'tenant-home' || viewId === 'tenant-bills') {
      cta.classList.remove('hidden');
      cta.innerHTML = '<i class="fa-solid fa-camera"></i> <span>Log Meter</span>';
      cta.onclick = () => switchView('tenant-meter');
    } else {
      cta.classList.add('hidden');
    }
  }

  buildRoleNavigation(role);
  renderActiveView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderActiveView() {
  switch (activeViewId) {
    case 'admin-overview': renderAdminOverview(); break;
    case 'admin-applications': renderAdminApplications(); break;
    case 'admin-accounts': renderAdminAccounts(); break;
    case 'admin-ledger': renderAdminLedger(); break;
    case 'admin-properties': renderAdminPropertiesView(); break;
    case 'admin-rbac': renderAdminRbacView(); break;
    case 'admin-system': renderAdminSystem(); break;
    case 'owner-overview': renderOwnerOverview(); break;
    case 'owner-billing': prefillBillingForm(); break;
    case 'owner-ledger': renderOwnerLedger(); break;
    case 'owner-deposits': renderOwnerDeposits(); break;
    case 'owner-analytics': renderOwnerAnalytics(); break;
    case 'owner-properties': renderOwnerProperties(); break;
    case 'owner-agreements': renderOwnerAgreements(); break;
    case 'owner-maintenance': renderOwnerMaintenance(); break;
    case 'owner-tenants': renderOwnerTenants(); break;
    case 'owner-settings': renderOwnerSettings(); break;
    case 'tenant-home': renderTenantHome(); break;
    case 'tenant-bills': renderTenantBills(); break;
    case 'tenant-meter': renderTenantMeter(); break;
    case 'tenant-usage': renderTenantUsage(); break;
    case 'tenant-agreement': renderTenantAgreement(); break;
    case 'tenant-maintenance': renderTenantMaintenance(); break;
    case 'tenant-profile': renderTenantProfile(); break;
  }
}

function renderAllViews() {
  updateCurrencyLabels();
  renderNotifications();
  const role = appState.auth?.currentUser?.role;
  if (role) buildRoleNavigation(role);
  renderActiveView();
}

function refreshVisibleCharts() {
  if (activeViewId === 'owner-overview') renderOwnerMiniChart();
  if (activeViewId === 'owner-analytics') renderOwnerAnalytics();
  if (activeViewId === 'tenant-usage') renderTenantUsage();
}

function initRoleWorkspace(role) {
  const cfg = ROLE_CONFIGS[role] || ROLE_CONFIGS.owner;
  activeViewId = cfg.defaultView;
  updateCurrencyLabels();
  buildRoleNavigation(role);
  switchView(cfg.defaultView);
  renderNotifications();
  updateSyncMetaLabels();
}

function closeMobileSidebar() {
  document.getElementById('appSidebar')?.classList.remove('open');
  document.getElementById('sidebarBackdrop')?.classList.remove('open');
}

function setupGlobalBindings() {
  // Theme toggles
  document.getElementById('themeToggleBtn')?.addEventListener('click', toggleTheme);
  document.getElementById('publicThemeToggleBtn')?.addEventListener('click', toggleTheme);

  // Mobile sidebar
  document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
    document.getElementById('appSidebar')?.classList.add('open');
    document.getElementById('sidebarBackdrop')?.classList.add('open');
  });
  document.getElementById('sidebarCloseBtn')?.addEventListener('click', closeMobileSidebar);
  document.getElementById('sidebarBackdrop')?.addEventListener('click', closeMobileSidebar);

  // Cloud sync button in sidebar
  document.getElementById('sidebarSyncBtn')?.addEventListener('click', () => syncAll({ silent: false }));

  // Universal delegated Print handler for every component
  document.addEventListener('click', e => {
    const printBtn = e.target.closest('[data-print-target]');
    if (printBtn) {
      const sel = printBtn.dataset.printTarget;
      const title = printBtn.dataset.printTitle || 'RentPulse Report';
      const wrapTable = printBtn.dataset.printWrapTable === 'true';
      const target = document.querySelector(sel);
      if (!target) return showToast('Nothing available to print.', 'warning');
      if (wrapTable && target.tagName === 'TBODY') {
        const tbl = target.closest('table');
        if (tbl) return printElement(tbl, title);
      }
      printElement(target, title);
      return;
    }
    const closeBtn = e.target.closest('[data-close-modal]');
    if (closeBtn) {
      closeModal(closeBtn.dataset.closeModal);
      return;
    }
    const openBtn = e.target.closest('[data-open-modal]');
    if (openBtn) {
      openModal(openBtn.dataset.openModal);
      return;
    }
    const navBtn = e.target.closest('[data-goto-view]');
    if (navBtn) {
      switchView(navBtn.dataset.gotoView);
      return;
    }
    if (e.target.classList.contains('modal-overlay') && e.target.id !== 'forcePasswordChangeModal') {
      closeModal(e.target.id);
    }
  });

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      if (!appState.auth?.isAuthenticated) return;
      e.preventDefault();
      openQuickSearchModal();
      return;
    }
    if (e.key === 'Escape') {
      closeNotificationDrawer();
      closeMobileSidebar();
      document.querySelectorAll('.modal-overlay.open').forEach(m => {
        if (m.id !== 'forcePasswordChangeModal') closeModal(m.id);
      });
    }
  });

  // Keyboard accessibility for sidebar profile button
  document.getElementById('sidebarProfileBtn')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.currentTarget.click();
    }
  });

  // Global Topbar Print & Quick Search (Ctrl+K)
  document.getElementById('topbarPrintBtn')?.addEventListener('click', printCurrentView);
  document.getElementById('quickSearchBtn')?.addEventListener('click', openQuickSearchModal);
  document.getElementById('quickSearchInput')?.addEventListener('input', renderQuickSearchResults);

  // Network listeners
  window.addEventListener('online', () => { updateNetworkStatus(); syncOfflineQueue(); });
  window.addEventListener('offline', updateNetworkStatus);
  updateNetworkStatus();
}

function openQuickSearchModal() {
  const inp = document.getElementById('quickSearchInput');
  if (inp) inp.value = '';
  renderQuickSearchResults();
  openModal('quickSearchModal');
  setTimeout(() => inp?.focus(), 60);
}

function renderQuickSearchResults() {
  const box = document.getElementById('quickSearchResults');
  if (!box) return;
  const role = appState.auth?.currentUser?.role || 'owner';
  const cfg = ROLE_CONFIGS[role];
  const q = (document.getElementById('quickSearchInput')?.value || '').trim().toLowerCase();

  const items = [];
  if (cfg) {
    cfg.sections.forEach(s => s.items.forEach(it => {
      items.push({ label: it.title, sub: `${s.title} • View`, icon: it.icon, action: () => { closeModal('quickSearchModal'); switchView(it.view); } });
    }));
  }

  // Strictly role-scoped record search
  const bills = role === 'tenant' ? getTenantBills() : (appState.bills || []);
  bills.slice(0, 12).forEach(b => {
    items.push({ label: `${b.billNumber} — ${formatMonthYear(b.month)}`, sub: `${formatMoney(b.totalAmount)} • ${b.status}`, icon: 'fa-solid fa-file-invoice', action: () => { closeModal('quickSearchModal'); openInvoiceModal(b.id); } });
  });

  if (role === 'admin' || role === 'owner') {
    getEffectiveProperties().slice(0, 10).forEach(p => {
      items.push({ label: p.title, sub: `Property • ${formatCurrency(p.baseRent)}/mo`, icon: 'fa-solid fa-building', action: () => { closeModal('quickSearchModal'); viewPropertyDetails(p.id); } });
    });
  }

  const filtered = q ? items.filter(x => x.label.toLowerCase().includes(q) || x.sub.toLowerCase().includes(q)) : items.slice(0, 8);
  box.innerHTML = filtered.length ? filtered.slice(0, 10).map((it, idx) => `
    <button type="button" class="quick-action-btn" data-qs-idx="${idx}" style="width:100%;padding:0.65rem 0.85rem;">
      <i class="${it.icon}"></i>
      <div>
        <div class="fs-sm fw-600">${escapeHtml(it.label)}</div>
        <div class="fs-xs text-muted">${escapeHtml(it.sub)}</div>
      </div>
    </button>
  `).join('') : `<p class="fs-xs text-muted text-center" style="padding:1rem;">No matching pages or records.</p>`;

  box.querySelectorAll('[data-qs-idx]').forEach(btn => {
    btn.addEventListener('click', () => filtered[Number(btn.dataset.qsIdx)]?.action());
  });
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadState();
  updateCurrencyLabels();
  setupGlobalBindings();
  setupSharedFeatures();
  setupAuth();
  setupPublicRole();
  setupAdminRole();
  setupOwnerRole();
  setupTenantRole();
  setupRbacModules();
  registerServiceWorker();
  checkAuthentication();
});
