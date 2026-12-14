import { CHALLENGE_GAMES, getGame, isSolo } from "@/lib/data/games";
import { getViewer } from "@/lib/auth/viewer";
import { loadRankingsPage } from "@/lib/rankings/queries";
import { getGeneralStandings } from "@/lib/rankings/standings";
import { rankLabel } from "@/lib/rules/standings";
import { getSeason, seasonYearAt } from "@/lib/season";
import { ClassementTabs } from "@/components/ClassementTabs";
import { GameSelect } from "./GameSelect";
import { RankingsClient, type RankingsTab } from "./RankingsClient";
import { RegionSelect } from "@/components/RegionSelect";
import { REGIONS, fmtIn, scopeFromParam, scopeOptions } from "@/lib/rules/regions";

export async function RankingsPage({ tab, searchParams }: { tab: RankingsTab; searchParams: Promise<{ game?: string; region?: string }> }) {
  const { game: gameParam, region: regionParam } = await searchParams;
  const found = getGame(gameParam ?? "");
  const game = found && found.kind === "challenge" ? found : CHALLENGE_GAMES[0];
  const viewer = await getViewer();
  const scope = scopeFromParam(regionParam, viewer?.region);
  const zone = REGIONS[scope === "ALL" ? viewer?.region ?? "RE" : scope];
  const solo = isSolo(game);
  const season = await getSeason(seasonYearAt());
  const D = (d: Date) => fmtIn("RE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d).replace(" à ", " · ");
  const pre = season.phases.find((p) => p.kind === "PRESEASON");
  const data = await loadRankingsPage(game.id, viewer, scope);
  const general = data.me?.structureId ? (await getGeneralStandings(scope)).list.find((s) => s.structureId === data.me!.structureId) : undefined;

  return (
    <main className="container-rx pt-7 pb-16">
      <ClassementTabs active="rankings" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[13px] font-semibold uppercase tracking-[.14em] text-grey">Classement permanent · mis à jour après chaque match validé</div>
          <h1 className="font-display mt-1 text-[clamp(40px,6vw,56px)] font-extrabold leading-none">RushXP Rankings</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <GameSelect value={game.id} options={CHALLENGE_GAMES.map((g) => ({ id: g.id, label: `${g.name} · ${isSolo(g) ? "Solo 1v1" : "Équipes " + g.format}` }))} />
          <RegionSelect value={scope === "ALL" ? "national" : scope.toLowerCase()} options={scopeOptions()} />
        </div>
      </div>
      {scope === "ALL" && (
        <p className="mt-4 border border-line bg-surface px-4 py-3 text-sm text-silver">
          Classement national : toutes les régions réunies, à titre de comparaison. Les défis se lancent dans le classement de sa région (pas de match en ligne entre La Réunion et la métropole).
        </p>
      )}
      <RankingsClient
        key={`${game.id}-${scope}`}
        tab={tab}
        game={{ id: game.id, name: game.name, solo, format: game.format }}
        role={viewer?.role ?? "visiteur"}
        canAct={data.canAct}
        rows={data.rows}
        challenges={data.challenges}
        enterable={data.enterable.map((e) => ({ id: e.id, label: e.label }))}
        seedingDates={{ official: D(season.seedingAt), preseason: pre ? D(new Date(pre.endsAt.getTime() - 59_999)) : "—" }}
        generalRank={general ? { label: rankLabel(general), structure: general.structure.name } : null}
        zone={{ tz: zone.timeZone, hourLabel: zone.hourLabel, national: scope === "ALL" }}
      />
    </main>
  );
}
