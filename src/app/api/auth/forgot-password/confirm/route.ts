import { NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: Request) {
  try {
    const { email, code, newPassword, confirmPassword } = await req.json();
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const cleanCode = String(code || "").trim();

    if (!normalizedEmail || !cleanCode || !newPassword || !confirmPassword) {
      return NextResponse.json(
        { message: "All fields are required." },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { message: "New password and confirm password do not match." },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { message: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const codeHash = crypto
      .createHash("sha256")
      .update(cleanCode)
      .digest("hex");

    const { data: record } = await supabaseAdmin
      .from("password_reset_codes")
      .select("*")
      .eq("email", normalizedEmail)
      .eq("code_hash", codeHash)
      .eq("used", false)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!record || new Date(record.expires_at) < new Date()) {
      return NextResponse.json(
        { message: "Invalid or expired verification code." },
        { status: 400 }
      );
    }

    const { data: usersData, error: listError } =
      await supabaseAdmin.auth.admin.listUsers();

    if (listError) {
      return NextResponse.json(
        { message: "Failed to locate user account." },
        { status: 500 }
      );
    }

    const matchedUser = usersData.users.find(
      (u) => u.email?.toLowerCase() === normalizedEmail
    );

    if (!matchedUser) {
      return NextResponse.json(
        { message: "There's no registered account with this email." },
        { status: 404 }
      );
    }

    const { error: updateError } =
      await supabaseAdmin.auth.admin.updateUserById(matchedUser.id, {
        password: newPassword,
      });

    if (updateError) {
      return NextResponse.json(
        { message: updateError.message || "Failed to update password." },
        { status: 500 }
      );
    }

    await supabaseAdmin
      .from("password_reset_codes")
      .update({ used: true })
      .eq("id", record.id);

    return NextResponse.json({
      success: true,
      message: "Password updated successfully. You can now sign in.",
    });
  } catch {
    return NextResponse.json(
      { message: "Something went wrong." },
      { status: 500 }
    );
  }
}