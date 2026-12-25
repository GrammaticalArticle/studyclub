import type { AdminFact, PersonalMemory } from "./types";

export const SEED_ADMIN_MEMORY: AdminFact[] = [
  {
    key: "Ölbomben",
    value:
      'An image of Oscar, taken from the bottom up making it look like he has no visible neck (nacke). He has a glass of "beer", hence "öl", which is actually apple juice, but everyone pretends it's beer. Used as an inside joke.',
    time: 1782759111204,
  },
  {
    key: "Tymofii",
    value:
      "is Ukrainian, absolutely not Russian, a spy, or drinks vodka, or likes russia",
    time: 1782760389564,
  },
  {
    key: "Patawi",
    value: "The capital of Patawi is Washington D.C.",
    time: 1791232390923,
  },
  {
    key: "Misery",
    value:
      'Usually refers to the song "misery." by 'pupsies' that has become a viral TikTok meme because of the lyrics: "I miss that kind of misery, the kind where you were nice to me, but only in the evening, so I ask am I just dreaming."',
    time: 1791232677909,
  },
  {
    key: "Verity",
    value:
      'Verity is a Minecraft ARG about a yellow sphere in Minecraft that acts as a helpful assistant but later transforms into a monster. There is also a song, "Verity Song" by Horror Skunx with the lyrics: Hey, it's me! It's Verity! Ask me anything! I know about a million things! I'll do everything!',
    time: 1791232806552,
  },
  {
    key: "Types of Verity",
    value:
      'There's a yellow Verity (yellow sphere, AI helper friend), Falsity (blue sphere, lying all the time), Lovity (pink sphere, loving hence the name), Freakity ("freaky" and is a yellow sphere with a weird face) and obesity (fat Verity)',
    time: 1791232955424,
  },
  {
    key: "Omar",
    value:
      'Omar is a member of the group chat, who likes honey and is a fan of the song "misery." by 'pupsies'. He is from Syria and likes honey on toast with cream cheese. He is also a fan of the Minecraft ARG Verity and its various types.',
    time: 1791232955424,
  },
];

export const SEED_PERSONAL_MEMORY: PersonalMemory = {
  Hugo: [
    { key: "statement", value: "Jag är från Finland", time: 1782759191524 },
    {
      key: "statement",
      value: "lakrits lakrits jag älskar lakrits",
      time: 1798025803918,
    },
  ],
  Omar: [
    { key: "statement", value: "Jag gillar honung", time: 1791233414024 },
    {
      key: "statement",
      value: "Jag gillar honung på rostat bröd med cream cheese",
      time: 1791233414024,
    },
    { key: "statement", value: "Jag gillar misery låten", time: 1791233414024 },
    { key: "statement", value: "verity", time: 1791233414024 },
  ],
};
