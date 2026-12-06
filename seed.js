require('dotenv').config();
const mongoose = require('mongoose');
const Event = require('./models/Event');

function daysFromNow(days, hour = 18) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date;
}

const sampleEvents = [
  {
    name: 'ورشة عمل تطوير تطبيقات الويب الحديثة',
    description:
      'ورشة عملية مكثفة لبناء تطبيقات ويب متكاملة باستخدام Node.js وExpress وMongoDB، مع تطبيق عملي على قواعد العمل والأمان.',
    type: 'Workshop',
    date: daysFromNow(10, 17),
    location: 'القاهرة - مركز الإبداع التكنولوجي',
    capacity: 30,
  },
  {
    name: 'محاضرة: أساسيات تصميم واجهات المستخدم العربية',
    description:
      'محاضرة تفاعلية تستعرض أفضل الممارسات في تصميم الواجهات العربية (RTL) وتحسين تجربة المستخدم على الهواتف المحمولة.',
    type: 'Lecture',
    date: daysFromNow(18, 19),
    location: 'الجيزة - قاعة النيل الثقافية',
    capacity: 60,
  },
  {
    name: 'لقاء مطوري البرمجيات المفتوحة المصدر',
    description:
      'لقاء شهري يجمع المطورين والمهتمين بالتقنية لتبادل الخبرات، استعراض المشاريع الجديدة، وبناء شبكة علاقات مهنية.',
    type: 'Meetup',
    date: daysFromNow(25, 18),
    location: 'الإسكندرية - مكتبة الإسكندرية',
    capacity: 45,
  },
];

async function seed() {
  if (!process.env.MONGODB_URI) {
    console.error('خطأ: المتغير MONGODB_URI غير مضبوط في ملف البيئة');
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('تم الاتصال بقاعدة البيانات لإضافة الفعاليات التجريبية...');

    const created = await Event.insertMany(sampleEvents);
    console.log(`تمت إضافة ${created.length} فعاليات تجريبية بنجاح:`);
    created.forEach((ev) => {
      console.log(`- ${ev.name} (${ev.type})`);
    });
  } catch (err) {
    console.error('حدث خطأ أثناء تشغيل الـ seed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
