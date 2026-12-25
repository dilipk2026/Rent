/**
 * RentPulse PRO — Public Role Module
 * 3-Step Online Tenant Registration Wizard & Application Status Tracker
 */

let regStep = 1;
const regFiles = { photo: null, idFront: null, idBack: null };

function setRegWizardStep(step) {
  regStep = Math.max(1, Math.min(3, step));
  document.querySelectorAll('[data-reg-step]').forEach(el => {
    el.classList.toggle('hidden', Number(el.dataset.regStep) !== regStep);
  });
  document.querySelectorAll('[data-step-ind]').forEach(el => {
    const n = Number(el.dataset.stepInd);
    el.classList.toggle('active', n === regStep);
    el.classList.toggle('done', n < regStep);
  });
  document.getElementById('regPrevStepBtn')?.classList.toggle('hidden', regStep === 1);
  document.getElementById('regNextStepBtn')?.classList.toggle('hidden', regStep === 3);
  document.getElementById('submitTenantRegBtn')?.classList.toggle('hidden', regStep !== 3);
  document.getElementById('regErrorBanner')?.classList.add('hidden');
}

function showRegError(msg) {
  const b = document.getElementById('regErrorBanner');
  const t = document.getElementById('regErrorText');
  if (t) t.textContent = msg;
  b?.classList.remove('hidden');
}

function validateRegStep(step) {
  if (step === 1) {
    const name = document.getElementById('regFullName').value.trim();
    const phone = document.getElementById('regPhone').value.replace(/\D/g, '');
    const email = document.getElementById('regEmail').value.trim();
    if (name.length < 2) return 'Please enter your full name.';
    if (phone.length < 10) return 'Please enter a valid 10-digit mobile number.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Please enter a valid email address.';
  }
  if (step === 2) {
    const unit = document.getElementById('regUnitNumber').value.trim();
    const moveIn = document.getElementById('regMoveInDate').value;
    const idNum = document.getElementById('regIdNumber').value.trim();
    if (!unit) return 'Please enter the preferred room or unit.';
    if (!moveIn) return 'Please select your intended move-in date.';
    if (idNum.length < 4) return 'Please enter a valid government ID number.';
  }
  if (step === 3) {
    if (!regFiles.photo) return 'Please upload a portrait photo / selfie.';
    if (!regFiles.idFront) return 'Please upload the front of your ID document.';
    if (!document.getElementById('regConsentCheck').checked) return 'Please accept the verification declaration to continue.';
  }
  return null;
}

function bindRegUploader(dropId, inputId, promptId, previewId, key) {
  const drop = document.getElementById(dropId);
  const inp = document.getElementById(inputId);
  const prompt = document.getElementById(promptId);
  const prev = document.getElementById(previewId);
  if (!drop || !inp) return;

  drop.addEventListener('click', () => inp.click());
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('dragover'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('dragover'));
  drop.addEventListener('drop', async e => {
    e.preventDefault();
    drop.classList.remove('dragover');
    const file = e.dataTransfer?.files?.[0];
    if (file) await handleFile(file);
  });
  inp.addEventListener('change', async () => {
    const file = inp.files?.[0];
    if (file) await handleFile(file);
  });

  async function handleFile(file) {
    if (file.size > 8 * 1024 * 1024) return showRegError('File must be under 8 MB.');
    const dataUrl = file.type.startsWith('image/')
      ? await compressImageFile(file, 900, 0.72)
      : await new Promise(res => { const r = new FileReader(); r.onload = ev => res(ev.target.result); r.readAsDataURL(file); });
    regFiles[key] = { name: file.name, type: file.type, dataUrl };
    if (prev && file.type.startsWith('image/')) {
      prev.src = dataUrl;
      prev.classList.remove('hidden');
      prompt?.classList.add('hidden');
    } else if (prompt) {
      prompt.innerHTML = `<i class="fa-solid fa-file-pdf fs-lg text-success"></i><span class="dropzone-sub mt-1">${escapeHtml(file.name)}</span>`;
    }
    document.getElementById('regErrorBanner')?.classList.add('hidden');
  }
}

function resetRegWizard() {
  document.getElementById('tenantRegistrationForm')?.reset();
  document.getElementById('regUnitNumber').value = appState.room?.title || 'Room 1 (Ground Floor)';
  const d = new Date(); d.setDate(d.getDate() + 3);
  document.getElementById('regMoveInDate').value = d.toISOString().slice(0, 10);
  regFiles.photo = null; regFiles.idFront = null; regFiles.idBack = null;
  [['regPhotoPreview', 'regPhotoPrompt', 'fa-user-circle', 'Upload Selfie'],
   ['regIdFrontPreview', 'regIdFrontPrompt', 'fa-id-card', 'Upload Front'],
   ['regIdBackPreview', 'regIdBackPrompt', 'fa-address-card', 'Upload Back']].forEach(([pId, prId, icon, label]) => {
    document.getElementById(pId)?.classList.add('hidden');
    const pr = document.getElementById(prId);
    if (pr) { pr.classList.remove('hidden'); pr.innerHTML = `<i class="fa-solid ${icon} fs-lg text-role"></i><span class="dropzone-sub mt-1">${label}</span>`; }
  });
  setRegWizardStep(1);
}

function setupPublicRole() {
  document.getElementById('gateOpenRegistrationBtn')?.addEventListener('click', () => {
    resetRegWizard();
    openModal('tenantRegistrationModal');
  });
  document.getElementById('gateOpenStatusBtn')?.addEventListener('click', () => {
    document.getElementById('checkStatusResult').innerHTML = '';
    openModal('checkStatusModal');
  });

  bindRegUploader('regPhotoDropzone', 'regPhotoInput', 'regPhotoPrompt', 'regPhotoPreview', 'photo');
  bindRegUploader('regIdFrontDropzone', 'regIdFrontInput', 'regIdFrontPrompt', 'regIdFrontPreview', 'idFront');
  bindRegUploader('regIdBackDropzone', 'regIdBackInput', 'regIdBackPrompt', 'regIdBackPreview', 'idBack');

  document.getElementById('regPrevStepBtn')?.addEventListener('click', () => setRegWizardStep(regStep - 1));
  document.getElementById('regNextStepBtn')?.addEventListener('click', () => {
    const err = validateRegStep(regStep);
    if (err) return showRegError(err);
    setRegWizardStep(regStep + 1);
  });

  document.getElementById('tenantRegistrationForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const err = validateRegStep(1) || validateRegStep(2) || validateRegStep(3);
    if (err) return showRegError(err);

    const btn = document.getElementById('submitTenantRegBtn');
    const prev = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Submitting...';

    const regId = 'REG-' + Date.now().toString().slice(-6);
    const record = {
      registrationId: regId,
      fullName: document.getElementById('regFullName').value.trim(),
      phone: document.getElementById('regPhone').value.trim(),
      email: document.getElementById('regEmail').value.trim(),
      dob: document.getElementById('regDob').value,
      address: document.getElementById('regAddress').value.trim(),
      emergencyName: document.getElementById('regEmergencyName').value.trim(),
      emergencyPhone: document.getElementById('regEmergencyPhone').value.trim(),
      unitNumber: document.getElementById('regUnitNumber').value.trim(),
      intendedMoveIn: document.getElementById('regMoveInDate').value,
      occupantsCount: document.getElementById('regOccupants').value,
      idProofType: document.getElementById('regIdType').value,
      idProofNumber: document.getElementById('regIdNumber').value.trim(),
      notes: document.getElementById('regNotes').value.trim(),
      photoData: regFiles.photo?.dataUrl || null,
      idFrontData: regFiles.idFront?.dataUrl || null,
      idBackData: regFiles.idBack?.dataUrl || null,
      status: 'pending',
      submittedAt: new Date().toISOString()
    };

    const apiPayload = { action: 'tenant_register', ...record, photographBase64: record.photoData, idProofFrontBase64: record.idFrontData, idProofBackBase64: record.idBackData };
    let finalId = regId;
    let offlineSaved = false;

    try {
      const r = await callApi(apiPayload, 35000);
      if (r?.status === 'success') {
        finalId = r.registrationId || regId;
        record.registrationId = finalId;
      } else {
        throw new Error(r?.message || 'Submission rejected');
      }
    } catch {
      offlineSaved = true;
      queueOfflineAction('tenant_register', `Registration: ${record.fullName}`, apiPayload);
    } finally {
      btn.disabled = false;
      btn.innerHTML = prev;
    }

    appState.registrations = appState.registrations || [];
    appState.registrations.unshift(record);
    addInAppNotification({
      title: 'New Tenant Application',
      message: `${record.fullName} applied for ${record.unitNumber} (${finalId}).`,
      type: 'warning',
      targetRole: 'admin'
    });
    addInAppNotification({
      title: 'New Tenant Application',
      message: `${record.fullName} applied for ${record.unitNumber} (${finalId}).`,
      type: 'warning',
      targetRole: 'owner'
    });
    saveState();

    closeModal('tenantRegistrationModal');
    document.getElementById('regSuccessId').textContent = finalId;
    document.getElementById('regSuccessName').textContent = record.fullName;
    document.getElementById('regSuccessNotice').textContent = offlineSaved
      ? 'Saved offline — your application will automatically sync to Google Sheets when online.'
      : 'Submitted to Google Sheets! You will receive login credentials upon owner/admin approval.';
    openModal('registrationSuccessModal');
  });

  document.getElementById('copyRegIdBtn')?.addEventListener('click', () => {
    copyText(document.getElementById('regSuccessId').textContent, 'Application ID copied!');
  });
  document.getElementById('regSuccessTrackBtn')?.addEventListener('click', () => {
    const id = document.getElementById('regSuccessId').textContent;
    closeModal('registrationSuccessModal');
    document.getElementById('checkStatusQuery').value = id;
    openModal('checkStatusModal');
    checkTenantApplicationStatus(id);
  });

  document.getElementById('checkStatusForm')?.addEventListener('submit', e => {
    e.preventDefault();
    checkTenantApplicationStatus(document.getElementById('checkStatusQuery').value.trim());
  });
}

async function checkTenantApplicationStatus(query) {
  const out = document.getElementById('checkStatusResult');
  if (!query || !out) return;
  out.innerHTML = `<div class="fs-sm text-muted"><i class="fa-solid fa-circle-notch fa-spin"></i> Checking status...</div>`;

  let match = null;
  try {
    const r = await callApi({ action: 'tenant_check_status', query, registrationId: query, phone: query, email: query }, 18000);
    if (r?.status === 'success' && r.registration) match = r.registration;
  } catch {}

  if (!match) {
    const q = query.toLowerCase();
    const digits = query.replace(/\D/g, '');
    match = (appState.registrations || []).find(x =>
      (x.registrationId || '').toLowerCase() === q ||
      (x.email || '').toLowerCase() === q ||
      (digits.length >= 10 && (x.phone || '').replace(/\D/g, '').slice(-10) === digits.slice(-10))
    );
  }

  if (!match) {
    out.innerHTML = `<div class="alert-banner warning">No application found matching "<strong>${escapeHtml(query)}</strong>".</div>`;
    return;
  }

  const st = (match.status || match.registrationStatus || 'pending').toLowerCase();
  const badgeCls = st === 'approved' ? 'badge-success' : st === 'rejected' ? 'badge-danger' : 'badge-warning';
  out.innerHTML = `
    <div class="credential-box mb-3">
      <div class="cred-row"><span>Application ID</span><strong class="mono">${escapeHtml(match.registrationId)}</strong></div>
      <div class="cred-row"><span>Applicant</span><strong>${escapeHtml(match.fullName)}</strong></div>
      <div class="cred-row"><span>Unit</span><span>${escapeHtml(match.unitNumber || '—')}</span></div>
      <div class="cred-row"><span>Status</span><span class="badge ${badgeCls}">${escapeHtml(st.toUpperCase())}</span></div>
      ${match.rejectionReason ? `<div class="alert-banner danger mb-0 mt-2"><strong>Reason:</strong> ${escapeHtml(match.rejectionReason)}</div>` : ''}
    </div>
    <div class="timeline">
      <div class="timeline-step done"><strong>Application Submitted</strong><div class="fs-xs text-muted">${formatDate(match.submittedAt)}</div></div>
      <div class="timeline-step ${st === 'pending' ? 'current' : 'done'}"><strong>KYC Document Verification</strong><div class="fs-xs text-muted">${st === 'pending' ? 'In owner / admin review queue' : 'Completed'}</div></div>
      <div class="timeline-step ${st === 'approved' ? 'done' : st === 'rejected' ? 'rejected' : ''}"><strong>${st === 'rejected' ? 'Application Declined' : 'Decision & Account Activation'}</strong><div class="fs-xs text-muted">${st === 'approved' ? 'Tenant portal credentials provisioned!' : st === 'rejected' ? 'See reason above.' : 'Awaiting decision'}</div></div>
    </div>
  `;
}
