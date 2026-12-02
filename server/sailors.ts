// The Night Sailors: winter spirits who live on the Global Ring and keep the
// sea moving. They are characters in the game world, never presented as people:
// every island, wish and journey of theirs carries a spirit badge, and they are
// left out of the head counts (islands lit, countries, lantern keepers).

export interface Sailor {
  id: string; // fixed, so they keep their place on the ring across restarts
  name: string;
  glyph: SailorGlyph;
}

export type SailorGlyph = "lantern" | "ferryman" | "tide" | "ember" | "owl" | "aurora" | "bell" | "fox" | "starling" | "pine";

export const SAILORS: readonly Sailor[] = [
  { id: "spirit-frost-lantern", name: "Frost Lantern", glyph: "lantern" },
  { id: "spirit-ferryman", name: "The Ferryman of Snow", glyph: "ferryman" },
  { id: "spirit-old-tide", name: "Old Tide", glyph: "tide" },
  { id: "spirit-ember", name: "Ember of the North", glyph: "ember" },
  { id: "spirit-lamplight-owl", name: "The Lamplight Owl", glyph: "owl" },
  { id: "spirit-aurora", name: "Mother Aurora", glyph: "aurora" },
  { id: "spirit-quiet-bell", name: "The Quiet Bell", glyph: "bell" },
  { id: "spirit-driftwood-fox", name: "Driftwood Fox", glyph: "fox" },
  { id: "spirit-starling", name: "Starling of the Long Night", glyph: "starling" },
  { id: "spirit-pine-keeper", name: "The Pine Keeper", glyph: "pine" },
];

export const SAILOR_GEO = { country: "The Night Sea", countryCode: "SEA", city: "" } as const;

/** Who the sailors send their gifts to. Places and kinds of people, never named individuals. */
export const SAILOR_RECIPIENTS = [
  "whoever is awake tonight",
  "the one who left a light on",
  "all who are far from home",
  "the lighthouse keepers",
  "the night-shift nurses",
  "the last bus driver",
  "anyone waiting at an airport",
  "the harbour children",
  "the bakers up before dawn",
  "the first traveller home",
  "everyone eating alone tonight",
  "the ones who sing off-key",
  "the snow-plough drivers",
  "the shepherds on the hill",
  "whoever needs it most",
  "the old fishermen",
  "the new parents, awake again",
  "the person who forgot their scarf",
  "the ones who are missing someone",
  "the town that lost its power",
];

/** Short wishes, drawn from a shuffled deck so none repeats until all have been used. */
export const SAILOR_WISHES = [
  "May the road home be shorter than you remember.",
  "I carried this past the ice. It is still warm.",
  "Let tonight be gentle with you.",
  "A little light, folded small, for the dark weeks.",
  "May someone hold the door, and the moment.",
  "The tide brought this. The tide remembers you.",
  "Sleep well. The sea is keeping watch.",
  "May your window be the bright one on the street.",
  "I tied this on under a sky full of green fire.",
  "For the cold hands: something to hold.",
  "May you be missed only a little, and loved a lot.",
  "Here is a quiet hour, unspent. It is yours.",
  "The bells rang once for you, very softly.",
  "May the kettle sing before you ask it to.",
  "I found this wish frozen in a wave. I thawed it for you.",
  "May the year ahead know your name and be kind.",
  "From the far edge of winter: hold on, spring is rowing.",
  "Every lantern on this sea is lit for someone. This one is yours.",
  "May you laugh until the soup goes cold.",
  "The stars asked me to say: they see you.",
  "A warm stone from a cold shore, for your pocket.",
  "May your letters arrive and your worries get lost.",
  "I sailed slowly so this wish could gather snow.",
  "May there be bread, and someone to tear it with.",
  "Rest. The ferry will wait.",
  "For the long night: a short, bright story.",
  "May your footsteps always find the dry stones.",
  "Old Tide says: what goes out comes back fuller.",
  "May the people you've lost visit you in good dreams.",
  "A pinch of north wind, for courage.",
  "May the music find you in the supermarket at just the right moment.",
  "Let this be the winter you are easy on yourself.",
  "I whispered your name to the pines. They bowed.",
  "May your boots be warm and your plans be loose.",
  "Something sweet is on its way. This is the ribbon.",
  "May you hear good news before breakfast.",
  "The owl kept the lamp lit. Come in from the cold.",
  "For whoever needs it: you are doing better than you think.",
  "May a stranger's kindness surprise you twice this year.",
  "This wish has crossed nine dark harbours to reach you.",
  "May the hard thing get easier, slowly, then all at once.",
  "Ember sends a spark. Keep it somewhere dry.",
  "May the house be loud with the right people.",
  "Let the snow cover what you'd rather forget.",
  "I tied a knot of starlight here. Pull it when you're tired.",
  "May you never run out of reasons to come home.",
  "Here is calm water, all the way to the horizon.",
  "May your oldest friend call this week.",
  "A small fire, a full cup, a long talk.",
  "The ferryman takes no fare tonight. Ride free.",
  "May every year give you one perfect snowfall.",
  "Wishing you the kind of tired that comes after a good day.",
  "I've been carrying this since the first frost. It's for you.",
  "May the lights on the hill be the ones waiting for you.",
  "The fox says: there's always a warm way through.",
  "Let someone else do the washing-up tonight.",
  "May you be the reason someone keeps going.",
  "A wish, salted by the sea, sweetened by the journey.",
  "May midwinter turn, and take your sorrows with it.",
  "Go gently. The whole sea is on your side.",
];
