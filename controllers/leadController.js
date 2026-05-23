const Lead = require('../models/Lead');
const { sendLeadConfirmationEmail } = require('../config/email');
const { sendWhatsAppMessage } = require('../config/whatsapp');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

// @desc    Submit expo lead form (public)
const submitLead = async (req, res) => {
  try {
    const { name, phone, purpose, email, description } = req.body;
    if (!name || !phone || !purpose) {
      return res.status(400).json({ success: false, message: 'Name, phone, and purpose are required' });
    }

    const leadData = { name, phone, purpose };
    if (email) leadData.email = email;
    if (description) leadData.description = description;

    if (req.file) {
      leadData.visitingCard = {
        filename: req.file.filename,
        originalName: req.file.originalname,
        path: `/uploads/${req.file.filename}`,
        mimetype: req.file.mimetype,
        size: req.file.size
      };
    }

    const lead = await Lead.create(leadData);

    // Send emails/WhatsApp asynchronously
    if (email) {
      sendLeadConfirmationEmail(lead).then((sent) => {
        if (sent) Lead.findByIdAndUpdate(lead._id, { emailSent: true }).exec();
      });
    }
    sendWhatsAppMessage(phone, lead).then((result) => {
      if (result.success) Lead.findByIdAndUpdate(lead._id, { whatsappSent: true }).exec();
    });

    res.status(201).json({ success: true, message: 'Form submitted successfully!', lead: { id: lead._id, name: lead.name } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all leads (team)
const getLeads = async (req, res) => {
  try {
    const { status, search, dateFrom, dateTo, page = 1, limit = 20 } = req.query;
    const query = {};
    if (status && status !== 'all') query.status = status;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { purpose: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    if (dateFrom || dateTo) {
      query.createdAt = {};
      if (dateFrom) query.createdAt.$gte = new Date(dateFrom);
      if (dateTo) {
        const endDate = new Date(dateTo);
        endDate.setHours(23, 59, 59, 999);
        query.createdAt.$lte = endDate;
      }
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [leads, total] = await Promise.all([
      Lead.find(query).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)),
      Lead.countDocuments(query)
    ]);

    res.json({ success: true, leads, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single lead
const getLead = async (req, res) => {
  try {
    const lead = await Lead.findById(req.params.id);
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });
    res.json({ success: true, lead });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update lead status
const updateLeadStatus = async (req, res) => {
  try {
    const { status, followLaterDays, followLaterNote, note } = req.body;
    const lead = await Lead.findById(req.params.id);
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });

    const prevStatus = lead.status;
    lead.status = status;

    if (status === 'follow_later' && followLaterDays) {
      lead.followLaterDays = parseInt(followLaterDays);
      const followDate = new Date();
      followDate.setDate(followDate.getDate() + parseInt(followLaterDays));
      lead.followLaterDate = followDate;
      lead.followLaterNote = followLaterNote || '';
      lead.reminderSent = false;
    }

    // Log follow-up history
    lead.followUps.push({
      note: note || `Status changed from ${prevStatus} to ${status}`,
      status,
      doneBy: req.user ? req.user.name : 'System',
      followUpDate: status === 'follow_later' ? lead.followLaterDate : new Date()
    });

    await lead.save();
    res.json({ success: true, message: 'Status updated successfully', lead });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get dashboard stats
const getStats = async (req, res) => {
  try {
    const stats = await Lead.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    const result = {
      total: 0, new: 0, interested: 0, special_interested: 0,
      followup_1_done: 0, followup_2_done: 0, rejected: 0,
      non_interested: 0, converted: 0, follow_later: 0
    };
    stats.forEach(s => {
      result[s._id] = s.count;
      result.total += s.count;
    });

    // Upcoming follow-ups
    const today = new Date();
    const upcoming = await Lead.countDocuments({
      status: 'follow_later',
      followLaterDate: { $lte: new Date(today.getTime() + 2 * 24 * 60 * 60 * 1000) },
      reminderSent: false
    });
    result.upcomingFollowUps = upcoming;

    res.json({ success: true, stats: result });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Admin stats - only shortlisted leads
const getAdminStats = async (req, res) => {
  try {
    const stats = await Lead.aggregate([
      { $match: { status: { $in: ['interested', 'special_interested', 'converted'] } } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    const result = { interested: 0, special_interested: 0, converted: 0, total: 0 };
    stats.forEach(s => { result[s._id] = s.count; result.total += s.count; });

    const allStats = await Lead.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
    const fullResult = { ...result, rejected: 0, follow_later: 0, new: 0, grand_total: 0 };
    allStats.forEach(s => { fullResult[s._id] = s.count; fullResult.grand_total += s.count; });

    res.json({ success: true, stats: fullResult });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Admin get shortlisted leads only (name, email, phone)
const getAdminLeads = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const allowedStatuses = ['interested', 'special_interested', 'converted'];
    const query = { status: status && allowedStatuses.includes(status) ? status : { $in: allowedStatuses } };
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [leads, total] = await Promise.all([
      Lead.find(query).select('name email phone status createdAt').sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)),
      Lead.countDocuments(query)
    ]);
    res.json({ success: true, leads, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Export leads to Excel
const exportExcel = async (req, res) => {
  try {
    const { status, adminMode } = req.query;
    let query = {};
    if (adminMode === 'true') {
      query.status = { $in: ['interested', 'special_interested', 'converted'] };
    } else if (status && status !== 'all') {
      query.status = status;
    }

    const fields = adminMode === 'true'
      ? 'name email phone status createdAt'
      : 'name phone purpose email description status followLaterDate createdAt';

    const leads = await Lead.find(query).select(fields).sort({ createdAt: -1 });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Excerpt Technologies';
    const sheet = workbook.addWorksheet('Leads', {
      pageSetup: { paperSize: 9, orientation: 'landscape' }
    });

    const headerStyle = {
      font: { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: { bottom: { style: 'thin', color: { argb: 'FFFFFFFF' } } }
    };

    if (adminMode === 'true') {
      sheet.columns = [
        { header: 'Name', key: 'name', width: 25 },
        { header: 'Email', key: 'email', width: 30 },
        { header: 'Phone', key: 'phone', width: 18 },
        { header: 'Status', key: 'status', width: 20 },
        { header: 'Date', key: 'createdAt', width: 20 }
      ];
    } else {
      sheet.columns = [
        { header: '#', key: 'sno', width: 6 },
        { header: 'Name', key: 'name', width: 25 },
        { header: 'Phone', key: 'phone', width: 18 },
        { header: 'Purpose', key: 'purpose', width: 25 },
        { header: 'Email', key: 'email', width: 30 },
        { header: 'Status', key: 'status', width: 20 },
        { header: 'Follow Later Date', key: 'followLaterDate', width: 20 },
        { header: 'Submitted On', key: 'createdAt', width: 22 }
      ];
    }

    sheet.getRow(1).eachCell(cell => Object.assign(cell, headerStyle));
    sheet.getRow(1).height = 28;

    leads.forEach((lead, i) => {
      const row = {
        sno: i + 1,
        name: lead.name,
        email: lead.email || '-',
        phone: lead.phone,
        purpose: lead.purpose || '-',
        status: lead.status,
        followLaterDate: lead.followLaterDate ? new Date(lead.followLaterDate).toLocaleDateString() : '-',
        createdAt: new Date(lead.createdAt).toLocaleString()
      };
      const addedRow = sheet.addRow(row);
      if (i % 2 === 0) {
        addedRow.eachCell(cell => {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F9FF' } };
        });
      }
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=leads-${Date.now()}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Export leads to PDF
const exportPDF = async (req, res) => {
  try {
    const { status, adminMode } = req.query;
    let query = {};
    if (adminMode === 'true') {
      query.status = { $in: ['interested', 'special_interested', 'converted'] };
    } else if (status && status !== 'all') {
      query.status = status;
    }

    const fields = adminMode === 'true' ? 'name email phone status createdAt' : 'name phone purpose email status createdAt';
    const leads = await Lead.find(query).select(fields).sort({ createdAt: -1 }).limit(500);

    const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=leads-${Date.now()}.pdf`);
    doc.pipe(res);

    // Header
    doc.rect(0, 0, doc.page.width, 70).fill('#2563eb');
    doc.fillColor('#ffffff').fontSize(20).font('Helvetica-Bold').text('Excerpt Technologies Pvt Ltd', 40, 15, { align: 'center' });
    doc.fontSize(11).font('Helvetica').text(`Lead Export Report — ${new Date().toLocaleDateString()}`, 40, 42, { align: 'center' });

    doc.moveDown(3);
    doc.fillColor('#1e293b').fontSize(10).font('Helvetica-Bold');

    const headers = adminMode === 'true'
      ? ['#', 'Name', 'Email', 'Phone', 'Status', 'Date']
      : ['#', 'Name', 'Phone', 'Purpose', 'Email', 'Status', 'Date'];

    const colWidths = adminMode === 'true' ? [30, 130, 170, 100, 100, 100] : [30, 110, 90, 130, 140, 90, 90];
    let x = 40;
    let y = 90;

    // Header row
    doc.rect(x, y, colWidths.reduce((a, b) => a + b, 0), 22).fill('#1e3a5f');
    doc.fillColor('#ffffff').fontSize(9).font('Helvetica-Bold');
    headers.forEach((h, i) => {
      doc.text(h, x + (i > 0 ? colWidths.slice(0, i).reduce((a, b) => a + b, 0) : 0) + 4, y + 6, { width: colWidths[i] - 8 });
    });
    y += 22;

    doc.fillColor('#1e293b').fontSize(8).font('Helvetica');
    leads.forEach((lead, idx) => {
      if (y > doc.page.height - 60) {
        doc.addPage({ layout: 'landscape', size: 'A4', margin: 40 });
        y = 40;
      }
      const bg = idx % 2 === 0 ? '#f0f9ff' : '#ffffff';
      const rowH = 20;
      const totalW = colWidths.reduce((a, b) => a + b, 0);
      doc.rect(40, y, totalW, rowH).fill(bg);
      const row = adminMode === 'true'
        ? [idx + 1, lead.name, lead.email || '-', lead.phone, lead.status, new Date(lead.createdAt).toLocaleDateString()]
        : [idx + 1, lead.name, lead.phone, lead.purpose || '-', lead.email || '-', lead.status, new Date(lead.createdAt).toLocaleDateString()];
      let cx = 40;
      row.forEach((cell, i) => {
        doc.fillColor('#1e293b').text(String(cell).substring(0, 30), cx + 4, y + 5, { width: colWidths[i] - 8, ellipsis: true });
        cx += colWidths[i];
      });
      y += rowH;
    });

    doc.end();
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Check upcoming follow-ups
const getUpcomingFollowUps = async (req, res) => {
  try {
    const today = new Date();
    const twoDaysLater = new Date(today.getTime() + 2 * 24 * 60 * 60 * 1000);
    const leads = await Lead.find({
      status: 'follow_later',
      followLaterDate: { $lte: twoDaysLater, $gte: today }
    }).select('name phone purpose followLaterDate followLaterNote');
    res.json({ success: true, leads, count: leads.length });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  submitLead, getLeads, getLead, updateLeadStatus,
  getStats, getAdminStats, getAdminLeads,
  exportExcel, exportPDF, getUpcomingFollowUps
};
