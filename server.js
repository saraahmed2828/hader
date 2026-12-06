require('dotenv').config();
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');

const eventsRouter = require('./routes/events');
const adminRouter = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.MONGODB_URI) {
  console.error('خطأ: المتغير MONGODB_URI غير مضبوط في ملف البيئة');
  process.exit(1);
}

if (!process.env.SESSION_SECRET) {
  console.error('خطأ: المتغير SESSION_SECRET غير مضبوط في ملف البيئة');
  process.exit(1);
}

app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser(process.env.SESSION_SECRET));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/events', eventsRouter);
app.use('/api/admin', adminRouter);

// Handle unknown API routes cleanly
app.use('/api', (req, res) => {
  res.status(404).json({ message: 'المسار غير موجود' });
});

async function startServer() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('تم الاتصال بقاعدة بيانات MongoDB بنجاح');

    app.listen(PORT, () => {
      console.log(`خادم منصة حاضر يعمل على المنفذ ${PORT}`);
    });
  } catch (err) {
    console.error('فشل الاتصال بقاعدة البيانات:', err.message);
    process.exit(1);
  }
}

startServer();
