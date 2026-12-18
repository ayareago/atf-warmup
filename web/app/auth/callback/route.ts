// Lands here from Google sign-in and from the password-reset email.
// Swaps the one-time code for a session, then sends the user on.
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/lists";
  // Only same-site paths, so the link can't bounce people to another website.
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/lists";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }
  return NextResponse.redirect(`${origin}/login?error=link`);
}
