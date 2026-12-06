const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { ADMIN_COOKIE_NAME, requireAdmin } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_TYPES = ['Workshop', 'Lecture', 'Meetup'];

function safeCompare(input, expected) {
  const inputHash = crypto.createHash('sha256').update(String(input)).digest();
  const expectedHash = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

function validateEventPayload(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const description = typeof body?.description === 'string' ? body.description.trim() : '';
  const type = typeof body?.type === 'string' ? body.type.trim() : '';
  const location = typeof body?.location === 'string' ? body.location.trim() : '';
  const parsedDate = body?.date ? new Date(body.date) : null;
  const capacity = Number(body?.capacity);

  if (!name) return { error: 'اسم الفعالية مطلوب' };
  if (!description) return { error: 'تفاصيل الفعالية مطلوبة' };
  if (!ALLOWED_TYPES.includes(type)) {
    return { error: 'نوع الفعالية يجب أن يكون Workshop أو Lecture أو Meetup' };
  }
  if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
    return { error: 'تاريخ الفعالية غير صالح' };
  }
  if (!location) return { error: 'مكان الفعالية مطلوب' };
  if (!Number.isInteger(capacity) || capacity <= 0) {
    return { error: 'السعة يجب أن تكون رقمًا صحيحًا أكبر من صفر' };
  }

  return {
    data: {
      name,
      description,
      type,
      date: parsedDate,
      location,
      capacity,
    },
  };
}

// API-04: POST /api/admin/login
router.post('/login', (req, res) => {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword || !process.env.SESSION_SECRET) {
    return res.status(500).json({ message: 'إعدادات الأمان غير مكتملة على الخادم' });
  }

  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password || !safeCompare(password, adminPassword)) {
    return res.status(401).json({ message: 'كلمة المرور غير صحيحة' });
  }

  res.cookie(ADMIN_COOKIE_NAME, 'authenticated', {
    httpOnly: true,
    signed: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000,
  });

  return res.status(200).json({ message: 'Login successful' });
});

// Logout endpoint
router.post('/logout', (req, res) => {
  res.clearCookie(ADMIN_COOKIE_NAME, {
    httpOnly: true,
    signed: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  return res.status(200).json({ message: 'Logged out successfully' });
});

// Protect all admin routes below (BR-05)
router.use(requireAdmin);

// API-05: GET /api/admin/events
router.get('/events', async (req, res) => {
  try {
    const events = await Event.find().sort({ date: 1 }).lean();
    const eventIds = events.map((e) => e._id);
    const counts = eventIds.length
      ? await Registration.aggregate([
          { $match: { eventId: { $in: eventIds } } },
          { $group: { _id: '$eventId', count: { $sum: 1 } } },
        ])
      : [];
    const countsMap = new Map(counts.map((item) => [String(item._id), item.count]));

    const result = events.map((event) => {
      const registeredCount = countsMap.get(String(event._id)) || 0;
      return {
        _id: event._id,
        name: event.name,
        description: event.description,
        type: event.type,
        date: event.date,
        location: event.location,
        capacity: event.capacity,
        registeredCount,
        availableSeats: Math.max(0, event.capacity - registeredCount),
      };
    });

    return res.status(200).json({ events: result });
  } catch (err) {
    return res.status(500).json({ message: 'حدث خطأ أثناء جلب الفعاليات' });
  }
});

// API-06: POST /api/admin/events
router.post('/events', async (req, res) => {
  try {
    const { error, data } = validateEventPayload(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const event = await Event.create(data);
    return res.status(201).json({
      message: 'Event created successfully',
      event: {
        _id: event._id,
        name: event.name,
        description: event.description,
        type: event.type,
        date: event.date,
        location: event.location,
        capacity: event.capacity,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'حدث خطأ أثناء إنشاء الفعالية' });
  }
});

// API-07: PUT /api/admin/events/:id
router.put('/events/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'معرّف الفعالية غير صالح' });
    }

    const existing = await Event.findById(id);
    if (!existing) {
      return res.status(404).json({ message: 'الفعالية غير موجودة' });
    }

    const mergedPayload = {
      name: req.body?.name ?? existing.name,
      description: req.body?.description ?? existing.description,
      type: req.body?.type ?? existing.type,
      date: req.body?.date ?? existing.date,
      location: req.body?.location ?? existing.location,
      capacity: req.body?.capacity ?? existing.capacity,
    };

    const { error, data } = validateEventPayload(mergedPayload);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const registeredCount = await Registration.countDocuments({ eventId: existing._id });
    if (data.capacity < registeredCount) {
      return res.status(400).json({
        message: `لا يمكن تقليل السعة إلى أقل من عدد المسجّلين الحاليين (${registeredCount})`,
      });
    }

    existing.name = data.name;
    existing.description = data.description;
    existing.type = data.type;
    existing.date = data.date;
    existing.location = data.location;
    existing.capacity = data.capacity;
    await existing.save();

    return res.status(200).json({
      message: 'Event updated successfully',
      event: {
        _id: existing._id,
        name: existing.name,
        description: existing.description,
        type: existing.type,
        date: existing.date,
        location: existing.location,
        capacity: existing.capacity,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'حدث خطأ أثناء تعديل الفعالية' });
  }
});

// API-08: DELETE /api/admin/events/:id
router.delete('/events/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'معرّف الفعالية غير صالح' });
    }

    const deleted = await Event.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: 'الفعالية غير موجودة' });
    }

    await Registration.deleteMany({ eventId: deleted._id });

    return res.status(200).json({ message: 'Event deleted successfully' });
  } catch (err) {
    return res.status(500).json({ message: 'حدث خطأ أثناء حذف الفعالية' });
  }
});

// API-09: GET /api/admin/events/:id/registrations
router.get('/events/:id/registrations', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'معرّف الفعالية غير صالح' });
    }

    const eventExists = await Event.exists({ _id: id });
    if (!eventExists) {
      return res.status(404).json({ message: 'الفعالية غير موجودة' });
    }

    const registrations = await Registration.find({ eventId: id })
      .sort({ createdAt: -1 })
      .select('_id name email mobile registrationCode createdAt')
      .lean();

    return res.status(200).json({
      eventId: id,
      registrations,
    });
  } catch (err) {
    return res.status(500).json({ message: 'حدث خطأ أثناء جلب المسجّلين' });
  }
});

module.exports = router;
