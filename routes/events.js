const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');

const router = express.Router();

// Per-event mutex to serialize concurrent registration requests safely
const eventLocks = new Map();

function withEventLock(eventId, task) {
  const prev = eventLocks.get(eventId) || Promise.resolve();
  const next = prev.then(task, task);
  eventLocks.set(eventId, next);
  next.finally(() => {
    if (eventLocks.get(eventId) === next) {
      eventLocks.delete(eventId);
    }
  });
  return next;
}

function generateRegistrationCode() {
  return `HDR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidMobile(mobile) {
  const digits = mobile.replace(/[\s\-()+]/g, '');
  return /^\d{8,15}$/.test(digits);
}

async function getRegistrationCountsMap(eventIds) {
  if (!eventIds.length) return new Map();
  const counts = await Registration.aggregate([
    { $match: { eventId: { $in: eventIds } } },
    { $group: { _id: '$eventId', count: { $sum: 1 } } },
  ]);
  return new Map(counts.map((item) => [String(item._id), item.count]));
}

// API-01: GET /api/events - Upcoming events
router.get('/', async (req, res) => {
  try {
    const now = new Date();
    const events = await Event.find({ date: { $gt: now } })
      .sort({ date: 1 })
      .lean();

    const countsMap = await getRegistrationCountsMap(events.map((e) => e._id));

    const result = events.map((event) => {
      const registeredCount = countsMap.get(String(event._id)) || 0;
      return {
        _id: event._id,
        name: event.name,
        type: event.type,
        date: event.date,
        location: event.location,
        capacity: event.capacity,
        availableSeats: Math.max(0, event.capacity - registeredCount),
      };
    });

    return res.status(200).json({ events: result });
  } catch (err) {
    return res.status(500).json({ message: 'حدث خطأ أثناء جلب الفعاليات' });
  }
});

// API-02: GET /api/events/:id - Event details
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'معرّف الفعالية غير صالح' });
    }

    const event = await Event.findById(id).lean();
    if (!event) {
      return res.status(404).json({ message: 'الفعالية غير موجودة' });
    }

    const registeredCount = await Registration.countDocuments({ eventId: event._id });

    return res.status(200).json({
      event: {
        _id: event._id,
        name: event.name,
        description: event.description,
        type: event.type,
        date: event.date,
        location: event.location,
        capacity: event.capacity,
        availableSeats: Math.max(0, event.capacity - registeredCount),
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'حدث خطأ أثناء جلب تفاصيل الفعالية' });
  }
});

// API-03: POST /api/events/:id/register - Register for an event
router.post('/:id/register', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'معرّف الفعالية غير صالح' });
    }

    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const rawMobile = typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';

    // BR-04: Server-side input validation
    if (!rawName || rawName.length < 2) {
      return res.status(400).json({ message: 'الاسم مطلوب ويجب أن يكون حرفين على الأقل' });
    }
    if (!rawEmail || !isValidEmail(rawEmail)) {
      return res.status(400).json({ message: 'يرجى إدخال بريد إلكتروني صحيح' });
    }
    if (!rawMobile || !isValidMobile(rawMobile)) {
      return res.status(400).json({ message: 'يرجى إدخال رقم هاتف صحيح' });
    }

    const outcome = await withEventLock(id, async () => {
      const event = await Event.findById(id).lean();
      if (!event) {
        return { status: 404, body: { message: 'الفعالية غير موجودة' } };
      }

      // BR-03: Reject registration if event date is in the past
      if (new Date(event.date) <= new Date()) {
        return { status: 422, body: { message: 'عذرًا، انتهى موعد هذه الفعالية ولا يمكن التسجيل فيها' } };
      }

      // BR-02: Prevent duplicate email for the same event
      const existing = await Registration.exists({ eventId: event._id, email: rawEmail });
      if (existing) {
        return { status: 409, body: { message: 'هذا البريد الإلكتروني مسجّل بالفعل في هذه الفعالية' } };
      }

      // BR-01: Prevent registration when capacity is full
      const registeredCount = await Registration.countDocuments({ eventId: event._id });
      if (registeredCount >= event.capacity) {
        return { status: 409, body: { message: 'عذرًا، اكتملت الأماكن المتاحة لهذه الفعالية' } };
      }

      // Create registration with unique code
      let created = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const registrationCode = generateRegistrationCode();
          created = await Registration.create({
            eventId: event._id,
            name: rawName,
            email: rawEmail,
            mobile: rawMobile,
            registrationCode,
          });
          break;
        } catch (createErr) {
          if (createErr.code === 11000) {
            if (createErr.keyPattern && createErr.keyPattern.registrationCode) {
              continue;
            }
            return { status: 409, body: { message: 'هذا البريد الإلكتروني مسجّل بالفعل في هذه الفعالية' } };
          }
          throw createErr;
        }
      }

      if (!created) {
        return { status: 500, body: { message: 'تعذر توليد كود التسجيل، يرجى المحاولة مرة أخرى' } };
      }

      return {
        status: 201,
        body: {
          message: 'Registration successful',
          registration: {
            registrationCode: created.registrationCode,
            eventId: String(created.eventId),
            name: created.name,
          },
        },
      };
    });

    return res.status(outcome.status).json(outcome.body);
  } catch (err) {
    return res.status(500).json({ message: 'حدث خطأ أثناء تنفيذ التسجيل' });
  }
});

module.exports = router;
