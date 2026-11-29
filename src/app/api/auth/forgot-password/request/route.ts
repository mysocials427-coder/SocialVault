import { NextResponse } from "next/server";
import crypto from "crypto";
import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";

const resend = new Resend(process.env.RESEND_API_KEY);

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const DAILY_CODE_LIMIT = 5;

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

    // Enforce max 5 code requests per rolling 24-hour window for this email
    const twentyFourHoursAgo = new Date(
      Date.now() - 24 * 60 * 60 * 1000
    ).toISOString();

    const { count: recentCount, error: countError } = await supabaseAdmin
      .from("password_reset_codes")
      .select("id", { count: "exact", head: true })
      .eq("email", normalizedEmail)
      .gte("created_at", twentyFourHoursAgo);

    if (countError) {
      return NextResponse.json(
        { message: "Could not verify daily code limit." },
        { status: 500 }
      );
    }

    if ((recentCount ?? 0) >= DAILY_CODE_LIMIT) {
      return NextResponse.json(
        {
          exists: true,
          limitReached: true,
          message:
            "You have reached the daily limit of 5 email verification codes. Please try again in 24 hours.",
        },
        { status: 429 }
      );
    }

    // Always generate a fresh random 6-digit code per request
    const code = crypto.randomInt(100000, 999999).toString();
    const codeHash = crypto.createHash("sha256").update(code).digest("hex");
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    await supabaseAdmin
      .from("password_reset_codes")
      .update({ used: true })
      .eq("email", normalizedEmail)
      .eq("used", false);

    const { error: insertError } = await supabaseAdmin
      .from("password_reset_codes")
      .insert({
        email: normalizedEmail,
        code_hash: codeHash,
        expires_at: expiresAt,
        used: false,
      });

    if (insertError) {
      return NextResponse.json(
        { message: "Could not generate reset code." },
        { status: 500 }
      );
    }

    const remainingCodes = Math.max(
      0,
      DAILY_CODE_LIMIT - ((recentCount ?? 0) + 1)
    );

    const { error: emailError } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL!,
      to: [normalizedEmail],
      subject: "Your Social Vault Password Reset Code",
      html: `
        <div style="font-family: sans-serif; line-height: 1.5;">
          <h2>Social Vault Password Reset</h2>
          <p>Use this 6-digit verification code to set a new password:</p>
          <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px;">${code}</p>
          <p>This code expires in 10 minutes (${remainingCodes} code request${remainingCodes === 1 ? "" : "s"} remaining today).</p>
        </div>
      `,
    });

    if (emailError) {
      return NextResponse.json(
        { message: "Failed to send verification email." },
        { status: 500 }
      );
    }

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