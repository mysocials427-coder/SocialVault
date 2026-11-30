import { NextResponse, type NextRequest } from 'next/server';
import { Resend } from 'resend';
import { createClient } from '@/lib/supabase/server';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_suspended')
      .eq('id', user.id)
      .single();

    if (!profile || profile.is_suspended || profile.role !== 'admin') {
      return NextResponse.json({ message: 'Forbidden: admin access required.' }, { status: 403 });
    }

    if (!resend) {
      return NextResponse.json(
        { message: 'RESEND_API_KEY is not configured on the server.' },
        { status: 500 }
      );
    }

    const { recipients, subject, message } = await request.json();
    const validEmails = Array.isArray(recipients)
      ? Array.from(
          new Set(
            recipients
              .map((email) => String(email || '').trim().toLowerCase())
              .filter((email) => email.includes('@'))
          )
        )
      : [];

    if (validEmails.length === 0) {
      return NextResponse.json(
        { message: 'No valid client email addresses provided.' },
        { status: 400 }
      );
    }

    const fromAddress = process.env.RESEND_FROM_EMAIL || 'Social Vault <onboarding@resend.dev>';

    await Promise.all(
      validEmails.map((to) =>
        resend.emails.send({
          from: fromAddress,
          to,
          subject: String(subject).trim(),
          text: String(message).trim(),
        })
      )
    );

    return NextResponse.json({
      message: `General email sent to ${validEmails.length} registered client(s).`,
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unexpected server error.';
    return NextResponse.json({ message: detail }, { status: 500 });
  }
}