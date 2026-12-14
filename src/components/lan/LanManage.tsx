import Link from "next/link";
import { GAMES, getGame } from "@/lib/data/games";
import { programToText, type LanFull } from "@/lib/lan/queries";
import { fmtIn, regionOf, toLocalInput, tzOf } from "@/lib/rules/regions";
import { LanEditor, LanFreeResultsEditor, LanResultsEditor, SubmitLanResults, ValidateLanResults, type LanForm } from "@/components/admin/LanAdmin";

export const LAN_GAMES = GAMES.map((g) => ({ id: g.id, name: g.name, solo: g.rosterSize === 1, format: `${g.format}${g.series ? ` · ${g.series}` : ""}` }));

export const EMPTY_LAN: LanForm = { name: "", organizer: "", place: "", startsAt: "", endsAt: "", description: "", posterUrl: "", status: "DRAFT", refundUntil: "", visitorPass: "", countsForGeneral: true, region: "RE", organizerPseudo: "", program: "", tournaments: [] };

export function lanToForm(lan: LanFull): LanForm {
  const tz = tzOf(lan.region);
  const input = (d: Date | null, dateOnly = false) => (d ? (dateOnly ? toLocalInput(d, tz).slice(0, 10) : toLocalInput(d, tz)) : "");
  return {
    id: lan.id,
    name: lan.name,
    organizer: lan.organizer,
    place: lan.place,
    startsAt: input(lan.startsAt),
    endsAt: input(lan.endsAt),
    description: lan.description,
    posterUrl: lan.posterUrl ?? "",
    status: lan.status,
    refundUntil: input(lan.refundUntil, true),
    visitorPass: lan.visitorPassCents == null ? "" : String(lan.visitorPassCents / 100),
    countsForGeneral: lan.countsForGeneral,
    region: regionOf(lan.region),
    organizerPseudo: lan.organizerUser?.pseudo ?? "",
    program: programToText(lan.program),
    tournaments: lan.tournaments.map((t) => ({ game: t.game, format: t.format, price: t.priceCents == null ? "" : String(t.priceCents / 100), capacity: String(t.capacity), day: t.day ?? "" })),
  };
}

/**
 * Gestion d'une LAN : éditeur, puis résultats par tournoi.
 * Tournoi avec inscriptions payées sur RushXP → classement des inscrits ; sinon (LAN partenaire) → saisie libre.
 * admin : valide et publie ; partner : envoie à RushXP pour validation.
 */
export function LanManage({ lan, mode, back }: { lan: LanFull; mode: "admin" | "arbitre" | "partner"; back: { href: string; label: string } }) {
  const done = lan.status === "DONE";
  const paid = (t: LanFull["tournaments"][number]) => t.registrations.filter((r) => r.status === "PAID");
  const missingAdmin = lan.tournaments.filter((t) => paid(t).length > 0 && !t.results.length).length;
  const missingPartner = lan.tournaments.filter((t) => !t.results.length).length;
  const submitted = lan.resultsSubmittedAt ? fmtIn(lan.region, { dateStyle: "medium", timeStyle: "short" }).format(lan.resultsSubmittedAt) : null;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={back.href} className="text-[13px]">← {back.label}</Link>
        {lan.status !== "DRAFT" && <Link href={`/lan?e=${lan.slug}`} className="text-[13px]">Voir la page publique →</Link>}
      </div>
      {mode !== "arbitre" && <LanEditor key={lan.id} initial={lanToForm(lan)} games={LAN_GAMES} mode={mode === "partner" ? "partner" : "admin"} />}
      <section className="card">
        <div className="card-head">
          <span className="card-title">Résultats</span>
          <span className="card-meta">{done ? "Validés et publiés" : submitted ? `Envoyés par l’organisateur le ${submitted}` : mode === "partner" ? "À saisir puis envoyer à RushXP" : "Saisie arbitre ou organisateur"}</span>
        </div>
        {lan.tournaments.length === 0 && <p className="px-[18px] py-4 text-sm text-grey">Ajoutez d’abord des tournois.</p>}
        {lan.tournaments.map((t) => {
          const title = getGame(t.game)?.name ?? t.game;
          const entries = paid(t);
          return entries.length > 0 ? (
            <LanResultsEditor
              key={t.id}
              tournamentId={t.id}
              title={title}
              entries={entries.map((r) => ({ id: r.id, name: r.name }))}
              initial={t.results.map((r) => t.registrations.find((x) => x.name === r.name)?.id ?? "")}
              locked={done}
            />
          ) : (
            <LanFreeResultsEditor key={t.id} tournamentId={t.id} title={title} initial={t.results.map((r) => r.name).join("\n")} locked={done} />
          );
        })}
        {mode === "admin" && !done && lan.tournaments.length > 0 && (
          <ValidateLanResults lanId={lan.id} slug={lan.slug} disabledReason={missingAdmin ? `${missingAdmin} tournoi(s) sans classement` : undefined} />
        )}
        {mode === "partner" && !done && lan.tournaments.length > 0 && (
          <SubmitLanResults lanId={lan.id} submittedAt={submitted} disabledReason={missingPartner ? `${missingPartner} tournoi(s) sans classement` : undefined} />
        )}
      </section>
    </div>
  );
}
