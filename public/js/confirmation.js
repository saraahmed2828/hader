document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const name = params.get('name');
  const eventName = params.get('event');

  if (!code) {
    window.location.href = '/';
    return;
  }

  document.getElementById('participant-name').textContent = name || 'مشاركنا العزيز';
  document.getElementById('registration-code').textContent = code;

  if (eventName) {
    document.getElementById('event-title-note').textContent = `الفعالية: ${eventName}`;
  }
});
