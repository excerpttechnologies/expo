const mongoose = require('mongoose');

const followUpSchema = new mongoose.Schema({
  note: { type: String },
  status: { type: String },
  doneBy: { type: String },
  followUpDate: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

const leadSchema = new mongoose.Schema(
  {
    // Customer submitted data
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    purpose: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    description: { type: String, trim: true },
    visitingCard: {
      filename: String,
      originalName: String,
      path: String,
      mimetype: String,
      size: Number
    },

    // Lead Management
    status: {
      type: String,
      enum: [
        'new',
        'interested',
        'special_interested',
        'followup_1_done',
        'followup_2_done',
        'rejected',
        'non_interested',
        'converted',
        'follow_later'
      ],
      default: 'new'
    },

    // Follow Later Logic
    followLaterDays: { type: Number },
    followLaterDate: { type: Date },
    followLaterNote: { type: String },

    // Follow-up History
    followUps: [followUpSchema],

    // Source tracking
    source: { type: String, default: 'expo_form' },
    expoName: { type: String },
    assignedTo: { type: String },

    // Email/WhatsApp tracking
    emailSent: { type: Boolean, default: false },
    whatsappSent: { type: Boolean, default: false },

    // Notification
    reminderSent: { type: Boolean, default: false }
  },
  {
    timestamps: true
  }
);

// Index for efficient queries
leadSchema.index({ phone: 1 });
leadSchema.index({ status: 1 });
leadSchema.index({ createdAt: -1 });
leadSchema.index({ followLaterDate: 1 });

const Lead = mongoose.model('Lead', leadSchema);
module.exports = Lead;
