const express = require('express');
const router = express.Router();
const { login, getMe, createUser, getUsers } = require('../controllers/authController');
const {
  submitLead, getLeads, getLead, updateLeadStatus,
  getStats, getAdminStats, getAdminLeads,
  exportExcel, exportPDF, getUpcomingFollowUps
} = require('../controllers/leadController');
const { submitHireUs, getHireUsInquiries } = require('../controllers/hireUsController');
const { protect, adminOnly, teamOnly } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Auth
router.post('/auth/login', login);
router.get('/auth/me', protect, getMe);
router.post('/auth/users', protect, adminOnly, createUser);
router.get('/auth/users', protect, adminOnly, getUsers);

// Public lead submission
router.post('/leads/submit', upload.single('visitingCard'), submitLead);

// Team routes
router.get('/leads', protect, teamOnly, getLeads);
router.get('/leads/stats', protect, teamOnly, getStats);
router.get('/leads/upcoming', protect, teamOnly, getUpcomingFollowUps);
router.get('/leads/export/excel', protect, teamOnly, exportExcel);
router.get('/leads/export/pdf', protect, teamOnly, exportPDF);
router.get('/leads/:id', protect, teamOnly, getLead);
router.put('/leads/:id/status', protect, teamOnly, updateLeadStatus);

// Admin routes
router.get('/admin/leads', protect, adminOnly, getAdminLeads);
router.get('/admin/stats', protect, adminOnly, getAdminStats);
router.get('/admin/export/excel', protect, adminOnly, (req, res) => {
  req.query.adminMode = 'true';
  exportExcel(req, res);
});
router.get('/admin/export/pdf', protect, adminOnly, (req, res) => {
  req.query.adminMode = 'true';
  exportPDF(req, res);
});

// Hire Us (public)
router.post('/hire-us', submitHireUs);
router.get('/hire-us', protect, adminOnly, getHireUsInquiries);

module.exports = router;
