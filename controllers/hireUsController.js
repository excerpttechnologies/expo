const HireUs = require('../models/HireUs');
const { sendHireUsEmail } = require('../config/email');

const submitHireUs = async (req, res) => {
  try {
    const { name, email, software, preferredDate, message } = req.body;
    if (!name || !email || !software) {
      return res.status(400).json({ success: false, message: 'Name, email, and software are required' });
    }
    const inquiry = await HireUs.create({ name, email, software, preferredDate, message });
    sendHireUsEmail(inquiry);
    res.status(201).json({ success: true, message: 'Inquiry submitted successfully!' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getHireUsInquiries = async (req, res) => {
  try {
    const inquiries = await HireUs.find({}).sort({ createdAt: -1 });
    res.json({ success: true, inquiries });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { submitHireUs, getHireUsInquiries };
