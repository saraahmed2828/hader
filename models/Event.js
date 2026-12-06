const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'اسم الفعالية مطلوب'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'تفاصيل الفعالية مطلوبة'],
      trim: true,
    },
    type: {
      type: String,
      required: [true, 'نوع الفعالية مطلوب'],
      enum: {
        values: ['Workshop', 'Lecture', 'Meetup'],
        message: 'نوع الفعالية يجب أن يكون Workshop أو Lecture أو Meetup',
      },
    },
    date: {
      type: Date,
      required: [true, 'تاريخ الفعالية مطلوب'],
    },
    location: {
      type: String,
      required: [true, 'مكان الفعالية مطلوب'],
      trim: true,
    },
    capacity: {
      type: Number,
      required: [true, 'السعة الكلية للفعالية مطلوبة'],
      min: [1, 'السعة يجب أن تكون أكبر من صفر'],
      validate: {
        validator: Number.isInteger,
        message: 'السعة يجب أن تكون رقمًا صحيحًا',
      },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Event', eventSchema);
