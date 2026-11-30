import { NextResponse } from 'next/server';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(req: Request) {
  try {
    const { subject, message, clientEmail, clientName } = await req.json();
    const cleanMessage = String(message || '').trim();
    const cleanSubject = String(subject || '').trim() || 'Client Help Center Message';

    if (!cleanMessage) {
      return NextResponse.json(
        { message: 'Please enter a message.' },
        { status: 400 }
      );
    }

    const adminRecipient =
      process.env.ADMIN_SUPPORT_EMAIL || process.env.RESEND_FROM_EMAIL;

    if (!adminRecipient || !process.env.RESEND_FROM_EMAIL) {
      return NextResponse.json(
        { message: 'Support email is not configured on the server.' },
        { status: 500 }
      );
    }

    const { error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL,
      to: [adminRecipient],
      replyTo: clientEmail ? [String(clientEmail)] : undefined,
      subject: `[Social Vault Help Center] ${cleanSubject}`,
      html: `
        <div style="font-family: sans-serif; line-height: 1.5;">
          <h2>New Help Center Message</h2>
          <p><strong>Client Name:</strong> ${String(clientName || 'Client')}</p>
          <p><strong>Client Email:</strong> ${String(clientEmail || 'Not provided')}</p>
          <p><strong>Subject:</strong> ${cleanSubject}</p>
          <hr />
          <p style="white-space: pre-line;">${cleanMessage}</p>
        </div>
      `,
    });

    if (error) {
      return NextResponse.json(
        { message: 'Failed to send message to admin email.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Message sent to admin email.',
    });
  } catch {
    return NextResponse.json(
      { message: 'Something went wrong while sending your message.' },
      { status: 500 }
    );
  }
}