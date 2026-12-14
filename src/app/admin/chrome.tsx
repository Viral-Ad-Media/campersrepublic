"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

type Sub = { href: string; label: string; adminOnly?: boolean };
type Item = { href: string; label: string; icon: keyof typeof ICONS; match: string[]; subs: Sub[]; adminOnly?: boolean };

const MENU: Item[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard", match: ["/admin"], subs: [{ href: "/admin", label: "Home" }] },
  {
    href: "/admin/posts", label: "Posts", icon: "posts", match: ["/admin/posts", "/admin/categories", "/admin/tags"],
    subs: [
      { href: "/admin/posts", label: "All Posts" },
      { href: "/admin/posts/new", label: "Add New Post" },
      { href: "/admin/categories", label: "Categories" },
      { href: "/admin/tags", label: "Tags" },
    ],
  },
  {
    href: "/admin/media", label: "Media", icon: "media", match: ["/admin/media"],
    subs: [
      { href: "/admin/media", label: "Library" },
      { href: "/admin/media/new", label: "Add New Media File" },
    ],
  },
  {
    href: "/admin/pages", label: "Pages", icon: "pages", match: ["/admin/pages"],
    subs: [
      { href: "/admin/pages", label: "All Pages" },
      { href: "/admin/pages/new", label: "Add New Page" },
    ],
  },
  {
    href: "/admin/products", label: "Affiliate Products", icon: "products", match: ["/admin/products"],
    subs: [
      { href: "/admin/products", label: "All Products" },
      { href: "/admin/products/new", label: "Add New Product" },
    ],
  },
  {
    href: "/admin/seo", label: "Rank Math SEO", icon: "seo", match: ["/admin/seo"],
    subs: [
      { href: "/admin/seo", label: "SEO Analyzer" },
      { href: "/admin/seo/settings", label: "Settings", adminOnly: true },
    ],
  },
  {
    href: "/admin/users", label: "Users", icon: "users", match: ["/admin/users", "/admin/profile"],
    subs: [
      { href: "/admin/users", label: "All Users", adminOnly: true },
      { href: "/admin/users/new", label: "Add New User", adminOnly: true },
      { href: "/admin/profile", label: "Profile" },
    ],
  },
  {
    href: "/admin/settings", label: "Settings", icon: "settings", match: ["/admin/settings"], adminOnly: true,
    subs: [
      { href: "/admin/settings", label: "General" },
      { href: "/admin/settings/reading", label: "Reading" },
    ],
  },
];

const ICONS = {
  dashboard: "M10 3a8 8 0 0 0-8 8c0 2.2.9 4.2 2.3 5.7h11.4A8 8 0 0 0 10 3Zm0 2a1 1 0 1 1 0 2 1 1 0 0 1 0-2ZM5 10a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm10 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm-1.3-3.7 1 1-3.6 4.1a1.6 1.6 0 1 1-1-1l3.6-4.1Z",
  posts: "M11.5 2 18 8.5l-1.4 1.4-1-1-3.3 3.3.7 3.4-1.4 1.4-3.2-3.2L4 17.2 2.8 16l3.4-3.4L3 9.4 4.4 8l3.4.7 3.3-3.3-1-1L11.5 2Z",
  media: "M3 4h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm1 2v7l3.5-3.5L10 12l3-3 3 3V6H4Zm3 .5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z",
  pages: "M5 2h7l4 4v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Zm6 1.5V7h3.5L11 3.5ZM6 9v1h8V9H6Zm0 3v1h8v-1H6Zm0 3v1h5v-1H6Z",
  products: "M2 3h2.2l.6 2H18l-2 7H6.6l.4 1.5H16V15H5.9L3.4 4.5H2V3Zm5 13.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm8 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z",
  seo: "M3 16h14v2H3v-2Zm1-6h3v5H4v-5Zm4.5-4h3v9h-3V6Zm4.5-3h3v12h-3V3Z",
  users: "M7 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm6.5 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM1 16c0-3 2.7-5 6-5s6 2 6 5v1H1v-1Zm13 1v-1c0-1.6-.6-3-1.7-4 .4-.1.8-.1 1.2-.1 2.8 0 4.5 1.6 4.5 4v1.1h-4Z",
  settings: "M3 5h8.2a2.5 2.5 0 0 1 4.6 0H17v2h-1.2a2.5 2.5 0 0 1-4.6 0H3V5Zm0 8h1.2a2.5 2.5 0 0 1 4.6 0H17v2H8.8a2.5 2.5 0 0 1-4.6 0H3v-2Z",
};

function Icon({ name, className = "h-5 w-5" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className={className} fill="currentColor">
      <path d={ICONS[name]} />
    </svg>
  );
}

function activeItem(path: string) {
  let best: Item | null = null;
  let len = -1;
  for (const item of MENU) {
    for (const m of item.match) {
      const hit = m === "/admin" ? path === "/admin" : path === m || path.startsWith(`${m}/`);
      if (hit && m.length > len) {
        best = item;
        len = m.length;
      }
    }
  }
  return best;
}

function activeSub(path: string, item: Item) {
  // Longest exact-or-prefix match, so /admin/posts/12 highlights "All Posts".
  const subs = [...item.subs].sort((a, b) => b.href.length - a.href.length);
  return subs.find((s) => path === s.href) ?? subs.find((s) => s.href !== "/admin" && path.startsWith(`${s.href}/`) && !path.endsWith("/new"));
}

export function AdminChrome({
  children,
  user,
  siteTitle,
  logout,
}: {
  children: React.ReactNode;
  user: { name: string; email: string; role: string };
  siteTitle: string;
  logout: () => Promise<void>;
}) {
  const path = usePathname();
  // Menus remember which page they were opened on, so they close on navigation.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const [newOpenAt, setNewOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  const newOpen = newOpenAt === path;
  const setOpen = (f: (o: boolean) => boolean) => setOpenAt(f(open) ? path : null);
  const setNewOpen = (v: boolean | ((o: boolean) => boolean)) =>
    setNewOpenAt((typeof v === "function" ? v(newOpen) : v) ? path : null);
  const isAdmin = user.role === "admin";
  const current = activeItem(path);
  const sub = current ? activeSub(path, current) : undefined;
  const initials = (user.name || user.email).split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="wp-admin min-h-screen">
      {/* Admin bar */}
      <div className="fixed inset-x-0 top-0 z-50 flex h-[46px] items-stretch bg-wp-dark text-[13px] text-[#f0f0f1] md:h-8">
        <button
          className="flex w-[52px] items-center justify-center hover:bg-wp-sub md:hidden"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <svg viewBox="0 0 20 20" className="h-6 w-6" fill="currentColor" aria-hidden><path d="M2 4h16v2H2V4Zm0 5h16v2H2V9Zm0 5h16v2H2v-2Z" /></svg>
        </button>
        <Link href="/admin" className="flex items-center px-2 !text-[#f0f0f1] hover:bg-wp-sub" aria-label="Dashboard">
          <svg aria-hidden viewBox="0 0 32 32" className="h-5 w-5">
            <rect width="32" height="32" rx="7" fill="#24422b" /><path d="M16 5.75 4.75 25.25h22.5L16 5.75Z" fill="#faf7f1" /><path d="M16 13.4 11 25.25h10l-5-11.85Z" fill="#d9772b" />
          </svg>
        </Link>
        <Link href="/" className="flex items-center gap-1.5 px-2 !text-[#f0f0f1] hover:bg-wp-sub hover:!text-wp-hover" target="_blank">
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden><path d="M10 2 1 9h3v8h5v-5h2v5h5V9h3l-9-7Z" /></svg>
          <span className="max-w-[40vw] truncate">{siteTitle}</span>
        </Link>
        <div className="relative" onMouseLeave={() => setNewOpen(false)}>
          <button
            className="flex h-full items-center gap-1 px-2 hover:bg-wp-sub hover:text-wp-hover"
            aria-expanded={newOpen}
            onClick={() => setNewOpen((o) => !o)}
            onMouseEnter={() => setNewOpen(true)}
          >
            <span className="text-lg leading-none">+</span> <span className="hidden sm:inline">New</span>
          </button>
          {newOpen && (
            <div className="absolute left-0 top-full min-w-40 bg-wp-sub py-1.5 shadow-lg">
              {[
                ["/admin/posts/new", "Post"],
                ["/admin/media/new", "Media"],
                ["/admin/pages/new", "Page"],
                ...(isAdmin ? [["/admin/users/new", "User"]] : []),
              ].map(([href, label]) => (
                <Link key={href} href={href} className="block px-3 py-1 !text-[#f0f0f1] hover:!text-wp-hover">{label}</Link>
              ))}
            </div>
          )}
        </div>
        <div className="ml-auto flex items-center">
          <Link href="/admin/profile" className="flex h-full items-center gap-2 px-2 !text-[#f0f0f1] hover:bg-wp-sub hover:!text-wp-hover">
            <span className="hidden sm:inline">Howdy, {user.name || user.email}</span>
            <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-wp-blue text-[10px] font-semibold text-white">{initials}</span>
          </Link>
          <form action={logout} className="h-full">
            <button className="h-full px-2 hover:bg-wp-sub hover:text-wp-hover">Log Out</button>
          </form>
        </div>
      </div>

      {/* Left menu */}
      <nav
        aria-label="Main menu"
        className={`fixed bottom-0 left-0 top-[46px] z-40 w-[190px] overflow-y-auto bg-wp-dark text-[14px] md:top-8 md:block md:w-40 ${open ? "block" : "hidden"}`}
      >
        <ul className="pb-6 pt-3">
          {MENU.filter((m) => isAdmin || !m.adminOnly).map((item) => {
            const active = current === item;
            const subs = item.subs.filter((s) => isAdmin || !s.adminOnly);
            const target = subs[0]?.href ?? item.href;
            return (
              <li key={item.href} className="group relative">
                <Link
                  href={target}
                  className={`flex items-center gap-2 px-2.5 py-2 leading-[18px] ${active ? "bg-wp-blue !text-white" : "!text-[#f0f0f1] hover:bg-wp-sub hover:!text-wp-hover"}`}
                  aria-current={active && path === target ? "page" : undefined}
                >
                  <Icon name={item.icon} className={`h-5 w-5 shrink-0 ${active ? "text-white" : "text-[#a7aaad] group-hover:text-wp-hover"}`} />
                  {item.label}
                </Link>
                {active && subs.length > 1 && (
                  <ul className="bg-wp-sub py-1.5 text-[13px]">
                    {subs.map((s) => (
                      <li key={s.href}>
                        <Link
                          href={s.href}
                          className={`block py-[5px] pl-9 pr-2 ${sub?.href === s.href ? "font-semibold !text-white" : "!text-[#c3c4c7] hover:!text-wp-hover"}`}
                          aria-current={sub?.href === s.href ? "page" : undefined}
                        >
                          {s.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="pt-[46px] md:ml-40 md:pt-8">
        <div className="px-3 pb-16 pt-2.5 sm:px-5">{children}</div>
      </div>
    </div>
  );
}
