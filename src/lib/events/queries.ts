import "server-only";
import { db } from "@/lib/db";
import { EVENT_FORMATS } from "@/lib/data/content";
import { monthKey, nextEventDate } from "./schedule";
import { getSeason, seasonYearAt } from "@/lib/season";
import { monthlyEventsAllowed } from "@/lib/rules/season";
import { dayIn, tzOf, zonedDate, type RegionCode } from "@/lib/rules/regions";

type LobbyGame = "tft" | "wz" | "apex";

/** Crée au besoin le prochain RDV du jeu dans une région (idempotent). */
export async function ensureNextEvent(game: LobbyGame, region: RegionCode = "RE") {
  const now = new Date();
  // Phases lues en base (année en cours et suivante) : les RDV n'ont lieu que pendant les phases qui l'autorisent.
  const phases = [...(await getSeason(seasonYearAt(now))).phases, ...(await getSeason(seasonYearAt(now) + 1)).phases];
  const date = nextEventDate(game, now, (d) => monthlyEventsAllowed(phases, d), region);
  const f = EVENT_FORMATS[game];
  // Check-in le même jour, à l'heure locale de la région (le serveur peut tourner en UTC).
  const tz = tzOf(region);
  const checkInAt = zonedDate(dayIn(date, tz), f.checkIn, tz);
  const month = monthKey(date, region);
  return db.monthlyEvent.upsert({
    where: { game_month_region: { game, month, region } },
    create: { game, month, region, date, checkInAt, capacity: f.cap, status: "OPEN" },
    update: {},
  });
}

