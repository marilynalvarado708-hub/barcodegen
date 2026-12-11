"use client";

import Link from "next/link";
import * as React from "react";
import { usePathname } from "next/navigation";
import { IdCard, BookUser, QrCode, Barcode, LayoutGrid } from "lucide-react";

const studios = [
  { name: "AAMVA PDF417", href: "/studios/aamva", icon: IdCard },
  { name: "UK Field 5", href: "/studios/uk-field5", icon: BookUser },
  { name: "ICAO MRZ", href: "/studios/mrz", icon: QrCode },
  { name: "Barcode Suite", href: "/studios/barcode", icon: Barcode },
];

export default function StudiosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);

  return (
    <div className="flex flex-col lg:flex-row">
      {/* Desktop only: on mobile the top navbar menu lists the studios.
          On desktop this sidebar is the only studio navigation (the navbar hides
          its studio links on /studios pages). Sticks just below the 61px navbar. */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:self-start lg:sticky lg:top-[61px] lg:h-[calc(100vh-61px)] shrink-0 border-r border-border bg-card transition-[width] duration-200 ${
          collapsed ? "lg:w-16" : "lg:w-64"
        }`}
      >
        <div className="flex h-12 items-center justify-between px-3 border-b border-border">
          <Link
            href="/studios"
            className={`flex items-center gap-2 text-sm font-semibold hover:text-primary ${pathname === "/studios" ? "text-primary" : ""}`}
            title="All studios"
          >
            <LayoutGrid className="h-4 w-4 shrink-0" />
            {!collapsed && "Studios"}
          </Link>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-2 text-muted-foreground hover:text-foreground"
            aria-label="Toggle sidebar"
            aria-expanded={!collapsed}
          >
            {collapsed ? (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 12h14M5 12l6 6M5 12l6-6" /></svg>
            ) : (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 12H4" /></svg>
            )}
          </button>
        </div>
        <nav className="flex-1 py-4 overflow-y-auto">
          <div className="px-3 space-y-1">
            {studios.map((s) => {
              const active = pathname === s.href;
              return (
              <Link
                key={s.name}
                href={s.href}
                title={s.name}
                aria-current={active ? "page" : undefined}
                className={`flex w-full items-center gap-3 px-3 py-2.5 text-sm rounded-lg transition ${
                  active ? "bg-primary/10 text-primary font-medium" : "hover:bg-accent"
                }`}
              >
                <s.icon className="h-4 w-4 shrink-0" />
                {!collapsed && s.name}
              </Link>
              );
            })}
          </div>
        </nav>
      </aside>
      <div className="flex-1 min-w-0 bg-background/50">
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
