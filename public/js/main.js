function formatArabicDate(isoDate) {
  return new Date(isoDate).toLocaleString('ar-EG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text == null ? '' : String(text);
  return div.innerHTML;
}

const TYPE_LABELS = {
  Workshop: 'ورشة عمل',
  Lecture: 'محاضرة',
  Meetup: 'لقاء',
};

async function loadUpcomingEvents() {
  const statusEl = document.getElementById('status-message');
  const containerEl = document.getElementById('events-container');

  try {
    const res = await fetch('/api/events');
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || 'تعذر تحميل الفعاليات');
    }

    const events = data.events || [];
    if (events.length === 0) {
      statusEl.classList.add('hidden');
      containerEl.innerHTML =
        '<div class="empty-state">لا توجد فعاليات قادمة حاليًا. ترقّب فعالياتنا الجديدة قريبًا!</div>';
      return;
    }

    statusEl.classList.add('hidden');
    containerEl.innerHTML = events
      .map((ev) => {
        const typeLabel = TYPE_LABELS[ev.type] || ev.type || 'فعالية';
        const seatsClass = ev.availableSeats > 0 ? 'badge-success' : 'badge-danger';
        const seatsText =
          ev.availableSeats > 0 ? `${ev.availableSeats} مكان متاح` : 'مكتمل العدد';

        return `
          <article class="card">
            <div>
              <span class="badge">${escapeHtml(typeLabel)}</span>
            </div>
            <h3 class="card-title">${escapeHtml(ev.name)}</h3>
            <ul class="meta-list">
              <li class="meta-item">
                <span class="meta-label">التاريخ:</span>
                <span>${escapeHtml(formatArabicDate(ev.date))}</span>
              </li>
              <li class="meta-item">
                <span class="meta-label">المكان:</span>
                <span>${escapeHtml(ev.location)}</span>
              </li>
              <li class="meta-item">
                <span class="meta-label">الأماكن المتاحة:</span>
                <span class="badge ${seatsClass}">${escapeHtml(seatsText)}</span>
              </li>
            </ul>
            <a href="/event.html?id=${encodeURIComponent(ev._id)}" class="btn btn-primary btn-block">
              التفاصيل والتسجيل
            </a>
          </article>
        `;
      })
      .join('');
  } catch (err) {
    statusEl.className = 'alert alert-error';
    statusEl.textContent = err.message || 'حدث خطأ أثناء تحميل الفعاليات';
  }
}

document.addEventListener('DOMContentLoaded', loadUpcomingEvents);
