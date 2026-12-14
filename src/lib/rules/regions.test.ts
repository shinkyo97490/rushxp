import { describe, expect, it } from "vitest";
import { dayIn, fromLocalInput, regionOf, toLocalInput, tzOffsetMinutes, yearBounds, zonedDate } from "./regions";

describe("régions et fuseaux", () => {
  it("La Réunion est à UTC+4 toute l'année", () => {
    expect(zonedDate("2027-01-15", "20:00", "Indian/Reunion").toISOString()).toBe("2027-01-15T16:00:00.000Z");
    expect(zonedDate("2027-07-15", "20:00", "Indian/Reunion").toISOString()).toBe("2027-07-15T16:00:00.000Z");
  });
  it("Paris passe de UTC+1 à UTC+2 (heure d'été)", () => {
    expect(zonedDate("2027-01-15", "20:00", "Europe/Paris").toISOString()).toBe("2027-01-15T19:00:00.000Z");
    expect(zonedDate("2027-07-15", "20:00", "Europe/Paris").toISOString()).toBe("2027-07-15T18:00:00.000Z");
    expect(tzOffsetMinutes(new Date("2027-07-15T18:00:00Z"), "Europe/Paris")).toBe(120);
  });
  it("gère le jour du changement d'heure", () => {
    // 28 mars 2027 : 02:00 → 03:00 à Paris
    expect(zonedDate("2027-03-28", "20:00", "Europe/Paris").toISOString()).toBe("2027-03-28T18:00:00.000Z");
    expect(zonedDate("2027-03-28", "00:00", "Europe/Paris").toISOString()).toBe("2027-03-27T23:00:00.000Z");
  });
  it("aller-retour champ datetime-local", () => {
    const d = fromLocalInput("2027-11-05T21:30", "Europe/Paris");
    expect(toLocalInput(d, "Europe/Paris")).toBe("2027-11-05T21:30");
    expect(toLocalInput(d, "Indian/Reunion")).toBe("2027-11-06T00:30");
    expect(dayIn(d, "Indian/Reunion")).toBe("2027-11-06");
  });
  it("bornes d'année et région par défaut", () => {
    expect(yearBounds(2027, "Europe/Paris").gte.toISOString()).toBe("2026-12-31T23:00:00.000Z");
    expect(regionOf("fr")).toBe("FR");
    expect(regionOf("xx")).toBe("RE");
    expect(regionOf("Métropole")).toBe("FR");
    expect(regionOf("Île de La Réunion")).toBe("RE");
    expect(regionOf("Mayotte")).toBe("RE");
  });
});
