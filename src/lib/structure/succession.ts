"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getViewer } from "@/lib/auth/viewer";

export type SuccessionResult = { ok: true; message: string; tag: string } | { ok: false; errors: Record<string, string> };

const schema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(3, "3 caractères minimum.").max(40, "40 caractères maximum."),
  tag: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,4}$/, "2 à 4 lettres ou chiffres."),
  logoUrl: z.string().trim().max(300).optional().default(""),
});

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const inviteCode = (tag: string) => `${tag}-${Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

/**
 * Ferme une structure et la fait reprendre par une nouvelle : équipes (avec leurs points et leurs matchs),
 * joueurs, gestionnaires, annonces, invitations, publications et résultats LAN passent à la nouvelle.
 * L'ancienne reste consultable, marquée « fermée · devenue … ». Réservé au propriétaire et aux admins.
 */
export async function succeedStructureAction(input: unknown): Promise<SuccessionResult> {
  const v = await getViewer();
  if (!v) return { ok: false, errors: { _: "Session expirée : reconnectez-vous." } };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0] ?? "_"), i.message])) };
  const d = parsed.data;
  const old = await db.structure.findUnique({ where: { id: d.id }, include: { staff: true } });
  if (!old) return { ok: false, errors: { _: "Structure introuvable." } };
  const owner = old.staff.some((s) => s.userId === v.id && s.role === "OWNER");
  if (v.role !== "admin" && !owner) return { ok: false, errors: { _: "Réservé au propriétaire de la structure et aux admins." } };
  if (old.status === "CLOSED") return { ok: false, errors: { _: "Cette structure est déjà fermée." } };
  const [byName, byTag] = await Promise.all([
    db.structure.findFirst({ where: { name: { equals: d.name, mode: "insensitive" } }, select: { id: true } }),
    db.structure.findFirst({ where: { tag: { equals: d.tag, mode: "insensitive" } }, select: { id: true } }),
  ]);
  const e: Record<string, string> = {};
  if (byName) e.name = "Ce nom est déjà utilisé par une structure.";
  if (byTag) e.tag = "Ce tag est déjà pris.";
  if (Object.keys(e).length) return { ok: false, errors: e };

  const now = new Date();
  const next = await db.$transaction(async (tx) => {
    const created = await tx.structure.create({
      data: {
        name: d.name,
        tag: d.tag,
        region: old.region,
        bio: old.bio,
        logoUrl: d.logoUrl || null,
        inviteCode: inviteCode(d.tag),
        status: old.status,
        verifiedAt: old.verifiedAt,
      },
    });
    // Gestionnaires : mêmes rôles dans la nouvelle structure ; l'ancienne n'est plus administrable.
    await tx.structureStaff.createMany({ data: old.staff.map((s) => ({ structureId: created.id, userId: s.userId, role: s.role })) });
    await tx.structureStaff.deleteMany({ where: { structureId: old.id } });
    // Effectif : les contrats en cours se terminent chez l'ancienne et reprennent chez la nouvelle.
    const members = await tx.structureMember.findMany({ where: { structureId: old.id, leftAt: null } });
    await tx.structureMember.updateMany({ where: { structureId: old.id, leftAt: null }, data: { leftAt: now } });
    await tx.structureMember.createMany({ data: members.map((m) => ({ structureId: created.id, userId: m.userId, joinedAt: now })) });
    // Équipes : même identifiant, donc mêmes points au classement, mêmes matchs et mêmes RDV.
    const rosters = await tx.roster.findMany({ where: { structureId: old.id } });
    for (const r of rosters) {
      const name = r.name.toLowerCase().startsWith(old.name.toLowerCase()) ? `${d.name}${r.name.slice(old.name.length)}` : r.name;
      await tx.roster.update({ where: { id: r.id }, data: { structureId: created.id, name } });
    }
    await tx.invitation.updateMany({ where: { structureId: old.id, status: "PENDING" }, data: { structureId: created.id } });
    await tx.recruitAd.updateMany({ where: { structureId: old.id }, data: { structureId: created.id } });
    await tx.post.updateMany({ where: { structureId: old.id }, data: { structureId: created.id } });
    await tx.lanRegistration.updateMany({ where: { structureId: old.id }, data: { structureId: created.id } });
    await tx.lanResult.updateMany({ where: { structureId: old.id }, data: { structureId: created.id } });
    await tx.structure.update({ where: { id: old.id }, data: { status: "CLOSED", closedAt: now, successorId: created.id } });
    await tx.notification.createMany({
      data: [...new Set([...members.map((m) => m.userId), ...old.staff.map((s) => s.userId)])].map((userId) => ({
        userId,
        category: "equipe",
        text: `${old.name} devient ${d.name} : vos équipes, points et matchs sont repris.`,
        link: `/structure/${d.tag}`,
      })),
    });
    await tx.auditLog.create({ data: { actorId: v.id, action: "structure.succession", target: `structure:${old.id}`, before: { name: old.name, tag: old.tag }, after: { id: created.id, name: d.name, tag: d.tag, rosters: rosters.length, members: members.length } } });
    return created;
  });
  for (const p of ["/admin", "/classement", "/rankings", "/recrutement", `/structure/${old.tag}`, `/structure/${next.tag}`]) revalidatePath(p);
  return { ok: true, message: `${old.name} est fermée : ${next.name} reprend ses équipes, joueurs et points.`, tag: next.tag };
}
