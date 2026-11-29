import { NextResponse } from "next/server";
import crypto from "crypto";
import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";
import { resetStore } from "@/lib/password-reset-store";

const resend = new Resend(process.env.RESEND_API_KEY);

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const DAILY_CODE_LIMIT = 5;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export async function POST(req: Request) {
  try {
    const { email } = await req.json();
    const normalizedEmail = String(email || "").trim().toLowerCase();

    if (!normalizedEmail) {
      return NextResponse.json(
        { exists: false, message: "Please enter an email address." },
        { status: 400 }
      );
    }

    const { data: usersData, error: listError } =
      await supabaseAdmin.auth.admin.listUsers();

    if (listError) {
      return NextResponse.json(
        { message: "Unable to verify account right now." },
        { status: 500 }
      );
    }

    const matchedUser = usersData.users.find(
      (u) => u.email?.toLowerCase() === normalizedEmail
    );

    if (!matchedUser) {
      return NextResponse.json(
        {
          exists: false,
          message: "There's no registered account with this email.",
        },
        { status: 404 }
      );
    }

    const now = Date.now();
    const existing = resetStore.get(normalizedEmail);
    const recentRequests = (existing?.requestTimestamps ?? []).filter(
      (ts) => now - ts < TWENTY_FOUR_HOURS_MS
    );

    if (recentRequests.length >= DAILY_CODE_LIMIT) {
      return NextResponse.json(
        {
          exists: true,
          limitReached: true,
          message:
            "You have reached the daily limit of 5 codes. Please wait 24 hours before requesting another code.",
        },
        { status: 429 }
      );
    }

    const code = crypto.randomInt(100000, 999999).toString();
    const codeHash = crypto.createHash("sha256").update(code).digest("hex");
    const expiresAt = now + 10 * 60 * 1000;

    const { error: emailError } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL!,
      to: [normalizedEmail],
      subject: "Your Social Vault Password Reset Code",
      html: `
        <div style="font-family: sans-serif; line-height: 1.5;">
          <h2>Social Vault Password Reset</h2>
          <p>Use this 6-digit verification code to set a new password:</p>
          <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px;">${code}</p>
          <p>This code expires in 10 minutes.</p>
        </div>
      `,
    });

    if (emailError) {
      return NextResponse.json(
        { message: "Failed to send verification email." },
        { status: 500 }
      );
    }

    resetStore.set(normalizedEmail, {
      codeHash,
      expiresAt,
      used: false,
      requestTimestamps: [...recentRequests, now],
    });

    const remainingCodes = DAILY_CODE_LIMIT - (recentRequests.length + 1);

    return NextResponse.json({
      exists: true,
      remainingCodes,
      message: `Verification code sent to your email (${remainingCodes} left today).`,
    });
  } catch {
    return NextResponse.json(
      { message: "Something went wrong." },
      { status: 500 }
    );
  }
}