/**
 * Régions de la plateforme. Chaque région a son propre classement, ses RDV et ses LAN, dans son fuseau horaire.
 * Pas de défi en ligne entre régions (ping Réunion ↔ Europe trop élevé). Le classement national les réunit en lecture seule.
 */

export type RegionCode = "RE" | "FR";

export interface RegionDef {
  code: RegionCode;
  name: string;
  short: string;
  timeZone: string;
  /** libellé d'heure affiché à côté des créneaux */
  hourLabel: string;
}

export const REGIONS: Record<RegionCode, RegionDef> = {
  RE: { code: "RE", name: "La Réunion", short: "974", timeZone: "Indian/Reunion", hourLabel: "heure de La Réunion" },
  FR: { code: "FR", name: "France métropolitaine", short: "FR", timeZone: "Europe/Paris", hourLabel: "heure de Paris" },
};

export const REGION_CODES = Object.keys(REGIONS) as RegionCode[];
export const DEFAULT_REGION: RegionCode = "RE";

export function isRegion(x: unknown): x is RegionCode {
  return typeof x === "string" && x in REGIONS;
}
/** Libellés saisis dans les profils et les structures → région de compétition (l'océan Indien joue avec La Réunion). */
const LABELS: Record<string, RegionCode> = { "métropole": "FR", "france métropolitaine": "FR", "france": "FR" };

/** Région de compétition d'un code (RE, FR) ou d'un libellé de profil (« Métropole »…), sinon La Réunion. */
export function regionOf(x: unknown): RegionCode {
  if (typeof x !== "string") return DEFAULT_REGION;
  const up = x.trim().toUpperCase();
  if (isRegion(up)) return up;
  return LABELS[x.trim().toLowerCase()] ?? DEFAULT_REGION;
}
export const tzOf = (r: unknown) => REGIONS[regionOf(r)].timeZone;

/** Décalage (en minutes) du fuseau `tz` à l'instant `d`, ex. +240 pour La Réunion, +60 ou +120 pour Paris. */
export function tzOffsetMinutes(d: Date, tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((asUtc - Math.floor(d.getTime() / 1000) * 1000) / 60_000);
}

/**
 * Instant correspondant à une heure murale locale (« 2027-03-28 », « 20:00 ») dans un fuseau, heure d'été comprise.
 * `time` accepte HH:MM ou HH:MM:SS.
 */
export function zonedDate(day: string, time = "00:00", tz = REGIONS.RE.timeZone) {
  const [y, m, d] = day.split("-").map(Number);
  const [hh, mm, ss = 0] = time.split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm, ss);
  // Deux passes : le décalage peut changer entre l'estimation et l'instant final (changement d'heure).
  let t = wall - tzOffsetMinutes(new Date(wall), tz) * 60_000;
  t = wall - tzOffsetMinutes(new Date(t), tz) * 60_000;
  return new Date(t);
}

/** Valeur d'un champ datetime-local (« 2027-03-28T20:00 ») interprétée dans un fuseau. */
export function fromLocalInput(v: string, tz: string) {
  const [day, time = "00:00"] = v.split("T");
  return zonedDate(day, time, tz);
}

/** Jour local « AAAA-MM-JJ » d'un instant dans un fuseau. */
export function dayIn(d: Date, tz: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
}

/** Valeur datetime-local (« AAAA-MM-JJTHH:MM ») d'un instant dans un fuseau. */
export function toLocalInput(d: Date, tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Début (inclus) et fin (exclue) d'une année civile locale. */
export function yearBounds(year: number, tz: string) {
  return { gte: zonedDate(`${year}-01-01`, "00:00", tz), lt: zonedDate(`${year + 1}-01-01`, "00:00", tz) };
}

/** Bornes larges d'une année, toutes régions confondues (du plus à l'est au plus à l'ouest). */
export function yearBoundsAll(year: number) {
  const b = REGION_CODES.map((r) => yearBounds(year, REGIONS[r].timeZone));
  return { gte: new Date(Math.min(...b.map((x) => x.gte.getTime()))), lt: new Date(Math.max(...b.map((x) => x.lt.getTime()))) };
}

/** Formateur de date dans le fuseau d'une région. */
export function fmtIn(region: unknown, o: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: tzOf(region), ...o });
}

/** Vue d'un classement : une région ou « ALL » (national). Paramètre d'URL : re, fr, national. */
export function scopeFromParam(p: string | undefined, fallback: RegionCode = DEFAULT_REGION): RegionCode | "ALL" {
  if (!p) return fallback;
  if (p.toLowerCase() === "national") return "ALL";
  const up = p.toUpperCase();
  return isRegion(up) ? up : fallback;
}
export function scopeOptions(withNational = true) {
  return [
    { id: "re", label: "Océan Indien · La Réunion" },
    { id: "fr", label: "France métropolitaine" },
    ...(withNational ? [{ id: "national", label: "National · toutes régions" }] : []),
  ];
}
