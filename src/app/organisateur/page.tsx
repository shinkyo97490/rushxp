import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/auth/viewer";
import { getGame } from "@/lib/data/games";
import { getLan, LAN_STATUS, lanDates } from "@/lib/lan/queries";
import { REGIONS, regionOf } from "@/lib/rules/regions";
import { LanManage } from "@/components/lan/LanManage";
import { Empty, PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui";

export const metadata: Metadata = { title: "Espace organisateur" };

/**
 * Espace des organisateurs partenaires (associations, salles, écoles) : un admin RushXP les rattache à leur LAN.
 * Ils mettent à jour l'événement, saisissent les classements, puis envoient les résultats pour validation.
 */
export default async function OrganizerPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const viewer = await requireViewer();
  const isAdmin = viewer.role === "admin";

  if (id) {
    const lan = await getLan(id);
    if (!lan || (lan.organizerUserId !== viewer.id && !isAdmin)) notFound();
    return (
      <main className="container-rx pt-7 pb-16">
        <PageHeader overline="Espace organisateur" title={lan.name}>
          Mettez à jour l’événement et saisissez le classement de chaque tournoi. Une fois les résultats envoyés, un administrateur RushXP les vérifie et les publie : les points comptent alors au classement {REGIONS[regionOf(lan.region)].name}.
        </PageHeader>
        <div className="mt-5">
          <LanManage lan={lan} mode={lan.organizerUserId === viewer.id ? "partner" : "admin"} back={{ href: "/organisateur", label: "Mes événements" }} />
        </div>
      </main>
    );
  }

  const lans = await db.lanEvent.findMany({
    where: { organizerUserId: viewer.id },
    orderBy: { startsAt: "desc" },
    include: { tournaments: { select: { game: true, _count: { select: { results: true } } } } },
  });

  return (
    <main className="container-rx pt-7 pb-16">
      <PageHeader overline="Partenaires RushXP" title="Espace organisateur">
        Votre LAN compte au classement RushXP. RushXP fournit la page de l’événement, le règlement et le classement ; vous gérez le lieu, les inscriptions et la saisie des résultats.
      </PageHeader>
      <section className="card mt-5">
        <div className="card-head"><span className="card-title">Mes événements</span><span className="card-meta">{lans.length} événement(s)</span></div>
        {lans.length === 0 ? (
          <Empty>
            Aucun événement rattaché à votre compte. Pour devenir organisateur partenaire, écrivez-nous depuis la page <Link href="/partenaires">Partenaires</Link> : un administrateur créera votre événement et vous en donnera la gestion.
          </Empty>
        ) : (
          <ul className="grid">
            {lans.map((l) => {
              const st = LAN_STATUS[l.status];
              const filled = l.tournaments.filter((t) => t._count.results > 0).length;
              return (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-2 px-[18px] py-3 last:border-b-0">
                  <div className="min-w-0">
                    <Link href={`/organisateur?id=${l.slug}`} className="font-semibold text-ink">{l.name}</Link>
                    <div className="text-xs text-grey">
                      {lanDates(l.startsAt, l.endsAt, l.region)} · {l.place} · {REGIONS[regionOf(l.region)].name} · {l.tournaments.map((t) => getGame(t.game)?.short ?? t.game).join(" · ") || "aucun tournoi"}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={st.tone}>{st.label}</Badge>
                    {l.status !== "DONE" && l.tournaments.length > 0 && (
                      <Badge tone={l.resultsSubmittedAt ? "yellow" : "muted"}>{l.resultsSubmittedAt ? "Résultats envoyés" : `Résultats ${filled}/${l.tournaments.length}`}</Badge>
                    )}
                    <Link href={`/organisateur?id=${l.slug}`} className="btn btn-secondary btn-sm">Gérer</Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
