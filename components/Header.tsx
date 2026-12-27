"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { SITE, type Locale } from "@/lib/site-config";
import type { Dictionary } from "@/lib/i18n/types";
import { LanguageSelector } from "./LanguageSelector";
import { ThemeToggle } from "./ThemeToggle";
import { NotificationBell } from "./NotificationBell";
import { Button } from "./ui/Button";

export function Header({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setUsername(null);
      return;
    }
    createClient()
      .from("public_profiles")
      .select("username")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setUsername(data?.username ?? null));
  }, [user]);

  const signOut = () => {
    // GET signs out server-side (clearing cookies) and redirects home.
    window.location.assign(`/auth/signout`);
    router.refresh();
  };

  const navLinks = [
    { href: "/", label: dict.nav.home },
    { href: "/kids", label: dict.nav.kids },
    { href: "/poems", label: dict.nav.poems },
    { href: "/series", label: dict.nav.series },
    { href: "/feed", label: dict.nav.explore },
    { href: "/download", label: dict.nav.download },
  ];
  const linkClass =
    "rounded-lg px-3 py-2 text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800";

  const authControls = user ? (
    <>
      <NotificationBell lang={locale} dict={dict} />
      <span className="min-w-0 break-all text-sm text-neutral-600 dark:text-neutral-300">
        {username ?? user.email}
      </span>
      <Button variant="ghost" onClick={signOut}>
        {dict.nav.signout}
      </Button>
    </>
  ) : (
    <>
      <Link href="/login" className={`${linkClass} text-sm`} onClick={() => setMenuOpen(false)}>
        {dict.nav.login}
      </Link>
      <Link href="/signup" onClick={() => setMenuOpen(false)}>
        <Button>{dict.nav.signup}</Button>
      </Link>
    </>
  );

  return (
    <header className="w-full min-w-0 border-b border-neutral-200 bg-white/80 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/80">
      {/* Mobile fix (Dec 27, 2026): this nav used to be one non-wrapping flex
          row (logo + 5 links + language + theme + log in + sign up), wider
          than any phone — it pushed the whole page sideways (horizontal
          scroll, hero card cut off). Below xl the links/controls now live
          in a hamburger panel; the desktop row is unchanged at xl+. */}
      <nav className="mx-auto flex w-full min-w-0 max-w-6xl items-center gap-3 px-4 py-3">
        <Link href="/" className="flex min-w-0 shrink items-baseline gap-2 font-bold">
          <span className="truncate text-xl text-emerald-800 dark:text-emerald-400">{SITE.name}</span>
          <span className="shrink-0 text-lg text-neutral-500">{SITE.nameUrdu}</span>
        </Link>

        <div className="hidden items-center gap-1 text-sm xl:flex">
          {navLinks.map((l) => (
            <Link key={l.href} href={l.href} className={linkClass}>
              {l.label}
            </Link>
          ))}
        </div>

        <div className="ms-auto hidden items-center gap-2 xl:flex">
          <LanguageSelector />
          <ThemeToggle />
          {authControls}
        </div>

        <button
          type="button"
          className="ms-auto shrink-0 rounded-lg border border-neutral-300 p-2.5 text-neutral-700 xl:hidden dark:border-neutral-700 dark:text-neutral-200"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="nazmhub-mobile-menu"
          onClick={() => setMenuOpen((v) => !v)}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            {menuOpen ? (
              <path d="M6 6l12 12M18 6L6 18" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </nav>

      {menuOpen && (
        <div id="nazmhub-mobile-menu" className="w-full min-w-0 border-t border-neutral-200 px-4 py-3 xl:hidden dark:border-neutral-800">
          <div className="mx-auto grid w-full min-w-0 max-w-6xl gap-1 text-base">
            {navLinks.map((l) => (
              <Link key={l.href} href={l.href} className={`${linkClass} break-words`} onClick={() => setMenuOpen(false)}>
                {l.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-neutral-200 pt-3 dark:border-neutral-800">
              <LanguageSelector />
              <ThemeToggle />
              {authControls}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
