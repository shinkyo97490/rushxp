/** Dates des rendez-vous mensuels : un samedi par mois et par jeu, pendant les phases qui autorisent les RDV (une seule saison de janvier à août par défaut, sans pré-saison pour les RDV). */

import { defaultSeason, monthlyEventsAllowed } from "@/lib/rules/season";
import { tzOf, zonedDate } from "@/lib/rules/regions";

const RULE: Record<"tft" | "wz" | "apex", { nth: number | "last"; hour: number; minute: number }> = {
  tft: { nth: 3, hour: 18, minute: 0 },
  wz: { nth: 4, hour: 20, minute: 0 },
  apex: { nth: "last", hour: 20, minute: 0 },
};

/** Par défaut : calendrier de saison validé. En production, la page passe les phases lues en base. */
const defaultAllowed = (d: Date) => monthlyEventsAllowed(defaultSeason(d.getFullYear()).phases, d);

function saturdayOf(year: number, month: number, nth: number | "last") {
  const sats: number[] = [];
  for (let d = 1; d <= 31; d++) {
    const dt = new Date(year, month, d);
    if (dt.getMonth() !== month) break;
    if (dt.getDay() === 6) sats.push(d);
  }
  return nth === "last" ? sats[sats.length - 1] : sats[Math.min(nth, sats.length) - 1];
}

/** Prochain RDV à venir pour ce jeu (à partir de `from`). */
export function nextEventDate(game: "tft" | "wz" | "apex", from: Date, allowed: (d: Date) => boolean = defaultAllowed, region: string = "RE"): Date {
  const tz = tzOf(region);
  const r = RULE[game];
  for (let i = 0; i < 24; i++) {
    const y = from.getFullYear() + Math.floor((from.getMonth() + i) / 12);
    const m = (from.getMonth() + i) % 12;
    // Heure locale de la région (La Réunion, Paris…), quel que soit le fuseau du serveur.
    const day = saturdayOf(y, m, r.nth);
    const d = zonedDate(`${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`, `${String(r.hour).padStart(2, "0")}:${String(r.minute).padStart(2, "0")}`, tz);
    if (!allowed(d)) continue;
    if (d > from) return d;
  }
  throw new Error("Aucune date de RDV trouvée");
}

export function monthKey(d: Date, region: string = "RE") {
  const [y, m] = new Intl.DateTimeFormat("en-CA", { timeZone: tzOf(region), year: "numeric", month: "2-digit" }).format(d).split("-");
  return `${y}-${m}`;
}
