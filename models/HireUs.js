const mongoose = require('mongoose');

const hireUsSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    software: { type: String, required: true },
    preferredDate: { type: Date },
    message: { type: String },
    status: {
      type: String,
      enum: ['new', 'contacted', 'converted', 'rejected'],
      default: 'new'
    }
  },
  { timestamps: true }
);

const HireUs = mongoose.model('HireUs', hireUsSchema);
module.exports = HireUs;
