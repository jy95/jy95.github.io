import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import { supabaseEnv } from "./env";

import type { NextRequest } from "next/server";
// Inspired by https://github.com/vercel/next.js/blob/canary/examples/with-supabase/lib/supabase/proxy.ts

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    supabaseEnv.url,
    supabaseEnv.key,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          supabaseResponse = NextResponse.next({
            request,
          });
          for (const { name, value, options } of cookiesToSet) {
            supabaseResponse.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // IMPORTANT : On rafraîchit la session si elle existe.
  // getClaims() ou getUser() permettent de maintenir le cookie à jour.
  await supabase.auth.getClaims();

  return supabaseResponse;
}
