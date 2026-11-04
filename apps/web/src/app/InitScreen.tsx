import { CheckCircle2, Database, Layers, Moon, RefreshCw, Server, Sun } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";

import { Badge } from "../components/ui/badge.js";
import { Button } from "../components/ui/button.js";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card.js";
import { useHealth } from "../hooks/use-health.js";
import { env } from "../lib/env.js";
import { useUIStore } from "../stores/ui-store.js";

export function InitScreen() {
  const { data: health, isLoading, isError, refetch } = useHealth();
  const { theme, setTheme } = useUIStore();

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
    toast.info(`Switched to ${nextTheme} theme`);
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-3xl space-y-8">
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500 ring-1 ring-amber-500/20">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-foreground text-xl font-bold tracking-tight sm:text-2xl">
                Girvii 2.0
              </h1>
              <p className="text-muted-foreground text-xs">Premium Pawnshop SaaS Platform</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="border-amber-500/30 text-amber-500">
              Phase 01: Monorepo Foundation
            </Badge>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              title="Toggle theme"
              className="text-muted-foreground hover:text-foreground"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <Card className="border-border bg-card/60 backdrop-blur-sm">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg">System Initialization Status</CardTitle>
                  <CardDescription>
                    Monorepo workspace packages, tooling, and backend service contracts initialized.
                  </CardDescription>
                </div>
                <Badge variant={health?.status === "ok" ? "success" : "secondary"}>
                  {isLoading ? "Checking API..." : health?.status === "ok" ? "Online" : "Standby"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="border-border/80 bg-background/50 rounded-lg border p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <Layers className="h-4 w-4 text-amber-500" />
                    Frontend Foundation
                  </div>
                  <ul className="text-muted-foreground space-y-1.5 text-xs">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> React 18 + Vite +
                      TypeScript
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Tailwind CSS &amp;
                      Design Tokens
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> TanStack Query &amp;
                      Zustand
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> React Router &amp;
                      Sonner Toasts
                    </li>
                  </ul>
                </div>

                <div className="border-border/80 bg-background/50 rounded-lg border p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <Server className="h-4 w-4 text-amber-500" />
                    Backend Foundation
                  </div>
                  <ul className="text-muted-foreground space-y-1.5 text-xs">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Express.js +
                      TypeScript Strict
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Structured Pino
                      Logging &amp; Request IDs
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Centralized Error
                      Handling &amp; Helmet
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Vitest &amp;
                      Supertest Suite
                    </li>
                  </ul>
                </div>

                <div className="border-border/80 bg-background/50 rounded-lg border p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <Database className="h-4 w-4 text-amber-500" />
                    Data &amp; Contracts
                  </div>
                  <ul className="text-muted-foreground space-y-1.5 text-xs">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> @girvii/database
                      (Drizzle ORM)
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> @girvii/contracts
                      (Zod Schemas)
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> PostgreSQL &amp;
                      Redis Compose
                    </li>
                  </ul>
                </div>

                <div className="border-border/80 bg-background/50 rounded-lg border p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <Layers className="h-4 w-4 text-amber-500" />
                    Monorepo &amp; Tooling
                  </div>
                  <ul className="text-muted-foreground space-y-1.5 text-xs">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Turborepo + pnpm
                      workspaces
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> ESLint 9 Flat Config
                      &amp; Prettier
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Husky + lint-staged
                      + Commitlint
                    </li>
                  </ul>
                </div>
              </div>

              <div className="border-border bg-muted/40 rounded-lg border p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-foreground font-semibold">API Probe:</span>
                    <span className="text-muted-foreground">{env.VITE_API_URL}/health</span>
                    {isLoading && <span className="text-amber-500">(polling...)</span>}
                    {health && (
                      <span className="text-emerald-500">
                        (status: {health.status}, uptime: {health.uptime}s)
                      </span>
                    )}
                    {isError && (
                      <span className="text-muted-foreground">
                        (backend offline / not listening)
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void refetch()}
                      className="h-7 text-xs"
                    >
                      <RefreshCw className="mr-1 h-3 w-3" /> Check Health
                    </Button>
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => toast.success("Girvii 2.0 Client Ready")}
                      className="h-7 text-xs"
                    >
                      Test Toast
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </main>
  );
}
