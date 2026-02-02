import { Resend } from 'resend';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

const FROM_EMAIL = process.env.FROM_EMAIL || 'noreply@akwaabagigs.com';
const APP_NAME = 'Akwaaba Gigs';

interface RejectionEmailParams {
  recipientEmail: string;
  recipientName: string;
  type: 'application' | 'gig_poster' | 'gig_seeker';
  rejectionReason: string;
  rejectionResolution?: string;
  jobTitle?: string;
}

export async function sendRejectionEmail(params: RejectionEmailParams): Promise<boolean> {
  const { recipientEmail, recipientName, type, rejectionReason, rejectionResolution, jobTitle } = params;

  if (!resend) {
    console.log('[Email] Resend not configured - RESEND_API_KEY not set');
    console.log('[Email] Would send rejection email to:', recipientEmail);
    console.log('[Email] Type:', type);
    console.log('[Email] Reason:', rejectionReason);
    return false;
  }

  let subject: string;
  let heading: string;
  let intro: string;

  switch (type) {
    case 'application':
      subject = `Update on Your Application${jobTitle ? ` for ${jobTitle}` : ''} - ${APP_NAME}`;
      heading = 'Application Status Update';
      intro = `We have reviewed your application${jobTitle ? ` for the "${jobTitle}" position` : ''} and unfortunately, we are unable to approve it at this time.`;
      break;
    case 'gig_poster':
      subject = `Business Account Verification Update - ${APP_NAME}`;
      heading = 'Account Verification Update';
      intro = 'We have reviewed your business account verification request and unfortunately, we are unable to verify your account at this time.';
      break;
    case 'gig_seeker':
      subject = `Account Verification Update - ${APP_NAME}`;
      heading = 'Account Verification Update';
      intro = 'We have reviewed your account verification request and unfortunately, we are unable to verify your account at this time.';
      break;
  }

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
    <h1 style="color: #fff; margin: 0; font-size: 24px;">${APP_NAME}</h1>
  </div>
  
  <div style="background: #fff; padding: 30px; border: 1px solid #e5e5e5; border-top: none;">
    <h2 style="color: #1a1a2e; margin-top: 0;">${heading}</h2>
    
    <p>Dear ${recipientName},</p>
    
    <p>${intro}</p>
    
    <div style="background: #fef2f2; border-left: 4px solid #dc2626; padding: 15px; margin: 20px 0; border-radius: 0 8px 8px 0;">
      <strong style="color: #dc2626;">Reason for Rejection:</strong>
      <p style="margin: 10px 0 0 0; color: #7f1d1d;">${rejectionReason}</p>
    </div>
    
    ${rejectionResolution ? `
    <div style="background: #f0fdf4; border-left: 4px solid #16a34a; padding: 15px; margin: 20px 0; border-radius: 0 8px 8px 0;">
      <strong style="color: #16a34a;">How to Resolve This:</strong>
      <p style="margin: 10px 0 0 0; color: #166534;">${rejectionResolution}</p>
    </div>
    ` : ''}
    
    <p>If you have any questions or believe this was a mistake, please don't hesitate to reach out to our support team.</p>
    
    <p style="margin-top: 30px;">
      Best regards,<br>
      <strong>The ${APP_NAME} Team</strong>
    </p>
  </div>
  
  <div style="background: #f5f5f5; padding: 20px; border-radius: 0 0 10px 10px; text-align: center; font-size: 12px; color: #666;">
    <p style="margin: 0;">This email was sent by ${APP_NAME}.</p>
    <p style="margin: 5px 0 0 0;">Connecting real people to real gigs in Ghana.</p>
  </div>
</body>
</html>
  `;

  const textContent = `
${heading}

Dear ${recipientName},

${intro}

REASON FOR REJECTION:
${rejectionReason}

${rejectionResolution ? `HOW TO RESOLVE THIS:
${rejectionResolution}

` : ''}If you have any questions or believe this was a mistake, please don't hesitate to reach out to our support team.

Best regards,
The ${APP_NAME} Team

---
This email was sent by ${APP_NAME}.
Connecting real people to real gigs in Ghana.
  `;

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: recipientEmail,
      subject: subject,
      html: htmlContent,
      text: textContent,
    });

    if (error) {
      console.error('[Email] Failed to send rejection email:', error);
      return false;
    }

    console.log('[Email] Rejection email sent successfully:', data?.id);
    return true;
  } catch (error) {
    console.error('[Email] Error sending rejection email:', error);
    return false;
  }
}

interface ApprovalEmailParams {
  recipientEmail: string;
  recipientName: string;
  type: 'application' | 'gig_poster' | 'gig_seeker';
  jobTitle?: string;
}

export async function sendApprovalEmail(params: ApprovalEmailParams): Promise<boolean> {
  const { recipientEmail, recipientName, type, jobTitle } = params;

  if (!resend) {
    console.log('[Email] Resend not configured - RESEND_API_KEY not set');
    console.log('[Email] Would send approval email to:', recipientEmail);
    return false;
  }

  let subject: string;
  let heading: string;
  let intro: string;
  let nextSteps: string;

  switch (type) {
    case 'application':
      subject = `Congratulations! Your Application${jobTitle ? ` for ${jobTitle}` : ''} Has Been Approved - ${APP_NAME}`;
      heading = 'Application Approved!';
      intro = `Great news! Your application${jobTitle ? ` for the "${jobTitle}" position` : ''} has been approved.`;
      nextSteps = 'The gig poster will contact you soon with more details about the next steps.';
      break;
    case 'gig_poster':
      subject = `Your Business Account Has Been Verified - ${APP_NAME}`;
      heading = 'Account Verified!';
      intro = 'Congratulations! Your business account has been verified.';
      nextSteps = 'You can now post gigs and connect with verified gig seekers on our platform.';
      break;
    case 'gig_seeker':
      subject = `Your Account Has Been Verified - ${APP_NAME}`;
      heading = 'Account Verified!';
      intro = 'Congratulations! Your account has been verified.';
      nextSteps = 'You can now apply for gigs and communicate with verified gig posters on our platform.';
      break;
  }

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
    <h1 style="color: #fff; margin: 0; font-size: 24px;">${APP_NAME}</h1>
  </div>
  
  <div style="background: #fff; padding: 30px; border: 1px solid #e5e5e5; border-top: none;">
    <h2 style="color: #16a34a; margin-top: 0;">${heading}</h2>
    
    <p>Dear ${recipientName},</p>
    
    <p>${intro}</p>
    
    <div style="background: #f0fdf4; border-left: 4px solid #16a34a; padding: 15px; margin: 20px 0; border-radius: 0 8px 8px 0;">
      <strong style="color: #16a34a;">What's Next:</strong>
      <p style="margin: 10px 0 0 0; color: #166534;">${nextSteps}</p>
    </div>
    
    <p style="margin-top: 30px;">
      Best regards,<br>
      <strong>The ${APP_NAME} Team</strong>
    </p>
  </div>
  
  <div style="background: #f5f5f5; padding: 20px; border-radius: 0 0 10px 10px; text-align: center; font-size: 12px; color: #666;">
    <p style="margin: 0;">This email was sent by ${APP_NAME}.</p>
    <p style="margin: 5px 0 0 0;">Connecting real people to real gigs in Ghana.</p>
  </div>
</body>
</html>
  `;

  const textContent = `
${heading}

Dear ${recipientName},

${intro}

WHAT'S NEXT:
${nextSteps}

Best regards,
The ${APP_NAME} Team

---
This email was sent by ${APP_NAME}.
Connecting real people to real gigs in Ghana.
  `;

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: recipientEmail,
      subject: subject,
      html: htmlContent,
      text: textContent,
    });

    if (error) {
      console.error('[Email] Failed to send approval email:', error);
      return false;
    }

    console.log('[Email] Approval email sent successfully:', data?.id);
    return true;
  } catch (error) {
    console.error('[Email] Error sending approval email:', error);
    return false;
  }
}
