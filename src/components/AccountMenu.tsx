"use client";

import { useEffect, useState } from "react";
import { shopUser, signInWithGoogle, signOutShop, supabaseBrowser, type ShopUser } from "@/lib/supabase";

export function AccountMenu({ onUser }: { onUser: (user: ShopUser | null) => void }) {
  const [user, setUser] = useState<ShopUser | null>(null);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = supabaseBrowser();
    if (!supabase) {
      onUser(null);
      return;
    }
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      const next = data.session?.user ? shopUser(data.session.user) : null;
      setUser(next);
      onUser(next);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user ? shopUser(session.user) : null;
      setUser(next);
      onUser(next);
      if (!next) setOpen(false);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [onUser]);

  async function signIn() {
    setBusy(true);
    setNote("");
    const message = await signInWithGoogle();
    if (message) setNote(message);
    setBusy(false);
  }

  if (!user) {
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => void signIn()}
          disabled={busy}
          aria-label="Google"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-3 text-sm font-semibold ring-1 ring-[#e4d9cc] disabled:opacity-50 sm:px-4 sm:text-base"
        >
          <GoogleMark />
          Google
        </button>
        {note ? (
          <p role="alert" className="absolute right-0 z-30 mt-2 w-64 rounded-2xl bg-white px-3 py-2 text-sm leading-5 text-[#7a3b2e] shadow-lg ring-1 ring-[#e4d9cc]">
            {note}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 max-w-[12rem] items-center gap-2 rounded-full bg-white px-2 text-sm font-semibold ring-1 ring-[#e4d9cc] sm:max-w-[16rem] sm:px-3 sm:text-base"
      >
        {user.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatar} alt="" className="h-8 w-8 rounded-full object-cover" />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#8a5a3b] text-sm text-white">
            {user.name.slice(0, 1).toLocaleUpperCase("tr")}
          </span>
        )}
        <span className="truncate">{user.name}</span>
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 z-30 mt-2 w-64 rounded-2xl bg-white p-3 shadow-lg ring-1 ring-[#e4d9cc]">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          {user.email ? <p className="truncate text-sm text-[#5c534c]">{user.email}</p> : null}
          <button
            type="button"
            role="menuitem"
            onClick={() => void signOutShop()}
            className="mt-3 min-h-11 w-full rounded-full bg-[#241c16] text-sm font-semibold text-white"
          >
            Çıkış
          </button>
        </div>
      ) : null}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7C21.7 18.8 23 15.8 23 12.3z" />
      <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-5.9-2.2-6.9-5.1H1.3v3h3.8A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.1 14.3A7.2 7.2 0 0 1 4.7 12c0-.8.1-1.6.4-2.3v-3H1.3A12 12 0 0 0 0 12c0 1.9.5 3.8 1.3 5.3l3.8-3z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.3 6.7l3.8 3C6.1 7 8.8 4.8 12 4.8z" />
    </svg>
  );
}
