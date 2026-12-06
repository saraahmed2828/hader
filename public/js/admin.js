const TYPE_LABELS = {
  Workshop: 'ورشة عمل',
  Lecture: 'محاضرة',
  Meetup: 'لقاء',
};

let adminEvents = [];

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text == null ? '' : String(text);
  return div.innerHTML;
}

function formatArabicDate(isoDate) {
  return new Date(isoDate).toLocaleString('ar-EG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function toDatetimeLocalValue(isoDate) {
  const date = new Date(isoDate);
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

function showAdminAlert(message, type = 'success') {
  const alertEl = document.getElementById('admin-alert');
  alertEl.className = `alert alert-${type}`;
  alertEl.textContent = message;
  alertEl.classList.remove('hidden');
}

function hideAdminAlert() {
  document.getElementById('admin-alert').classList.add('hidden');
}

function resetForm() {
  document.getElementById('editing-event-id').value = '';
  document.getElementById('event-form').reset();
  document.getElementById('form-title').textContent = 'إضافة فعالية جديدة';
  document.getElementById('save-event-btn').textContent = 'حفظ الفعالية';
  document.getElementById('cancel-edit-btn').classList.add('hidden');
}

function startEditEvent(eventId) {
  const ev = adminEvents.find((item) => item._id === eventId);
  if (!ev) return;

  document.getElementById('editing-event-id').value = ev._id;
  document.getElementById('ev-name').value = ev.name;
  document.getElementById('ev-type').value = ev.type;
  document.getElementById('ev-date').value = toDatetimeLocalValue(ev.date);
  document.getElementById('ev-location').value = ev.location;
  document.getElementById('ev-capacity').value = ev.capacity;
  document.getElementById('ev-description').value = ev.description || '';

  document.getElementById('form-title').textContent = `تعديل الفعالية: ${ev.name}`;
  document.getElementById('save-event-btn').textContent = 'حفظ التعديلات';
  document.getElementById('cancel-edit-btn').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function adminFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    window.location.href = '/admin-login.html';
    throw new Error('غير مصرح');
  }

  return res;
}

async function loadAdminEvents() {
  const container = document.getElementById('events-table-container');

  try {
    const res = await adminFetch('/api/admin/events');
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || 'تعذر تحميل الفعاليات');
    }

    adminEvents = data.events || [];
    if (adminEvents.length === 0) {
      container.innerHTML = '<div class="empty-state">لا توجد فعاليات مضافة حتى الآن.</div>';
      return;
    }

    container.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>الفعالية</th>
            <th>النوع</th>
            <th>التاريخ</th>
            <th>المكان</th>
            <th>المسجّلون / السعة</th>
            <th>الإجراءات</th>
          </tr>
        </thead>
        <tbody>
          ${adminEvents
            .map((ev) => {
              const typeLabel = TYPE_LABELS[ev.type] || ev.type;
              return `
                <tr>
                  <td>${escapeHtml(ev.name)}</td>
                  <td><span class="badge">${escapeHtml(typeLabel)}</span></td>
                  <td>${escapeHtml(formatArabicDate(ev.date))}</td>
                  <td>${escapeHtml(ev.location)}</td>
                  <td>${escapeHtml(ev.registeredCount)} / ${escapeHtml(ev.capacity)}</td>
                  <td>
                    <div class="admin-actions">
                      <button type="button" class="btn btn-outline btn-sm" data-action="registrations" data-id="${escapeHtml(ev._id)}">
                        المسجّلون
                      </button>
                      <button type="button" class="btn btn-outline btn-sm" data-action="edit" data-id="${escapeHtml(ev._id)}">
                        تعديل
                      </button>
                      <button type="button" class="btn btn-danger btn-sm" data-action="delete" data-id="${escapeHtml(ev._id)}">
                        حذف
                      </button>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    `;
  } catch (err) {
    if (err.message !== 'غير مصرح') {
      container.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
    }
  }
}

async function handleSaveEvent(e) {
  e.preventDefault();
  hideAdminAlert();

  const editingId = document.getElementById('editing-event-id').value;
  const payload = {
    name: document.getElementById('ev-name').value.trim(),
    type: document.getElementById('ev-type').value,
    date: new Date(document.getElementById('ev-date').value).toISOString(),
    location: document.getElementById('ev-location').value.trim(),
    capacity: Number(document.getElementById('ev-capacity').value),
    description: document.getElementById('ev-description').value.trim(),
  };

  const url = editingId ? `/api/admin/events/${encodeURIComponent(editingId)}` : '/api/admin/events';
  const method = editingId ? 'PUT' : 'POST';

  try {
    const res = await adminFetch(url, {
      method,
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || 'تعذر حفظ الفعالية');
    }

    showAdminAlert(editingId ? 'تم تحديث الفعالية بنجاح' : 'تمت إضافة الفعالية بنجاح', 'success');
    resetForm();
    await loadAdminEvents();
  } catch (err) {
    if (err.message !== 'غير مصرح') {
      showAdminAlert(err.message, 'error');
    }
  }
}

async function handleDeleteEvent(eventId) {
  const ev = adminEvents.find((item) => item._id === eventId);
  const confirmed = window.confirm(`هل أنت متأكد من حذف الفعالية "${ev ? ev.name : ''}"؟`);
  if (!confirmed) return;

  hideAdminAlert();

  try {
    const res = await adminFetch(`/api/admin/events/${encodeURIComponent(eventId)}`, {
      method: 'DELETE',
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || 'تعذر حذف الفعالية');
    }

    showAdminAlert('تم حذف الفعالية بنجاح', 'success');
    document.getElementById('registrations-section').classList.add('hidden');
    await loadAdminEvents();
  } catch (err) {
    if (err.message !== 'غير مصرح') {
      showAdminAlert(err.message, 'error');
    }
  }
}

async function handleViewRegistrations(eventId) {
  const section = document.getElementById('registrations-section');
  const titleEl = document.getElementById('registrations-title');
  const container = document.getElementById('registrations-container');
  const ev = adminEvents.find((item) => item._id === eventId);

  titleEl.textContent = `المسجّلون في فعالية: ${ev ? ev.name : ''}`;
  container.innerHTML = '<p style="color: var(--muted);">جاري تحميل المسجّلين...</p>';
  section.classList.remove('hidden');

  try {
    const res = await adminFetch(`/api/admin/events/${encodeURIComponent(eventId)}/registrations`);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || 'تعذر تحميل المسجّلين');
    }

    const registrations = data.registrations || [];
    if (registrations.length === 0) {
      container.innerHTML = '<div class="empty-state">لا يوجد مسجّلون في هذه الفعالية حتى الآن.</div>';
      return;
    }

    container.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>الاسم</th>
            <th>البريد الإلكتروني</th>
            <th>رقم الهاتف</th>
            <th>كود التسجيل</th>
            <th>تاريخ التسجيل</th>
          </tr>
        </thead>
        <tbody>
          ${registrations
            .map(
              (reg) => `
              <tr>
                <td>${escapeHtml(reg.name)}</td>
                <td dir="ltr" style="text-align: right;">${escapeHtml(reg.email)}</td>
                <td dir="ltr" style="text-align: right;">${escapeHtml(reg.mobile)}</td>
                <td><span class="badge">${escapeHtml(reg.registrationCode)}</span></td>
                <td>${escapeHtml(formatArabicDate(reg.createdAt))}</td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    `;
    section.scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    if (err.message !== 'غير مصرح') {
      container.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
    }
  }
}

async function handleLogout() {
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      credentials: 'same-origin',
    });
  } finally {
    window.location.href = '/admin-login.html';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadAdminEvents();

  document.getElementById('event-form').addEventListener('submit', handleSaveEvent);
  document.getElementById('cancel-edit-btn').addEventListener('click', resetForm);
  document.getElementById('logout-btn').addEventListener('click', handleLogout);
  document.getElementById('close-registrations-btn').addEventListener('click', () => {
    document.getElementById('registrations-section').classList.add('hidden');
  });

  document.getElementById('events-table-container').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === 'edit') startEditEvent(id);
    if (action === 'delete') handleDeleteEvent(id);
    if (action === 'registrations') handleViewRegistrations(id);
  });
});
