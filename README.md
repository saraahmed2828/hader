# منصة حاضر (Hader)

منصة ويب لعرض الفعاليات (ورش العمل، المحاضرات، واللقاءات) وإتاحة التسجيل الإلكتروني للزوار، مع لوحة تحكم محمية للمنظم لإدارة الفعاليات وعرض المسجّلين.

## التقنيات المستخدمة

- **Backend:** Node.js, Express
- **Database:** MongoDB باستخدام Mongoose
- **Frontend:** HTML, CSS, Vanilla JavaScript (واجهة عربية `RTL` متجاوبة مع الموبايل)

## المتطلبات الأساسية

- [Node.js](https://nodejs.org/) (الإصدار 18 أو أحدث)
- قاعدة بيانات MongoDB (محلية أو عبر MongoDB Atlas)

## طريقة التثبيت والتشغيل

1. **تثبيت الاعتماديات:**
   ```bash
   npm install
   ```

2. **إعداد متغيرات البيئة:**
   انسخ ملف `.env.example` إلى ملف جديد باسم `.env` وأدخل القيم المناسبة:
   ```env
   MONGODB_URI=mongodb://localhost:27017/hader
   ADMIN_PASSWORD=your_strong_admin_password
   SESSION_SECRET=your_random_session_secret
   PORT=3000
   NODE_ENV=development
   ```

3. **إضافة 3 فعاليات تجريبية (اختياري):**
   ```bash
   npm run seed
   ```

4. **تشغيل السيرفر:**
   ```bash
   npm start
   ```

5. **فتح الموقع في المتصفح:**
   - الصفحة الرئيسية: `http://localhost:3000`
   - صفحة دخول الأدمن: `http://localhost:3000/admin-login.html`

## صفحات الموقع

1. `/` (`index.html`): عرض الفعاليات القادمة والأماكن المتاحة.
2. `/event.html`: تفاصيل الفعالية ونموذج التسجيل.
3. `/confirmation.html`: تأكيد التسجيل وعرض كود التسجيل.
4. `/admin-login.html`: تسجيل دخول الأدمن.
5. `/admin.html`: لوحة تحكم الأدمن (إضافة، تعديل، حذف الفعاليات، وعرض المسجّلين).
