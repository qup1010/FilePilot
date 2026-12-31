"use client";

import React, { ReactNode } from "react";
import { PageTransition } from "@/components/page-transition";
import { usePathname, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";

// ... (existing imports)
import Link from "next/link";
import { BookOpenCheck, LayoutGrid, History, Settings, Palette, Sun, Moon, Monitor, CheckCircle2 } from "lucide-react";
import { WindowControls } from "./ui/window-controls";
import { GlobalTaskIndicator } from "./global-task-indicator";
import { useTheme } from "@/lib/theme";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { getPathBasename } from "@/lib/path-normalization";
import { APP_CONTEXT_EVENT, WORKSPACE_CONTEXT_KEY, RULES_CONTEXT_KEY, HISTORY_CONTEXT_KEY, readActiveWorkspaceRoute } from "@/lib/app-context-store";

const SETTINGS_CONTEXT_KEY = "settings_header_context";
const ICONS_CONTEXT_KEY = "icons_header_context";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function readStoredContext(key: string) {
  if (typeof window === "undefined") {
    return null;
  }
  const raw = window.localStorage.getItem(key);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as {
      title?: string;
      detail?: string;
      dirName?: string;
      stage?: string;
      sessionId?: string;
      hasTargetPath?: boolean;
      detail_code?: string;
      target_count?: number;
      stage_code?: string;
    };
  } catch {
    return null;
  }
}

type CopyTranslator = (key: string, options?: Record<string, unknown>) => string;
interface ModuleCopy {
  title: string;
  detail: string;
  statusCode?: string;
}

function getWorkspaceLoadingLabel(t: CopyTranslator) {
  return {
    title: t("navigation.currentTask"),
    detail: t("navigation.loadingTask"),
  };
}

function getBaseModuleLabel(pathname: string, searchParams: URLSearchParams, t: CopyTranslator): ModuleCopy {
  if (pathname === "/rules") {
    return {
      title: t("navigation.rules"),
      detail: t("navigation.ruleConfig"),
    };
  }
  if (pathname === "/history") {
    return {
      title: t("navigation.history"),
      detail: t("navigation.historyRecords"),
    };
  }
  if (pathname === "/settings") {
    return {
      title: t("navigation.settings"),
      detail: t("navigation.modelConfig"),
    };
  }
  if (pathname === "/icons") {
    return {
      title: t("navigation.icons"),
      detail: t("navigation.iconGeneration"),
    };
  }
  if (pathname.startsWith("/workspace")) {
    const dirParam = searchParams.get("dir");
    const sessionId = searchParams.get("session_id");
    if (sessionId && !dirParam) {
      return getWorkspaceLoadingLabel(t);
    }
    const dirName = getPathBasename(dirParam, t("navigation.currentTask"));
    return {
      title: dirName,
      detail: t("navigation.currentOrganizeTask"),
    };
  }
  return { title: t("navigation.startOrganizing"), detail: t("navigation.newOrganizeTask") };
}

function getStoredModuleLabel(pathname: string, searchParams: URLSearchParams, t: CopyTranslator): ModuleCopy {
  if (pathname === "/rules") {
    const stored = readStoredContext(RULES_CONTEXT_KEY);
    const detail = stored?.detail;
    return {
      title: t("navigation.rules"),
      detail: stored?.detail_code === "rule_config" || !detail || detail === "规则配置"
        ? t("navigation.ruleConfig")
        : `${t("navigation.configPrefix")}${detail}`,
    };
  }
  if (pathname === "/history") {
    const stored = readStoredContext(HISTORY_CONTEXT_KEY);
    return {
      title: t("navigation.history"),
      detail: !stored?.detail || stored.detail === "历史记录" ? t("navigation.historyRecords") : stored.detail,
    };
  }
  if (pathname === "/settings") {
    const stored = readStoredContext(SETTINGS_CONTEXT_KEY);
    return {
      title: t("navigation.settings"),
      detail: !stored?.detail || stored.detail === "模型配置" || stored.detail === "模型与工具配置"
        ? t("navigation.settingsDetail")
        : stored.detail,
    };
  }
  if (pathname === "/icons") {
    const stored = readStoredContext(ICONS_CONTEXT_KEY);
    const detail = stored?.detail_code === "targets" && typeof stored.target_count === "number"
      ? t("navigation.iconTargets", { count: stored.target_count })
      : !stored?.detail || stored.detail === "图标生成"
        ? t("navigation.iconGeneration")
        : stored.detail;
    return {
      title: t("navigation.icons"),
      detail,
    };
  }
  if (pathname.startsWith("/workspace")) {
    const stored = readStoredContext(WORKSPACE_CONTEXT_KEY);
    const storedStage = stored?.stage_code
      ? t(`workspaceStage.${stored.stage_code}`, { defaultValue: stored.stage })
      : stored?.stage;
    const dirParam = searchParams.get("dir");
    const sessionId = searchParams.get("session_id");
    if (dirParam) {
      const dirName = getPathBasename(dirParam, t("navigation.currentTask"));
      return {
        title: dirName,
        detail: storedStage || t("navigation.currentOrganizeTask"),
        statusCode: stored?.stage_code,
      };
    }
    if (sessionId) {
      if (stored?.sessionId === sessionId && stored?.hasTargetPath && stored?.dirName) {
        return {
          title: stored.dirName,
          detail: storedStage || t("navigation.currentOrganizeTask"),
          statusCode: stored.stage_code,
        };
      }
      return getWorkspaceLoadingLabel(t);
    }
    return {
      title: stored?.dirName || t("navigation.currentTask"),
      detail: storedStage || t("navigation.currentOrganizeTask"),
      statusCode: stored?.stage_code,
    };
  }
  return { title: t("navigation.startOrganizing"), detail: t("navigation.newOrganizeTask") };
}

function getWorkspaceRoute(pathname: string, searchParams: URLSearchParams) {
  if (pathname.startsWith("/workspace")) {
    const rememberedParams = new URLSearchParams(searchParams);
    rememberedParams.delete("auto_scan");
    const query = rememberedParams.toString();
    return query ? `${pathname}?${query}` : pathname;
  }
  if (typeof window === "undefined") {
    return "/";
  }
  return readActiveWorkspaceRoute() || "/";
}

function ThemeToggle() {
  const { mode, setMode } = useTheme();
  const { t } = useTranslation("common");
  // 主题模式来自 localStorage 懒初始化，SSR 首帧与客户端可能不同；挂载后再渲染具体状态避免水合不一致。
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  const cycle = () => {
    const next = mode === "light" ? "dark" : mode === "dark" ? "system" : "light";
    setMode(next);
  };

  const Icon = !mounted ? Monitor : mode === "light" ? Sun : mode === "dark" ? Moon : Monitor;
  const label = !mounted
    ? t("theme.label")
    : mode === "light"
      ? t("theme.light")
      : mode === "dark"
        ? t("theme.dark")
        : t("theme.system");

  return (
    <button
      type="button"
      onClick={cycle}
      title={t("theme.toggleTitle", { label })}
      suppressHydrationWarning
      className="flex h-7 items-center gap-1.5 rounded-[4px] px-2 text-[11px] font-bold text-on-surface-variant/60 transition-colors hover:bg-on-surface/5 hover:text-on-surface active:scale-95"
    >
      <Icon className="h-3.5 w-3.5" />
      <span className="hidden lg:inline" suppressHydrationWarning>{label}</span>
    </button>
  );
}

export function isSuccessfulModuleStatus(detail: string, statusCode?: string): boolean {
  if (statusCode) {
    return statusCode.toLowerCase() === "ready_to_execute";
  }
  return detail.includes("通过") || detail.toLowerCase().includes("success");
}

function ModuleStatusBadge({ detail, statusCode }: { detail: string; statusCode?: string }) {
  const isSuccess = isSuccessfulModuleStatus(detail, statusCode);

  return (
    <span
      className={cn(
        "hidden md:inline-flex h-5 max-w-[180px] shrink-0 items-center gap-1.5 rounded-[6px] px-2 text-[11px] font-black leading-none",
        isSuccess
          ? "bg-emerald-500/8 text-emerald-700 ring-1 ring-emerald-500/15 dark:text-emerald-300"
          : "bg-on-surface/[0.04] text-on-surface/45 ring-1 ring-on-surface/[0.05]",
      )}
      title={detail}
    >
      {isSuccess ? <CheckCircle2 className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-current opacity-50" />}
      <span className="hidden min-w-0 truncate @min-[340px]:inline">{detail}</span>
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation("common");
  const locale = i18n.resolvedLanguage;
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isHydrated, setIsHydrated] = React.useState(false);
  const [moduleCopy, setModuleCopy] = React.useState(() => getBaseModuleLabel(pathname, searchParams, t));
  const [workspaceRoute, setWorkspaceRoute] = React.useState("/");

  React.useEffect(() => {
    setIsHydrated(true);
  }, []);

  React.useEffect(() => {
    setModuleCopy(getBaseModuleLabel(pathname, searchParams, t));
    setWorkspaceRoute(isHydrated ? getWorkspaceRoute(pathname, searchParams) : "/");
  }, [isHydrated, locale, pathname, searchParams, t]);

  React.useEffect(() => {
    if (!isHydrated) {
      return;
    }
    setWorkspaceRoute(getWorkspaceRoute(pathname, searchParams));
  }, [locale, pathname, searchParams, t]);

  React.useEffect(() => {
    const syncModuleCopy = () => {
      setModuleCopy(getStoredModuleLabel(pathname, searchParams, t));
      setWorkspaceRoute(getWorkspaceRoute(pathname, searchParams));
    };

    if (!isHydrated) {
      return;
    }

    syncModuleCopy();

    const handleContextChange = () => {
      syncModuleCopy();
    };

    window.addEventListener(APP_CONTEXT_EVENT, handleContextChange);
    return () => {
      window.removeEventListener(APP_CONTEXT_EVENT, handleContextChange);
    };
  }, [isHydrated, locale, pathname, searchParams, t]);

  const navItems = [
    { href: workspaceRoute, icon: LayoutGrid, label: workspaceRoute === "/" ? t("navigation.startOrganizing") : t("navigation.currentTask") },
    { href: "/rules", icon: BookOpenCheck, label: t("navigation.rules") },
    { href: "/history", icon: History, label: t("navigation.history") },
    { href: "/icons", icon: Palette, label: t("navigation.icons") },
    { href: "/settings", icon: Settings, label: t("navigation.settings") },
  ];

  const isNavActive = (href: string) => {
    if (href === "/" || href.startsWith("/workspace")) {
      return pathname === "/" || pathname.startsWith("/workspace");
    }
    return pathname.startsWith(href);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-surface text-on-surface font-sans">
      <div className="premium-bg" aria-hidden="true" />
      <header
        data-tauri-drag-region
        className="z-50 grid h-[48px] shrink-0 grid-cols-[minmax(180px,1fr)_auto_auto] items-center border-b border-on-surface/6 bg-surface-container-lowest px-2 backdrop-blur sm:grid-cols-[minmax(220px,1fr)_auto_minmax(118px,1fr)] sm:px-3 xl:grid-cols-[minmax(320px,1fr)_auto_minmax(180px,1fr)]"
      >
        <div data-tauri-drag-region className="flex min-w-0 items-center gap-3 pr-3 select-none">
          <div className="flex shrink-0 items-center gap-2.5">
            <img src="/app-icon.png" alt="FilePilot" className="h-5 w-5 object-contain active:scale-95 transition-transform" />
            <div className="flex items-baseline tracking-[-0.04em] pointer-events-none select-none">
              <span className="text-[14px] font-black text-on-surface">File</span>
              <span className="ml-0.5 text-[15px] font-black text-primary">Pilot</span>
              <span className="ml-0.5 h-1 w-1 rounded-full bg-primary" />
            </div>

            <div className="ml-1 h-4 w-px rounded-full bg-on-surface/12" />
          </div>

          <div className="@container flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            <p className="min-w-0 max-w-full truncate text-[14px] font-black tracking-[-0.025em] text-on-surface/88">
              {moduleCopy.title}
            </p>
            <ModuleStatusBadge detail={moduleCopy.detail} statusCode={moduleCopy.statusCode} />
          </div>
        </div>

        <nav className="flex items-center justify-center rounded-[8px] bg-on-surface/[0.035] p-1 relative">
          {navItems.map((item) => {
            const isActive = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                title={item.label}
                className={cn(
                  "relative inline-flex h-7.5 items-center gap-2 rounded-[8px] px-3 text-[12px] font-black tracking-tight transition-colors duration-200 z-10 select-none",
                  isActive
                    ? "text-primary font-black"
                    : "text-on-surface/40 hover:text-on-surface/80",
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="app-shell-active-pill"
                    className="absolute inset-0 rounded-[8px] bg-surface-container-lowest shadow-[0_1px_3px_rgba(0,0,0,0.06)] -z-10"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <item.icon className={cn("h-3.5 w-3.5 transition-colors", isActive ? "text-primary" : "text-current")} />
                <span className="hidden xl:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div data-tauri-drag-region className="flex items-center justify-end gap-1 sm:gap-2">
          <div className="h-5 w-px rounded-full bg-on-surface/10" />
          <ThemeToggle />
          <WindowControls />
        </div>
      </header>
      <GlobalTaskIndicator />

      <main className="relative flex flex-1 flex-col overflow-hidden">
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  );
}
