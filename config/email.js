const nodemailer = require('nodemailer');

const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
};

const sendLeadConfirmationEmail = async (lead) => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.log('Email not configured, skipping email send');
    return false;
  }
  try {
    const transporter = createTransporter();
    const mailOptions = {
      from: `"Excerpt Technologies Pvt Ltd" <${process.env.EMAIL_FROM || process.env.EMAIL_USER}>`,
      to: lead.email,
      subject: '✅ Form Submitted Successfully - Excerpt Technologies',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; background: #f4f6f9; margin: 0; padding: 20px; }
            .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
            .header { background: linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%); padding: 40px 30px; text-align: center; }
            .header h1 { color: #ffffff; margin: 0; font-size: 26px; }
            .header p { color: #bfdbfe; margin: 8px 0 0; font-size: 14px; }
            .body { padding: 40px 30px; }
            .greeting { font-size: 18px; color: #1e293b; font-weight: 600; margin-bottom: 16px; }
            .message { color: #475569; line-height: 1.7; margin-bottom: 24px; }
            .info-card { background: #f0f9ff; border-left: 4px solid #2563eb; border-radius: 8px; padding: 20px; margin: 24px 0; }
            .info-row { display: flex; margin-bottom: 10px; }
            .info-label { font-weight: 600; color: #1e3a5f; min-width: 120px; }
            .info-value { color: #475569; }
            .cta-btn { display: inline-block; background: linear-gradient(135deg, #2563eb, #1e3a5f); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600; margin: 20px 0; }
            .footer { background: #f8fafc; padding: 24px 30px; text-align: center; border-top: 1px solid #e2e8f0; }
            .footer p { color: #94a3b8; font-size: 13px; margin: 4px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🎉 Submission Successful!</h1>
              <p>Excerpt Technologies Pvt Ltd</p>
            </div>
            <div class="body">
              <div class="greeting">Hello ${lead.name},</div>
              <div class="message">
                Thank you for reaching out to us at the Expo! We have successfully received your information and our team will get in touch with you shortly.
              </div>
              <div class="info-card">
                <div class="info-row">
                  <span class="info-label">Name:</span>
                  <span class="info-value">${lead.name}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Phone:</span>
                  <span class="info-value">${lead.phone}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Purpose:</span>
                  <span class="info-value">${lead.purpose}</span>
                </div>
                ${lead.email ? `<div class="info-row"><span class="info-label">Email:</span><span class="info-value">${lead.email}</span></div>` : ''}
              </div>
              <div class="message">
                Our team typically responds within 24-48 hours. In the meantime, feel free to explore our services on our website.
              </div>
              <a href="https://excerptech.com" class="cta-btn">Visit Our Website →</a>
            </div>
            <div class="footer">
              <p><strong>Excerpt Technologies Pvt Ltd</strong></p>
              <p>Your Technology Partner for Growth</p>
              <p><a href="https://excerptech.com" style="color: #2563eb;">excerptech.com</a></p>
            </div>
          </div>
        </body>
        </html>
      `
    };
    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error('Email send error:', error.message);
    return false;
  }
};

const sendHireUsEmail = async (inquiry) => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return false;
  try {
    const transporter = createTransporter();
    await transporter.sendMail({
      from: `"Excerpt Technologies" <${process.env.EMAIL_USER}>`,
      to: inquiry.email,
      subject: '✅ Hire Us Request Received - Excerpt Technologies',
      html: `<p>Dear ${inquiry.name}, we received your inquiry for <strong>${inquiry.software}</strong>. Our team will contact you soon!</p>`
    });
    return true;
  } catch (error) {
    console.error('Hire us email error:', error.message);
    return false;
  }
};

module.exports = { sendLeadConfirmationEmail, sendHireUsEmail };
