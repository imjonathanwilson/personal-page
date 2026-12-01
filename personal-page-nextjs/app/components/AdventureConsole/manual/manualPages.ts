import type { PlateId } from "./plates";

export type ManualBlock =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "ascii"; art: string; label: string; caption?: string }
  | { kind: "plate"; plate: PlateId; caption?: string }
  | { kind: "table"; columns: string[]; rows: string[][] }
  | { kind: "transcript"; lines: string[] }
  | { kind: "tip"; text: string };

export interface ManualPage {
  id: string;
  title: string;
  blocks: ManualBlock[];
}

const GREAT_LAMP_ART = String.raw`
               ||
               ||
           .---||---.
          /    ||    \
         |   .-''-.   |
         |  (  /\  )  |
         |  (  \/  )  |
         |   '-..-'   |
          \___________/
    /\                    /\
   /  \   /\        /\   /  \
  /    \_/  \      /  \_/    \
 /  /\      \      /      /\  \
/__/  \______\_  _/______/  \__\
`;

const RULE_ART = String.raw`
*--------------------------------------*
|  . . . . . . . . . . . . . . . . . . |
*--------------------------------------*
`;

const LANTERN_ART = String.raw`
        _
       (_)
     .-"""-.
    /  _|_  \
   |  / | \  |
   | |  ^  | |
   | |  ^  | |
   |  \_|_/  |
    \_______/
    [=======]
`;

const MOTH_ART = String.raw`
        \    /
         \  /
  .-""-.  \/  .-""-.
 /  .-. \ || / .-.  \
|  ( o ) \||/ ( o )  |
 \  '-'  /||\  '-'  /
  '-.__ / || \ __.-'
    '--. || .--'
       \||/
        ''
`;

const MAP_ART = String.raw`
                    N
                    ^
                    |
             +--------------+
             | LANTERN HALL |
             +------+-------+
                    |
 +--------+  +------+--------+  +--------+
 | LODGE  +--+ WINDWARD PASS +--+ CAIRN  |
 +--------+  +---------------+  +--------+
                  (start)
`;

const SAMPLE_MAP_NOTE = "A map of the three rooms and the road";

export const MANUAL_PAGES: ManualPage[] = [
  {
    id: "cover",
    title: "Cover",
    blocks: [
      { kind: "heading", text: "LANTERNFALL" },
      { kind: "paragraph", text: "An adventure beneath Tallow Pass." },
      {
        kind: "ascii",
        art: GREAT_LAMP_ART,
        label: "The Great Lamp of Tallow Pass in its iron cage, between two mountains",
      },
      { kind: "paragraph", text: "Instruction manual, first edition. Keep it near the lantern." },
      {
        kind: "ascii",
        art: RULE_ART,
        label: "A decorative rule",
      },
    ],
  },
  {
    id: "story",
    title: "The Story So Far",
    blocks: [
      { kind: "heading", text: "The Story So Far" },
      {
        kind: "paragraph",
        text: "For three hundred winters the Wickwrights kept the Great Lamp of Tallow Pass burning. Travellers steered by it, and carters called it the only honest light between the two valleys.",
      },
      {
        kind: "paragraph",
        text: "Nine winters ago its chain broke and the Lamp fell. People call that day Lanternfall. The pass road has been quiet since, and the guild is down to one apprentice.",
      },
      { kind: "plate", plate: "windwardPass", caption: "Windward Pass. The bracket is still there." },
      {
        kind: "paragraph",
        text: "That apprentice is you. The old tales say the Lamp will burn again if its eleven keepings are carried home from the caves beneath it, but they never say what the keepings are or where to find them. You have a thick coat, a stubborn streak and a lodge with a lantern in it.",
      },
      { kind: "paragraph", text: "That will have to do." },
    ],
  },
  {
    id: "talking",
    title: "Talking to the Game",
    blocks: [
      { kind: "heading", text: "Talking to the Game" },
      {
        kind: "paragraph",
        text: "You tell the game what to do in short plain sentences and it tells you what happens. Type a command and press Enter.",
      },
      {
        kind: "transcript",
        lines: ["> take lantern", "Taken.", "> light lantern", "The storm lantern is now lit."],
      },
      {
        kind: "paragraph",
        text: "Put the verb first, then the thing, then a second thing if the verb needs one, as in unlock box with key or put key in box. The game ignores the, a and an. It takes one command at a time.",
      },
      {
        kind: "paragraph",
        text: "Type take all to pick up everything within reach, and drop all to set it down again. The word it means the last thing you named: take lantern, then light it.",
      },
      {
        kind: "paragraph",
        text: "When two things fit your words, the game asks Which do you mean. Answer with one more word from its list and it finishes the sentence for you.",
      },
      {
        kind: "tip",
        text: "Unsure what a word does? Try it. If the game does not know the word, it says so, and nothing you type can break it.",
      },
    ],
  },
  {
    id: "commands",
    title: "Commands at a Glance",
    blocks: [
      { kind: "heading", text: "Commands at a Glance" },
      {
        kind: "table",
        columns: ["Command", "Short", "What it does"],
        rows: [
          ["north, south, east, west", "n, s, e, w", "Walk that way"],
          ["northeast, northwest", "ne, nw", "Walk on the diagonals"],
          ["southeast, southwest", "se, sw", "Walk on the diagonals"],
          ["up, down", "u, d", "Climb or descend"],
          ["look", "l", "See the room again"],
          ["examine thing", "x thing", "Look closely"],
          ["inventory", "i", "List what you carry"],
          ["take, drop", "get, grab", "Pick up or put down (take all, drop all)"],
          ["wait", "z", "Let a turn pass"],
          ["again", "g", "Repeat your last command"],
          ["score", "", "Show your score"],
          ["brief, verbose", "", "Short or long room text"],
          ["save, restore", "", "Use the extra slot"],
          ["restart, quit", "q", "Begin again, or leave"],
          ["help", "", "List the verbs"],
          ["manual", "", "Open this book"],
        ],
      },
      {
        kind: "paragraph",
        text: "Also known to the game: read, open, close, unlock, lock, light, extinguish, put, say, give, throw, attack, eat, drink, fill, pour, push, pull, move, turn, climb, jump, listen, smell and search. Some of them are good for one job only.",
      },
    ],
  },
  {
    id: "light",
    title: "Light and Darkness",
    blocks: [
      { kind: "heading", text: "Light and Darkness" },
      { kind: "plate", plate: "stormLantern", caption: "A storm lantern, trimmed and burning." },
      {
        kind: "paragraph",
        text: "Most of the mountain is dark, and the game will not let you walk into a black room without a flame in your hand.",
      },
      {
        kind: "paragraph",
        text: "The lantern burns tallow, so every turn costs a little of the wick. It warns you more than once as the flame runs low, and the warnings are worth heeding.",
      },
      {
        kind: "paragraph",
        text: "If your light dies far from home and you fall in the dark, hands you do not see carry you back. You wake in Lantern Hall with everything you carried. It costs no points, only some pride.",
      },
      {
        kind: "ascii",
        art: LANTERN_ART,
        label: "A small storm lantern with a lit flame",
      },
    ],
  },
  {
    id: "keepings",
    title: "Keepings and Score",
    blocks: [
      { kind: "heading", text: "Keepings and Score" },
      {
        kind: "paragraph",
        text: "There are eleven keepings. Each belongs to the Lamp and is worth points once it comes home: a keeping scores when you leave it in Lantern Hall. Points are never taken back.",
      },
      {
        kind: "paragraph",
        text: "A few deeds score too, and the game tells you each time your score goes up. The full tally is 150 points.",
      },
      {
        kind: "paragraph",
        text: "Nothing scores in a hurry. Examine whatever the room text mentions, read what you find, and look again.",
      },
      {
        kind: "tip",
        text: "Type score at any time to see your points and the turns you have used.",
      },
    ],
  },
  {
    id: "saving",
    title: "Saving Your Game",
    blocks: [
      { kind: "heading", text: "Saving Your Game" },
      {
        kind: "paragraph",
        text: "The site saves your game in this browser after every command. Close the window, come back tomorrow, and you will be where you stopped.",
      },
      {
        kind: "paragraph",
        text: "The save command keeps one extra slot, handy before anything risky, and restore brings that slot back. Restart begins a fresh game, so think before you type it.",
      },
      {
        kind: "paragraph",
        text: "Saves live only in the browser you used. A different browser, or cleared site data, starts you fresh.",
      },
    ],
  },
  {
    id: "mapping",
    title: "Keeping a Map",
    blocks: [
      { kind: "heading", text: "Keeping a Map" },
      {
        kind: "paragraph",
        text: "Draw a map. Every Wickwright did, and the old ones drew on their cuffs. Put a box for each room and a line for each exit. If two rooms will not line up on paper, trust the exits over the picture.",
      },
      {
        kind: "ascii",
        art: MAP_ART,
        label: SAMPLE_MAP_NOTE,
        caption: "The surface, drawn the way you might draw it.",
      },
      {
        kind: "paragraph",
        text: "Below the hall the mountain goes on for a long way, and it is easy to lose your place.",
      },
    ],
  },
  {
    id: "session",
    title: "A Sample Session",
    blocks: [
      { kind: "heading", text: "A Sample Session" },
      {
        kind: "paragraph",
        text: "These are the first moves of a game, trimmed for the page. Your own words may differ.",
      },
      {
        kind: "transcript",
        lines: [
          "Windward Pass",
          "Snow slides sideways across the road in long dry hisses. Above the mountain's mouth to the north, an empty iron bracket still points down the road.",
          "> w",
          "Wickwrights' Lodge",
          "Pegs line the walls of this low room, and most have stood empty for years.",
          "A storm lantern hangs from a peg by the door, waiting with great patience.",
          "> take lantern",
          "Taken.",
          "> light lantern",
          "The storm lantern is now lit.",
          "[Your score has gone up by 2.]",
          "> e",
          "Windward Pass",
          "> n",
          "Lantern Hall",
          "The mountain hollows into a round hall, its floor worn smooth by a thousand lamplighters' boots.",
        ],
      },
    ],
  },
  {
    id: "colophon",
    title: "Colophon",
    blocks: [
      { kind: "heading", text: "Colophon" },
      {
        kind: "ascii",
        art: MOTH_ART,
        label: "A glim-moth with spread wings",
      },
      { kind: "plate", plate: "glimMoth", caption: "A glim-moth. They like a lit lantern." },
      {
        kind: "paragraph",
        text: "Printed by the Wickwrights' Guild of Tallow Pass in tallow-black ink on lamp-grey paper, and bound with wick.",
      },
      {
        kind: "paragraph",
        text: "If the manual and the mountain disagree, believe the mountain. Good luck, and mind the stairs.",
      },
    ],
  },
];
