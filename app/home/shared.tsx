"use client";
import {useText} from "@/app/preferences";

import { type ReactNode } from "react";
import { AudioLines } from "lucide-react";
import { formatLabel, coverFor, type Profile, type Song } from "@/lib/music";

export const img = (s: Song) => coverFor(s);

export function Icon({
  name,
  click,
  children,
  active = false,
  custom = "",
}: {
  name: string;
  click: () => void;
  children: ReactNode;
  active?: boolean;
  custom?: string;
}) {
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      className={"icon " + (active ? "active " : "") + custom}
      onClick={click}
    >
      {children}
    </button>
  );
}
export function Portrait({ person }: { person: Profile }) {
  return person.avatar ? (
    <img className="avatar" alt="" src={person.avatar} />
  ) : (
    <span className="avatar avatarLetter">
      {person.name.slice(0, 1).toUpperCase()}
    </span>
  );
}
export function Mark({ s }: { s: Song }) {
  const t=useText();
  return (
    <span className="mark">
      <AudioLines size={15} />
      {t(formatLabel(s))}
    </span>
  );
}
