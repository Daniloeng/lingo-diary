import type { IconName } from "./Icon";

/** Phase of the plan that is live. Its modules show a "New" badge. */
export const CURRENT_PHASE = 3;

/** Study areas, in the order of the bottom navigation. */
export const MODULES = [
  { key: "diary", sub: "diarySub", href: "/diario", icon: "diary", phase: 2 },
  { key: "read", sub: "readSub", href: "/leituras", icon: "read", phase: 2 },
  { key: "listen", sub: "listenSub", href: "/listening", icon: "listen", phase: 3 },
  { key: "talk", sub: "talkSub", href: "/conversa", icon: "talk", phase: 3 },
] as const satisfies readonly {
  key: "diary" | "read" | "listen" | "talk";
  sub: "diarySub" | "readSub" | "listenSub" | "talkSub";
  href: string;
  icon: IconName;
  phase: number;
}[];
