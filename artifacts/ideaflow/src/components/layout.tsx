import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Today" },
  { href: "/ideas", label: "Browse" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/scrape", label: "Scrape Jobs" },
];

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 flex items-center justify-between h-14">
          <Link href="/">
            <span className="flex items-center gap-2 cursor-pointer select-none">
              <span className="text-primary font-mono text-xl font-bold tracking-tight">IF</span>
              <span className="text-foreground font-semibold text-sm tracking-wide uppercase">IdeaFlow</span>
            </span>
          </Link>
          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? location === "/"
                  : location.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href}>
                  <span
                    className={cn(
                      "px-3 py-1.5 rounded text-sm font-medium transition-colors cursor-pointer",
                      isActive
                        ? "bg-primary/15 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-4 py-8">{children}</main>
    </div>
  );
}
