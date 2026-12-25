/**
 * RentPulse PRO — Authentication Gateway, Role Session & Password Lifecycle
 */

let selectedGateRole = 'admin';
let clientLoginAttempts = 0;
let lockoutUntil = 0;

const ROLE_GATE_COPY = {
  admin: {
    notice: 'Administrator access: Manage user provisioning, tenant KYC approvals, platform audits, and cloud webhooks.',
    btn: 'Sign in as Administrator',
    placeholder: 'e.g. admin or admin@rentpulse.local'
  },
  owner: {
    notice: 'Property Owner access: Generate OCR sub-meter bills, track collections, manage escrow deposits, and approve applicants.',
    btn: 'Sign in as Property Owner',
    placeholder: 'e.g. dilip or 9876543210'
  },
  tenant: {
    notice: 'Verified Tenant access: View your own invoices, pay via 1-tap UPI, submit meter readings, and track security deposit.',
    btn: 'Sign in as Tenant',
    placeholder: 'e.g. rahul or 9811234567'
  }
};

function setGateRole(role) {
  selectedGateRole = ROLE_GATE_COPY[role] ? role : 'admin';
  document.body.setAttribute('data-role', selectedGateRole);
  document.querySelectorAll('.auth-role-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.role === selectedGateRole);
  });
  const cfg = ROLE_GATE_COPY[selectedGateRole];
  const notice = document.getElementById('gateSecurityNotice');
  const submitLabel = document.getElementById('gateSubmitLabel');
  const input = document.getElementById('gatePhoneInput');
  if (notice) notice.textContent = cfg.notice;
  if (submitLabel) submitLabel.textContent = cfg.btn;
  if (input) input.placeholder = cfg.placeholder;
}

function login(role, profile = {}, rememberMe = true) {
  const normalizedRole = ['admin', 'owner', 'tenant'].includes(role) ? role : 'tenant';
  appState.auth = {
    isAuthenticated: true,
    rememberMe: !!rememberMe,
    sessionToken: profile.sessionToken || 'session_' + Date.now(),
    sessionExpiresAt: Date.now() + 24 * 3600 * 1000,
    currentUser: {
      userId: profile.userId || `usr_${normalizedRole}_${Date.now()}`,
      role: normalizedRole,
      name: profile.name || (normalizedRole === 'admin' ? 'System Administrator' : normalizedRole === 'owner' ? (appState.owner?.name || 'Owner') : (appState.room.tenant?.name || 'Tenant')),
      username: profile.username || normalizedRole,
      phone: profile.phone || '',
      email: profile.email || '',
      ownerId: profile.ownerId || null,
      tenantId: profile.tenantId || null,
      mustChangePassword: !!profile.mustChangePassword
    }
  };
  saveState();
  document.getElementById('loginGateScreen')?.classList.add('hidden');
  document.getElementById('appShell')?.classList.remove('hidden');
  document.body.setAttribute('data-role', normalizedRole);

  if (typeof initRoleWorkspace === 'function') initRoleWorkspace(normalizedRole);
  if (profile.mustChangePassword) openModal('forcePasswordChangeModal');

  if (navigator.onLine && !String(appState.auth.sessionToken).startsWith('offline_session_')) {
    pullFromGoogleSheets({ silent: true });
    startAutoSyncPolling();
  }
  showToast(`Welcome, ${appState.auth.currentUser.name}`, 'success');
}

function logout(message = 'You have been signed out.') {
  if (navigator.onLine && appState.auth?.sessionToken && !String(appState.auth.sessionToken).startsWith('offline_session_')) {
    callApi({ action: 'auth_logout' }, 8000).catch(() => {});
  }
  if (syncPollTimer) { clearInterval(syncPollTimer); syncPollTimer = null; }
  appState.auth = { isAuthenticated: false, currentUser: null, rememberMe: true, sessionToken: null, sessionExpiresAt: null };
  saveState();
  closeAllModals();
  closeNotificationDrawer();
  document.getElementById('appShell')?.classList.add('hidden');
  document.getElementById('loginGateScreen')?.classList.remove('hidden');
  setGateRole(selectedGateRole);
  if (message) showToast(message, 'info');
}

async function checkAuthentication() {
  if (appState.auth?.isAuthenticated && appState.auth?.currentUser) {
    // SECURITY: Enforce session expiration
    const exp = Number(appState.auth.sessionExpiresAt) || 0;
    if (exp > 0 && Date.now() > exp) {
      logout('Your session has expired. Please sign in again.');
      return false;
    }
    const role = appState.auth.currentUser.role;
    document.getElementById('loginGateScreen')?.classList.add('hidden');
    document.getElementById('appShell')?.classList.remove('hidden');
    document.body.setAttribute('data-role', role);
    if (typeof initRoleWorkspace === 'function') initRoleWorkspace(role);
    if (navigator.onLine && !String(appState.auth.sessionToken || '').startsWith('offline_session_')) {
      pullFromGoogleSheets({ silent: true });
      startAutoSyncPolling();
    }
    return true;
  }
  document.getElementById('appShell')?.classList.add('hidden');
  document.getElementById('loginGateScreen')?.classList.remove('hidden');
  setGateRole('admin');
  return false;
}

/* Fixed offline role fallback: preserves exact role (admin / owner / tenant) */
async function tryOfflineFallbackLogin(identifier, pin) {
  const idLower = identifier.toLowerCase().trim();
  const localAcc = findAccountByIdentifier(identifier);
  if (localAcc) {
    if (localAcc.status !== 'active') return { blocked: true, message: 'Account is suspended. Contact administrator.' };
    const hashed = await hashPasscodeClient(pin);
    if (localAcc.passcodeHash === hashed || localAcc.initialPassword === pin) {
      return { ok: true, role: localAcc.role, profile: { ...localAcc, sessionToken: 'offline_session_' + Date.now() } };
    }
  }
  // Built-in default offline access matching backend setup() accounts
  if (idLower === 'admin' && pin === 'admin') {
    return { ok: true, role: 'admin', profile: { userId: 'user-admin-1', name: 'System Administrator', username: 'admin', email: 'admin@rentpulse.local', sessionToken: 'offline_session_' + Date.now() } };
  }
  if ((idLower === 'dilip' || idLower === '9876543210' || idLower === 'owner') && (pin === '1234' || pin === '9876543210')) {
    return { ok: true, role: 'owner', profile: { userId: 'user-owner-1', name: appState.owner?.name || 'Dilip Sharma', username: 'dilip', phone: appState.owner?.phone || '9876543210', email: 'dilip.sharma@example.com', ownerId: 'owner-1', sessionToken: 'offline_session_' + Date.now() } };
  }
  if ((idLower === 'rahul' || idLower === '9811234567' || idLower === 'tenant') && (pin === '1234' || pin === '9811234567')) {
    return { ok: true, role: 'tenant', profile: { userId: 'user-tenant-1', name: appState.room.tenant?.name || 'Rahul Verma', username: 'rahul', phone: appState.room.tenant?.phone || '9811234567', email: 'rahul.verma@example.com', tenantId: 'tenant-1', sessionToken: 'offline_session_' + Date.now() } };
  }
  return { ok: false };
}

function setupAuth() {
  document.querySelectorAll('.auth-role-tab').forEach(btn => {
    btn.addEventListener('click', () => setGateRole(btn.dataset.role));
  });

  document.getElementById('toggleGatePinBtn')?.addEventListener('click', () => {
    const inp = document.getElementById('gatePinInput');
    const ic = document.getElementById('toggleGatePinIcon');
    if (!inp) return;
    const isPwd = inp.type === 'password';
    inp.type = isPwd ? 'text' : 'password';
    if (ic) ic.className = isPwd ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
  });

  const errBanner = document.getElementById('gateErrorBanner');
  const errText = document.getElementById('gateErrorText');
  const showErr = msg => {
    if (errText) errText.textContent = msg;
    errBanner?.classList.remove('hidden');
  };
  const clearErr = () => errBanner?.classList.add('hidden');

  const form = document.getElementById('gateLoginForm');
  const submitBtn = document.getElementById('gateSubmitBtn');

  async function doLogin() {
    clearErr();
    if (Date.now() < lockoutUntil) {
      return showErr(`Too many attempts. Wait ${Math.ceil((lockoutUntil - Date.now()) / 1000)}s.`);
    }
    const identifier = document.getElementById('gatePhoneInput').value.trim();
    const pin = document.getElementById('gatePinInput').value.trim();
    const remember = document.getElementById('gateRememberMe').checked;
    if (!identifier || !pin) return showErr('Enter both username/phone and password.');

    const prevHtml = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Signing in...';

    try {
      let data = null;
      let netFailed = false;
      try {
        data = await callApi({ action: 'auth_login', identifier, password: pin, passcode: pin, pin, rememberMe: remember }, 22000);
      } catch {
        netFailed = true;
      }

      if (netFailed) {
        const offline = await tryOfflineFallbackLogin(identifier, pin);
        if (offline.blocked) return showErr(offline.message);
        if (offline.ok) {
          clientLoginAttempts = 0;
          login(offline.role, offline.profile, remember);
          showToast('Signed in via Offline Mode (cached credentials).', 'info');
          return;
        }
        return showErr('Cannot reach Google Sheets server and no matching offline credentials found.');
      }

      if (data && (data.success || data.status === 'success')) {
        clientLoginAttempts = 0;
        const u = data.user || {};
        login(u.role || selectedGateRole, {
          userId: u.userId,
          name: u.name,
          username: u.username || identifier,
          phone: u.phone || u.identifier || '',
          email: u.email || '',
          ownerId: u.ownerId,
          tenantId: u.tenantId,
          sessionToken: data.sessionToken,
          mustChangePassword: !!u.mustChangePassword
        }, remember);
        return;
      }

      clientLoginAttempts++;
      if (clientLoginAttempts >= 5) {
        lockoutUntil = Date.now() + 30000;
        return showErr('Too many failed attempts. Please wait 30 seconds.');
      }
      showErr(data?.message || 'Invalid credentials. Please verify your username and password.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = prevHtml;
    }
  }

  form?.addEventListener('submit', e => { e.preventDefault(); doLogin(); });
  document.getElementById('gateRetryBtn')?.addEventListener('click', doLogin);

  // Logout triggers
  document.getElementById('sidebarLogoutBtn')?.addEventListener('click', e => { e.stopPropagation(); logout(); });
  document.getElementById('modalLogoutBtn')?.addEventListener('click', () => logout());

  // Profile modal trigger
  document.getElementById('sidebarProfileBtn')?.addEventListener('click', () => {
    const u = appState.auth?.currentUser;
    if (!u) return;
    document.getElementById('authProfileBody').innerHTML = `
      <div class="credential-box">
        <div class="cred-row"><span>Role</span><span class="badge badge-${u.role}">${escapeHtml(u.role.toUpperCase())}</span></div>
        <div class="cred-row"><span>Full Name</span><strong>${escapeHtml(u.name)}</strong></div>
        <div class="cred-row"><span>Username</span><span class="mono">${escapeHtml(u.username || '—')}</span></div>
        <div class="cred-row"><span>Phone</span><span class="mono">${escapeHtml(u.phone || '—')}</span></div>
        <div class="cred-row"><span>Email</span><span>${escapeHtml(u.email || '—')}</span></div>
        <div class="cred-row"><span>Session Mode</span><span class="badge ${String(appState.auth.sessionToken).startsWith('offline_') ? 'badge-warning' : 'badge-success'}">${String(appState.auth.sessionToken).startsWith('offline_') ? 'Offline' : 'Cloud Verified'}</span></div>
      </div>
    `;
    openModal('authProfileModal');
  });

  // Forgot Password
  document.getElementById('gateForgotPasswordLink')?.addEventListener('click', () => {
    document.getElementById('forgotStep1').classList.remove('hidden');
    document.getElementById('forgotStep2').classList.add('hidden');
    document.getElementById('forgotMsgBox').classList.add('hidden');
    openModal('forgotPasswordModal');
  });

  document.getElementById('forgotRequestForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const id = document.getElementById('forgotIdentifierInput').value.trim();
    const box = document.getElementById('forgotMsgBox');
    try {
      const r = await callApi({ action: 'auth_forgot_password', identifier: id });
      box.textContent = r?.message || 'Reset token sent if the account exists.';
      box.className = `alert-banner ${r?.status === 'success' ? 'success' : 'warning'}`;
      if (r?.status === 'success') {
        setTimeout(() => {
          document.getElementById('forgotStep1').classList.add('hidden');
          document.getElementById('forgotStep2').classList.remove('hidden');
        }, 700);
      }
    } catch {
      box.textContent = 'Server unreachable. Contact administrator for a password reset.';
      box.className = 'alert-banner danger';
    }
  });

  document.getElementById('forgotNewPwdInput')?.addEventListener('input', e => {
    const v = e.target.value;
    let score = 0;
    if (v.length >= 6) score += 35;
    if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score += 25;
    if (/\d/.test(v)) score += 20;
    if (/[^A-Za-z0-9]/.test(v)) score += 20;
    const bar = document.getElementById('forgotPwdStrengthBar');
    if (bar) {
      bar.style.width = `${score}%`;
      bar.style.background = score >= 75 ? 'var(--success)' : score >= 45 ? 'var(--warning)' : 'var(--danger)';
    }
  });

  document.getElementById('forgotResetForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const token = document.getElementById('forgotTokenInput').value.trim();
    const newPassword = document.getElementById('forgotNewPwdInput').value;
    try {
      const r = await callApi({ action: 'auth_reset_password', token, newPassword });
      if (r?.status === 'success') {
        closeModal('forgotPasswordModal');
        showToast('Password updated! You can now sign in.', 'success');
      } else {
        showToast(r?.message || 'Invalid or expired reset token.', 'error');
      }
    } catch (err) {
      showToast(`Reset failed: ${err.message}`, 'error');
    }
  });

  // Force Password Change
  document.getElementById('forcePasswordChangeForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const p1 = document.getElementById('forceNewPwd').value;
    const p2 = document.getElementById('forceConfirmPwd').value;
    if (p1 !== p2) return showToast('Passwords do not match.', 'warning');
    if (p1.length < 6) return showToast('Use at least 6 characters.', 'warning');
    try {
      await callApi({ action: 'auth_change_password', newPassword: p1 });
    } catch {}
    appState.auth.currentUser.mustChangePassword = false;
    saveState();
    closeModal('forcePasswordChangeModal');
    showToast('Password updated successfully.', 'success');
  });
}
