import { useEffect, useState } from "react";
import {
  BookOpenText,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Instagram,
  Mail,
  MessageCircle,
  Scale,
  ShieldCheck,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  APP_BUILD,
  APP_NAME,
  APP_VERSION,
  CONTACT_EMAIL,
  INSTAGRAM_URL,
  INSTAGRAM_USER,
  LICENSES,
  platformName,
} from "@/lib/app-info";
import { LANGUAGES, useT } from "@/lib/i18n";
import { infoTexts, type InfoSection } from "@/lib/info-content";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Page = "home" | "guide" | "contact" | "privacy" | "legal";

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
      {children}
    </h3>
  );
}

function Sections({ list }: { list: InfoSection[] }) {
  return (
    <div className="space-y-5">
      {list.map((s) => (
        <section key={s.title}>
          <SectionTitle>{s.title}</SectionTitle>
          <div className="space-y-2 text-sm leading-relaxed">
            {s.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Row({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof Mail;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg border px-3 py-3 text-left transition hover:bg-muted"
    >
      <Icon className="size-4 flex-none text-muted-foreground" />
      <span className="min-w-0 flex-1 font-semibold">{label}</span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" />
    </button>
  );
}

export function InfoPanel({ open, onOpenChange }: Props) {
  const { t, language } = useT();
  const [page, setPage] = useState<Page>("home");
  const [openGuide, setOpenGuide] = useState<number | null>(0);
  const texts = infoTexts(language);
  const platform = platformName();

  // back to the first page every time the panel opens
  useEffect(() => {
    if (open) setPage("home");
  }, [open]);

  const titles: Record<Page, string> = {
    home: t("about.title"),
    guide: t("about.guide"),
    contact: t("about.contact"),
    privacy: t("about.privacy"),
    legal: t("about.legal"),
  };

  const signature = `${APP_NAME} ${APP_VERSION} (${APP_BUILD}) · ${platform} · ${language}`;
  const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    t("about.mailSubject"),
  )}&body=${encodeURIComponent(`\n\n\n— ${signature}`)}`;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        overlayClassName="bg-foreground/15"
        className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-sm"
      >
        <SheetHeader className="border-b px-5 pb-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] text-left">
          {page !== "home" ? (
            <button
              type="button"
              onClick={() => setPage("home")}
              className="-ml-1 mb-1 flex items-center gap-1 self-start text-sm font-semibold text-primary"
            >
              <ChevronLeft className="size-4" /> {t("about.title")}
            </button>
          ) : null}
          <SheetTitle className="pr-10 font-display text-2xl">{titles[page]}</SheetTitle>
          <SheetDescription className="sr-only">{titles[page]}</SheetDescription>
        </SheetHeader>

        <div className="px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
          {page === "home" ? (
            <div className="space-y-7">
              <div className="flex items-center gap-4">
                <img
                  src="/icon-192.png"
                  alt=""
                  className="size-16 flex-none rounded-2xl shadow-sm"
                  draggable={false}
                />
                <div className="min-w-0">
                  <p className="font-display text-2xl font-semibold">{APP_NAME}</p>
                  <p className="text-sm text-muted-foreground">
                    {t("about.version", { v: APP_VERSION, b: APP_BUILD })} · {platform}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{t("about.tagline")}</p>
                </div>
              </div>
              <div className="space-y-2">
                <Row
                  icon={BookOpenText}
                  label={t("about.guide")}
                  onClick={() => setPage("guide")}
                />
                <Row
                  icon={MessageCircle}
                  label={t("about.contact")}
                  onClick={() => setPage("contact")}
                />
                <Row
                  icon={ShieldCheck}
                  label={t("about.privacy")}
                  onClick={() => setPage("privacy")}
                />
                <Row icon={Scale} label={t("about.legal")} onClick={() => setPage("legal")} />
              </div>
              <p className="text-center text-xs text-muted-foreground">
                © {new Date().getFullYear()} {APP_NAME}
              </p>
            </div>
          ) : null}

          {page === "guide" ? (
            <div className="divide-y rounded-lg border">
              {texts.guide.map((s, i) => {
                const isOpen = openGuide === i;
                return (
                  <section key={s.title}>
                    <button
                      type="button"
                      onClick={() => setOpenGuide(isOpen ? null : i)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center gap-2 px-3 py-3 text-left font-semibold"
                    >
                      <span className="min-w-0 flex-1">{s.title}</span>
                      <ChevronDown
                        className={cn(
                          "size-4 flex-none text-muted-foreground transition",
                          isOpen && "rotate-180",
                        )}
                      />
                    </button>
                    {isOpen ? (
                      <div className="space-y-2 px-3 pb-3 text-sm leading-relaxed">
                        {s.body.map((p) => (
                          <p key={p}>{p}</p>
                        ))}
                      </div>
                    ) : null}
                  </section>
                );
              })}
            </div>
          ) : null}

          {page === "contact" ? (
            <div className="space-y-7">
              <p className="text-sm leading-relaxed">{t("about.contactHint")}</p>
              <div className="space-y-2">
                <a
                  href={mailto}
                  className="flex w-full items-center gap-3 rounded-lg border px-3 py-3 transition hover:bg-muted"
                >
                  <Mail className="size-4 flex-none text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{t("about.email")}</span>
                    <span className="block text-xs text-muted-foreground">{CONTACT_EMAIL}</span>
                  </span>
                  <ChevronRight className="size-4 flex-none text-muted-foreground" />
                </a>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center gap-3 rounded-lg border px-3 py-3 transition hover:bg-muted"
                >
                  <Instagram className="size-4 flex-none text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">Instagram</span>
                    <span className="block text-xs text-muted-foreground">@{INSTAGRAM_USER}</span>
                  </span>
                  <ChevronRight className="size-4 flex-none text-muted-foreground" />
                </a>
              </div>
              <section>
                <SectionTitle>{t("about.languages")}</SectionTitle>
                <p className="text-sm leading-relaxed">
                  {LANGUAGES.map((l) => l.name).join(" · ")}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">{t("about.languagesHint")}</p>
              </section>
              <p className="text-xs text-muted-foreground">{signature}</p>
            </div>
          ) : null}

          {page === "privacy" ? (
            <div className="space-y-5">
              <p className="text-xs text-muted-foreground">{texts.privacyUpdated}</p>
              <Sections list={texts.privacy} />
            </div>
          ) : null}

          {page === "legal" ? (
            <div className="space-y-5">
              <Sections list={texts.legal} />
              <ul className="divide-y rounded-lg border text-sm">
                {LICENSES.map((l) => (
                  <li key={l.name} className="px-3 py-2">
                    <a
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold underline-offset-2 hover:underline"
                    >
                      {l.name}
                    </a>
                    <span className="block text-xs text-muted-foreground">{l.license}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
