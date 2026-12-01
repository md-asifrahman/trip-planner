"use client";

import { useMemo, useRef, useState } from "react";
import { BD_DISTRICTS, MAP_HEIGHT, MAP_WIDTH, districtPath } from "@/lib/bd-map";
import { useLanguage, useT } from "@/lib/i18n";

export type DistrictMark = "visited" | "planned";

const FILL: Record<DistrictMark | "none", string> = {
  visited: "var(--brand)",
  planned: "var(--accent)",
  // Visible against the panel in both themes, but quiet next to the marked colours.
  none: "color-mix(in srgb, var(--ink) 11%, var(--bg-elevated))",
};

/**
 * Clickable district map of Bangladesh. Districts are coloured only by `marks`; everything else
 * is neutral. Each district is a focusable button so the map also works from the keyboard.
 */
export function BangladeshMap({
  marks,
  selectedId,
  onSelect,
}: {
  marks: Map<string, DistrictMark>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useT();
  const { lang } = useLanguage();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);

  const paths = useMemo(() => BD_DISTRICTS.map((d) => ({ d, path: districtPath(d) })), []);
  const hovered = hover ? BD_DISTRICTS.find((d) => d.id === hover.id) : undefined;

  function trackPointer(id: string, e: React.PointerEvent) {
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box) return;
    setHover({ id, x: e.clientX - box.left, y: e.clientY - box.top });
  }

  return (
    <div ref={wrapRef} className="relative">
      <svg
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        className="mx-auto block h-auto w-full max-w-[500px]"
        role="group"
        aria-label={t("Map of Bangladesh districts")}
        onPointerLeave={() => setHover(null)}
      >
        {paths.map(({ d, path }) => {
          const mark = marks.get(d.id);
          const selected = d.id === selectedId;
          const name = d.name[lang];
          return (
            <path
              key={d.id}
              d={path}
              fillRule="evenodd"
              fill={FILL[mark ?? "none"]}
              stroke={selected ? "var(--ink)" : "var(--bg-elevated)"}
              strokeWidth={selected ? 2.2 : 0.8}
              strokeLinejoin="round"
              className="cursor-pointer outline-none transition-[filter] duration-150 hover:brightness-90 focus-visible:brightness-75"
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={
                mark === "visited"
                  ? t("{district}: visited", { district: name })
                  : mark === "planned"
                    ? t("{district}: trip planned", { district: name })
                    : name
              }
              onClick={() => onSelect(d.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(d.id);
                }
              }}
              onPointerMove={(e) => trackPointer(d.id, e)}
            />
          );
        })}
        {/* Draw the selected outline last so neighbouring districts don't paint over it. */}
        {selectedId && (
          <path
            d={paths.find((p) => p.d.id === selectedId)?.path}
            fill="none"
            stroke="var(--ink)"
            strokeWidth={2.2}
            strokeLinejoin="round"
            pointerEvents="none"
          />
        )}
      </svg>

      {hover && hovered && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-[var(--ink)] px-2.5 py-1 text-xs font-semibold text-[var(--bg)] shadow"
          style={{ left: hover.x, top: hover.y - 10 }}
          aria-hidden="true"
        >
          {hovered.name[lang]}
        </div>
      )}
    </div>
  );
}
