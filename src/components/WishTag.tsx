import type { CSSProperties } from "react";
import type { Wish } from "../../shared/types.ts";
import s from "./WishTag.module.css";

interface Props {
  wish: Pick<Wish, "text" | "islandName" | "country" | "countryCode" | "city"> & { elf?: boolean; spirit?: boolean };
  rot?: number;
  small?: boolean;
  quiet?: boolean; // "sailed past quietly"
  className?: string;
  style?: CSSProperties;
}

export function countryStamp(code: string, elf?: boolean, spirit?: boolean) {
  if (spirit) return "Spirit";
  if (elf) return "N. Pole";
  return code && code.length <= 3 ? code : "At sea";
}

/** A wish written on a gift tag, hanging from a string. */
export function WishTag({ wish, rot = 0, small, quiet, className, style }: Props) {
  return (
    <figure className={`${s.hang} ${small ? s.small : ""} ${className ?? ""}`} style={{ ...style, ["--rot" as string]: `${rot}deg` }}>
      <span className={s.string} aria-hidden="true" />
      <div className={`tag ${s.tag} ${quiet ? s.quiet : ""}`}>
        <blockquote className={`tag-text ${s.text}`}>{quiet ? "Sailed past quietly, with a wave." : wish.text}</blockquote>
        <figcaption className={s.by}>
          <span className={s.name}>
            {wish.islandName}
            {wish.spirit ? " (a Night Sailor)" : wish.elf ? " (an elf)" : ""}
          </span>
          {(wish.city || wish.country) && <span className={s.place}>{[wish.city, wish.country].filter(Boolean).join(", ")}</span>}
          <span className={`stamp ${s.stamp}`}>{countryStamp(wish.countryCode, wish.elf, wish.spirit)}</span>
        </figcaption>
      </div>
    </figure>
  );
}
