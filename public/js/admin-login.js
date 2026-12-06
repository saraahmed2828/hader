document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('login-form');
  const alertEl = document.getElementById('login-alert');
  const loginBtn = document.getElementById('login-btn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertEl.classList.add('hidden');

    const password = document.getElementById('password').value;
    if (!password) {
      alertEl.textContent = 'يرجى إدخال كلمة المرور';
      alertEl.classList.remove('hidden');
      return;
    }

    loginBtn.disabled = true;
    loginBtn.textContent = 'جاري التحقق...';

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'كلمة المرور غير صحيحة');
      }

      window.location.href = '/admin.html';
    } catch (err) {
      alertEl.textContent = err.message || 'فشل تسجيل الدخول';
      alertEl.classList.remove('hidden');
      loginBtn.disabled = false;
      loginBtn.textContent = 'دخول';
    }
  });
});
