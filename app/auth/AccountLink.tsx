"use client";
// The site-wide account link. Reads the session cookie in the browser, so pages stay static.
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function AccountLink() {
  const [signedIn, setSignedIn] = useState(false);
  const path = usePathname();
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    supabaseBrowser()
      .auth.getSession()
      .then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);
  if (path.startsWith("/auth/sign-in")) return null;
  return (
    <a href={signedIn ? "/ideas" : "/auth/sign-in"} className="underline decoration-line underline-offset-4">
      {signedIn ? "Your ideas" : "Sign in"}
    </a>
  );
}
