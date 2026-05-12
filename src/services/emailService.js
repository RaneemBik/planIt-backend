const nodemailer = require('nodemailer');

// Create transporter - uses env vars for config
function getTransporter() {
  // Support both Gmail and generic SMTP
  if (process.env.EMAIL_SERVICE === 'gmail') {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS, // App password for Gmail
      },
    });
  }
  // Generic SMTP (Mailtrap, SendGrid, etc.)
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.mailtrap.io',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER || process.env.EMAIL_USER,
      pass: process.env.SMTP_PASS || process.env.EMAIL_PASS,
    },
  });
}

const FROM_NAME = 'PlanIt';
const FROM_EMAIL = process.env.EMAIL_FROM || process.env.EMAIL_USER || 'noreply@planit.app';

// ── Email Verification Code ──────────────────────────────────────────────────
exports.sendVerificationCode = async (to, name, code) => {
  const transporter = getTransporter();
  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0d0d0d;font-family:'Helvetica Neue',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d0d0d;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#161616;border-radius:20px;border:1px solid rgba(201,162,74,0.2);overflow:hidden;max-width:560px;">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#1a1200,#0d0d0d);padding:40px;text-align:center;border-bottom:1px solid rgba(201,162,74,0.15);">
            <div style="font-size:28px;font-weight:700;letter-spacing:6px;color:#C9A24A;text-transform:uppercase;">PlanIt</div>
            <div style="font-size:11px;color:rgba(255,255,255,0.4);letter-spacing:4px;margin-top:4px;text-transform:uppercase;">Event Planning</div>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:40px 48px;">
            <h2 style="color:#ffffff;font-size:24px;font-weight:600;margin:0 0 8px;">Verify Your Email</h2>
            <p style="color:rgba(255,255,255,0.5);font-size:14px;margin:0 0 32px;">Hi ${name}, welcome to PlanIt! Enter the code below to complete your registration.</p>
            
            <!-- Code Box -->
            <div style="background:rgba(201,162,74,0.08);border:2px solid rgba(201,162,74,0.4);border-radius:16px;padding:32px;text-align:center;margin:0 0 32px;">
              <div style="font-size:48px;font-weight:700;letter-spacing:12px;color:#C9A24A;font-family:'Courier New',monospace;">${code}</div>
              <div style="color:rgba(255,255,255,0.4);font-size:12px;margin-top:12px;">This code expires in <strong style="color:#C9A24A;">10 minutes</strong></div>
            </div>

            <div style="background:rgba(255,255,255,0.04);border-radius:12px;padding:16px 20px;margin-bottom:24px;">
              <p style="color:rgba(255,255,255,0.5);font-size:12px;margin:0;">🔒 If you didn't create a PlanIt account, you can safely ignore this email. This code will expire automatically.</p>
            </div>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="padding:24px 48px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
            <p style="color:rgba(255,255,255,0.25);font-size:11px;margin:0;">© ${new Date().getFullYear()} PlanIt. All rights reserved.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await transporter.sendMail({
    from: `"${FROM_NAME}" <${FROM_EMAIL}>`,
    to,
    subject: `${code} — Your PlanIt Verification Code`,
    html,
  });
};

// ── Upgrade Confirmation Email ───────────────────────────────────────────────
exports.sendUpgradeConfirmation = async (to, name, plan, amount, startDate, endDate) => {
  const transporter = getTransporter();
  const planLabel = plan === 'yearly' ? 'Yearly Premium' : plan === 'monthly' ? 'Monthly Premium' : 'Lifetime Premium';
  const billingPeriod = plan === 'yearly' ? 'Billed annually' : plan === 'monthly' ? 'Billed monthly' : 'One-time payment';
  const formattedDate = new Date(startDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const formattedEnd = endDate ? new Date(endDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : null;

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0d0d0d;font-family:'Helvetica Neue',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d0d0d;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#161616;border-radius:20px;border:1px solid rgba(201,162,74,0.2);overflow:hidden;max-width:560px;">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#1a1200,#0d0d0d);padding:40px;text-align:center;border-bottom:1px solid rgba(201,162,74,0.15);">
            <div style="font-size:28px;font-weight:700;letter-spacing:6px;color:#C9A24A;text-transform:uppercase;">PlanIt</div>
            <div style="font-size:11px;color:rgba(255,255,255,0.4);letter-spacing:4px;margin-top:4px;text-transform:uppercase;">Premium Activated</div>
          </td>
        </tr>
        <!-- Hero -->
        <tr>
          <td style="padding:40px 48px 0;text-align:center;">
            <div style="width:72px;height:72px;border-radius:50%;background:linear-gradient(135deg,#10B981,#059669);margin:0 auto 24px;display:flex;align-items:center;justify-content:center;line-height:72px;font-size:32px;">✓</div>
            <h2 style="color:#ffffff;font-size:26px;font-weight:700;margin:0 0 8px;">Welcome to Premium, ${name}!</h2>
            <p style="color:rgba(255,255,255,0.5);font-size:14px;margin:0 0 32px;">Your subscription is now active. Get ready to plan extraordinary events.</p>
          </td>
        </tr>
        <!-- Receipt -->
        <tr>
          <td style="padding:0 48px 32px;">
            <div style="background:rgba(201,162,74,0.06);border:1px solid rgba(201,162,74,0.2);border-radius:16px;padding:24px;">
              <div style="color:rgba(255,255,255,0.4);font-size:11px;letter-spacing:2px;text-transform:uppercase;margin-bottom:16px;">Payment Receipt</div>
              ${[
                ['Plan', planLabel],
                ['Amount Charged', `$${amount}`],
                ['Billing', billingPeriod],
                ['Start Date', formattedDate],
                ...(formattedEnd ? [['Next Renewal', formattedEnd]] : []),
              ].map(([label, value]) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.06);">
                <span style="color:rgba(255,255,255,0.5);font-size:13px;">${label}</span>
                <span style="color:#ffffff;font-size:13px;font-weight:600;">${value}</span>
              </div>`).join('')}
            </div>
          </td>
        </tr>
        <!-- Features -->
        <tr>
          <td style="padding:0 48px 32px;">
            <div style="color:rgba(255,255,255,0.4);font-size:11px;letter-spacing:2px;text-transform:uppercase;margin-bottom:16px;">What You've Unlocked</div>
            ${['Unlimited AI event creation', 'AI budget analysis for all events', 'AI risk detection & smart suggestions', 'AI-generated checklists'].map(f => `
            <div style="display:flex;align-items:center;gap:12px;padding:10px 0;">
              <div style="width:20px;height:20px;border-radius:50%;background:rgba(16,185,129,0.15);border:1px solid rgba(16,185,129,0.3);text-align:center;line-height:20px;font-size:11px;color:#10B981;flex-shrink:0;">✓</div>
              <span style="color:rgba(255,255,255,0.7);font-size:13px;">${f}</span>
            </div>`).join('')}
          </td>
        </tr>
        <!-- Cancel notice -->
        <tr>
          <td style="padding:0 48px 32px;">
            <div style="background:rgba(255,255,255,0.04);border-radius:12px;padding:16px 20px;">
              <p style="color:rgba(255,255,255,0.4);font-size:12px;margin:0;line-height:1.6;">
                <strong style="color:rgba(255,255,255,0.6);">Cancellation Policy:</strong> You can cancel your subscription at any time from your Settings page. 
                Subscriptions can be canceled anytime. <strong style="color:rgba(255,255,255,0.6);">Payments already made are non-refundable.</strong>
              </p>
            </div>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="padding:24px 48px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
            <p style="color:rgba(255,255,255,0.25);font-size:11px;margin:0;">© ${new Date().getFullYear()} PlanIt. All rights reserved.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await transporter.sendMail({
    from: `"${FROM_NAME}" <${FROM_EMAIL}>`,
    to,
    subject: `🎉 Welcome to PlanIt Premium — ${planLabel}`,
    html,
  });
};

// ── Cancellation Email ───────────────────────────────────────────────────────
exports.sendCancellationConfirmation = async (to, name, plan, accessUntil) => {
  const transporter = getTransporter();
  const formatted = new Date(accessUntil).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const html = `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#0d0d0d;font-family:'Helvetica Neue',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d0d0d;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#161616;border-radius:20px;border:1px solid rgba(255,255,255,0.08);overflow:hidden;max-width:560px;">
        <tr>
          <td style="background:linear-gradient(135deg,#1a1200,#0d0d0d);padding:40px;text-align:center;border-bottom:1px solid rgba(255,255,255,0.06);">
            <div style="font-size:28px;font-weight:700;letter-spacing:6px;color:#C9A24A;text-transform:uppercase;">PlanIt</div>
          </td>
        </tr>
        <tr>
          <td style="padding:40px 48px;">
            <h2 style="color:#ffffff;font-size:22px;margin:0 0 12px;">Subscription Cancelled</h2>
            <p style="color:rgba(255,255,255,0.5);font-size:14px;margin:0 0 24px;">Hi ${name}, your <strong style="color:#C9A24A;">${plan}</strong> subscription has been cancelled.</p>
            <div style="background:rgba(201,162,74,0.08);border:1px solid rgba(201,162,74,0.2);border-radius:12px;padding:20px;margin-bottom:24px;">
              <p style="color:#C9A24A;font-size:13px;margin:0;">You'll retain full Premium access until <strong>${formatted}</strong>. After that, your account will revert to the Free plan.</p>
            </div>
            <div style="background:rgba(255,255,255,0.04);border-radius:12px;padding:16px 20px;">
              <p style="color:rgba(255,255,255,0.4);font-size:12px;margin:0;">Payments already made are non-refundable. You can re-subscribe at any time to regain Premium access.</p>
            </div>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 48px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
            <p style="color:rgba(255,255,255,0.25);font-size:11px;margin:0;">© ${new Date().getFullYear()} PlanIt. All rights reserved.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await transporter.sendMail({
    from: `"${FROM_NAME}" <${FROM_EMAIL}>`,
    to,
    subject: `PlanIt Premium Cancelled — Access Until ${formatted}`,
    html,
  });
};

// Safe send (won't throw if email not configured)
exports.safeSend = async (fn, ...args) => {
  try { await fn(...args); }
  catch (err) { console.log('[Email] Not sent (no config or error):', err.message); }
};
