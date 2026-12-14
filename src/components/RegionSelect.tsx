"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Sélecteur de région : met à jour ?region= en gardant les autres paramètres (jeu…). */
export function RegionSelect({ value, options, label = "Région" }: { value: string; options: { id: string; label: string }[]; label?: string }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  return (
    <select
      className="field"
      aria-label={label}
      value={value}
      onChange={(e) => {
        const q = new URLSearchParams(params.toString());
        q.set("region", e.target.value);
        router.push(`${path}?${q.toString()}`);
      }}
    >
      {options.map((o) => (
        <option key={o.id} value={o.id}>{o.label}</option>
      ))}
    </select>
  );
}
