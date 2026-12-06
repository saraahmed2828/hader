const TYPE_LABELS = {
  Workshop: 'ورشة عمل',
  Lecture: 'محاضرة',
  Meetup: 'لقاء',
};

function formatArabicDate(isoDate) {
  return new Date(isoDate).toLocaleString('ar-EG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getEventIdFromQuery() {
  const params = new URLSearchParams(window.location.search);
  return params.get('id');
}

function showFormAlert(message, type = 'error') {
  const alertEl = document.getElementById('form-alert');
  alertEl.className = `alert alert-${type}`;
  alertEl.textContent = message;
  alertEl.classList.remove('hidden');
}

function hideFormAlert() {
  const alertEl = document.getElementById('form-alert');
  alertEl.classList.add('hidden');
}

let currentEventName = '';

async function loadEventDetails() {
  const pageAlert = document.getElementById('page-alert');
  const eventContent = document.getElementById('event-content');
  const eventId = getEventIdFromQuery();

  if (!eventId) {
    pageAlert.className = 'alert alert-error';
    pageAlert.textContent = 'رابط الفعالية غير صحيح';
    return;
  }

  try {
    const res = await fetch(`/api/events/${encodeURIComponent(eventId)}`);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || 'تعذر تحميل تفاصيل الفعالية');
    }

    const ev = data.event;
    currentEventName = ev.name;

    document.getElementById('event-type').textContent = TYPE_LABELS[ev.type] || ev.type;
    document.getElementById('event-name').textContent = ev.name;
    document.getElementById('event-description').textContent = ev.description;
    document.getElementById('event-date').textContent = formatArabicDate(ev.date);
    document.getElementById('event-location').textContent = ev.location;
    document.getElementById('event-capacity').textContent = `${ev.capacity} مقعد`;

    const seatsEl = document.getElementById('event-seats');
    const submitBtn = document.getElementById('submit-btn');
    const isPast = new Date(ev.date) <= new Date();

    if (isPast) {
      seatsEl.textContent = 'انتهى الموعد';
      seatsEl.className = 'badge badge-warning';
      submitBtn.disabled = true;
      showFormAlert('انتهى موعد هذه الفعالية ولا يمكن التسجيل فيها.', 'error');
    } else if (ev.availableSeats <= 0) {
      seatsEl.textContent = 'مكتمل العدد';
      seatsEl.className = 'badge badge-danger';
      submitBtn.disabled = true;
      showFormAlert('عذرًا، اكتملت الأماكن المتاحة لهذه الفعالية.', 'error');
    } else {
      seatsEl.textContent = `${ev.availableSeats} مكان متاح`;
      seatsEl.className = 'badge badge-success';
    }

    pageAlert.classList.add('hidden');
    eventContent.classList.remove('hidden');
  } catch (err) {
    pageAlert.className = 'alert alert-error';
    pageAlert.textContent = err.message || 'حدث خطأ أثناء تحميل الفعالية';
  }
}

async function handleRegistration(e) {
  e.preventDefault();
  hideFormAlert();

  const eventId = getEventIdFromQuery();
  const submitBtn = document.getElementById('submit-btn');
  const name = document.getElementById('name').value.trim();
  const email = document.getElementById('email').value.trim();
  const mobile = document.getElementById('mobile').value.trim();

  if (!name || !email || !mobile) {
    showFormAlert('يرجى تعبئة جميع الحقول المطلوبة', 'error');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'جاري التسجيل...';

  try {
    const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, mobile }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'تعذر إتمام التسجيل');
    }

    const params = new URLSearchParams({
      code: data.registration.registrationCode,
      name: data.registration.name,
      event: currentEventName,
    });
    window.location.href = `/confirmation.html?${params.toString()}`;
  } catch (err) {
    showFormAlert(err.message || 'حدث خطأ أثناء التسجيل', 'error');
    submitBtn.disabled = false;
    submitBtn.textContent = 'تأكيد التسجيل';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadEventDetails();
  document.getElementById('register-form').addEventListener('submit', handleRegistration);
});
