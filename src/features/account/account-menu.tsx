"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LogOut, Map as MapIcon, Settings, User } from "lucide-react";
import { useAccount } from "@/providers/account-provider";
import { cn } from "@/lib/utils";

/** Navbar account button: "Sign in" when signed out, a small menu when signed in. */
export function AccountMenu({ className }: { className?: string }) {
  const { status, user, openSignIn, signOut } = useAccount();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (status !== "signed-in" || !user) {
    return (
      <button
        type="button"
        onClick={() => openSignIn()}
        disabled={status === "loading"}
        className={cn("rounded-md p-2 text-muted-foreground transition-colors hover:text-neon-purple", className)}
        aria-label="Sign in"
      >
        <User className="h-5 w-5" />
      </button>
    );
  }

  // Until a name is picked ("Investigator #123"), show a person icon rather than a digit.
  const initial = /^Investigator #\d+$/.test(user.displayName) ? null : user.displayName.charAt(0).toUpperCase();

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account: ${user.displayName}`}
        className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-vice-sunset font-display text-sm font-black text-white shadow-neon-pink"
      >
        {initial ?? <User className="h-4 w-4" />}
      </button>
      {open && (
        <div role="menu" className="glass-strong absolute right-0 top-11 w-56 rounded-lg p-1.5 text-sm shadow-neon-purple">
          <div className="border-b border-white/10 px-3 py-2">
            <p className="truncate font-semibold">{user.displayName}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
          <MenuLink href="/map" icon={MapIcon} onClick={() => setOpen(false)}>
            My map progress
          </MenuLink>
          <MenuLink href="/account" icon={Settings} onClick={() => setOpen(false)}>
            Account settings
          </MenuLink>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void signOut();
            }}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-muted-foreground hover:bg-white/5 hover:text-foreground"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function MenuLink({
  href,
  icon: Icon,
  onClick,
  children,
}: {
  href: string;
  icon: typeof User;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onClick}
      className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground hover:bg-white/5 hover:text-foreground"
    >
      <Icon className="h-4 w-4" /> {children}
    </Link>
  );
}
