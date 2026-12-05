import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null | undefined;

export function supabaseReady() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  return url.startsWith("https://") && key.length > 20;
}

export function supabaseBrowser() {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  client =
    url.startsWith("https://") && key.length > 20
      ? createClient(url, key, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            flowType: "pkce",
          },
        })
      : null;
  return client;
}

export type ShopUser = {
  id: string;
  email: string;
  name: string;
  avatar: string;
};

export function shopUser(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
}): ShopUser {
  const meta = user.user_metadata ?? {};
  const name = String(meta.full_name || meta.name || user.email || "Hesap");
  const avatar = String(meta.avatar_url || meta.picture || "");
  return { id: user.id, email: user.email ?? "", name, avatar };
}

export async function signInWithGoogle() {
  const supabase = supabaseBrowser();
  if (!supabase) return "Giriş ayarı eksik. Supabase adresi ve anon anahtarı gerekli.";
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: window.location.origin + window.location.pathname,
    },
  });
  if (error) return "Google girişi açılamadı. Sağlayıcı ve yönlendirme adresini kontrol edin.";
  return "";
}

export async function signOutShop() {
  const supabase = supabaseBrowser();
  if (!supabase) return;
  await supabase.auth.signOut();
}
