import { NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import { resetStore } from "@/lib/password-reset-store";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: Request) {
  try {
    const { email, code, newPassword } = await req.json();
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const cleanCode = String(code || "").trim();
    const password = String(newPassword || "");

    if (!normalizedEmail || !cleanCode || !password) {
      return NextResponse.json(
        { message: "Email, verification code, and new password are required." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { message: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const entry = resetStore.get(normalizedEmail);
    const now = Date.now();

    if (!entry || entry.used || now > entry.expiresAt) {
      return NextResponse.json(
        { message: "Invalid or expired verification code." },
        { status: 400 }
      );
    }

    const submittedHash = crypto
      .createHash("sha256")
      .update(cleanCode)
      .digest("hex");

    const expectedBuf = Buffer.from(entry.codeHash, "hex");
    const submittedBuf = Buffer.from(submittedHash, "hex");

    const isMatch =
      expectedBuf.length === submittedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, submittedBuf);

    if (!isMatch) {
      return NextResponse.json(
        { message: "Invalid or expired verification code." },
        { status: 400 }
      );
    }

    const { data: usersData, error: listError } =
      await supabaseAdmin.auth.admin.listUsers();

    if (listError) {
      return NextResponse.json(
        { message: "Could not locate account." },
        { status: 500 }
      );
    }

    const matchedUser = usersData.users.find(
      (u) => u.email?.toLowerCase() === normalizedEmail
    );

    if (!matchedUser) {
      return NextResponse.json(
        { message: "Account not found." },
        { status: 404 }
      );
    }

    const { error: updateError } =
      await supabaseAdmin.auth.admin.updateUserById(matchedUser.id, {
        password,
      });

    if (updateError) {
      return NextResponse.json(
        { message: updateError.message || "Could not update password." },
        { status: 500 }
      );
    }

    resetStore.set(normalizedEmail, {
      ...entry,
      used: true,
    });

    return NextResponse.json({
      success: true,
      message: "Password updated successfully.",
    });
  } catch {
    return NextResponse.json(
      { message: "Something went wrong." },
      { status: 500 }
    );
  }
}