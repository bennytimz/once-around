import durationsFile from "../public/vo/durations.json";
import captionsFile from "../public/vo/captions.json";
import marksFile from "../public/footage/marks.json";

export const FPS = 30;
export const DUR = durationsFile.durations as Record<string, number>;
export const CAPTIONS = captionsFile as Record<string, { start: number; end: number; text: string }[]>;
type Marks = Record<string, number>;
const m = marksFile as unknown as Record<string, Marks>;
export const M = {
  landing: m.landing,
  tv: m["family-tv"],
  dad: m["family-dad"],
  ada: m["family-ada"],
  sea: m.sea,
  gift: m.gift,
  giftdesk: m.giftdesk,
  how: m.how,
};

/** Voice starts this long into its scene. */
export const VO_IN = 0.35;
