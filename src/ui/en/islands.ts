/** English text for the islands over the sea. Same shape as `../stringsIslands.ts`. */
import type { Friend } from '../../interaction/IslandQuest';
import type { ISLAND_TEXT } from '../stringsIslands';
import { callName, playerName } from './grammar';

export const ISLANDS_EN: typeof ISLAND_TEXT = {
  talk: { next: 'Next', again: 'Read it again' },
  riddle: {
    ask: 'A riddle! Take your time 🙂',
    right: (a: string) => `Well done! It’s ${a}. Here’s a fish for the dragons! 🐟`,
    almost: 'Nearly! Let’s try again and count together.',
    more: 'Another one!',
    bye: 'Thank you, bye-bye!',
  },
  fisher: {
    name: 'Fisherman Bart',
    icon: '🎣',
    first: [
      'Hello! Where did you come from? Hardly anyone finds our village!',
      'I’m Bart, and I catch fish. Do you like riddles? For every right answer I’ll give you a fish for the dragons 🐟',
    ],
    get greet() {
      return [`Hello${callName()}! Would you like a riddle?`];
    },
    friendLost: (f: Friend, amber: string) => [
      `My ${f.girl ? 'granddaughter' : 'grandson'} ${f.name} flew on ${amber} the dragon to the Crystal Caves in the High Mountains.`,
      `The crystals by the entrance went out and it got dark in there. ${f.name} must be waiting for someone to bring some light.`,
      'The stars on your dragon’s wings glow like a lantern! The way in is at the foot of the highest mountain, by the meadow with the cows.',
    ],
    thanks: (f: Friend) => [`Thank you for bringing ${f.name} home! A riddle?`],
    riddle: 'A riddle!',
    bye: 'Bye-bye!',
    story: 'Tell me again',
  },
  cave: {
    enter: 'Into the cave',
    exit: 'Go outside',
    wake: 'Wake the crystal',
    take: 'Take the Light Crystal',
    hello: 'Hello!',
    highFive: 'High five',
    inside: (d: string) => `${d}’s stars glow like a lantern ✨ Find the sleeping crystals.`,
    sleeping: 'This crystal is asleep… Touch it ✋',
    woke: (n: number) => `The crystal woke up! ${n} / 4 ✨`,
    allAwake: 'All the crystals are glowing! Someone is calling from deep in the cave…',
    calling: (f: Friend) => `You can hear a ${f.girl ? 'girl' : 'boy'}: “Hello! Is anyone there?”`,
    friendLines: (f: Friend, amber: string) => [
      `${f.name}: ${playerName() || 'Is that you'}?! I’m so glad you came! It got so dark…`,
      `${amber} and I were looking for the Light Crystal for Grandpa. It’s in the big hall behind us!`,
      'Let’s take it together and fly out through the hole in the roof. We’ll fly next to you!',
    ],
    freed: (f: Friend) => `${f.name} is with you! 🙌`,
    toLight: 'The Light Crystal is waiting in the big hall ✨',
    tookLight: 'You have the Light Crystal! Let’s fly out! 🐉',
    toVillage: 'Take the Light Crystal to the lighthouse in the hidden village 🏘️',
    findVillage: 'The Light Crystal fits the lighthouse. Look for the hidden village on the jungle island 🌴',
    hintMountain: 'The way into the Crystal Caves is at the foot of the highest mountain 💎',
    flyIn: 'Fly low, straight into the cave entrance at the foot of the highest mountain 💎',
    needDragon: (d: string) => `It’s dark in the cave. Call ${d}, he will light the way 📣`,
  },
  festival: {
    lit: 'The lighthouse is shining again! 🏮',
    lines: (f: Friend) => [
      `The lighthouse is shining! And ${f.name} is back home! ${playerName() ? `${playerName()}, you are` : 'You are'} very brave.`,
      `${f.name}: Thank you! Now we can fly together whenever you like!`,
      `From today the whole village are your friends. Stay for the festival, let’s dance by the fire!`,
    ],
    hurray: 'Hooray!',
    done: 'The lantern festival! The village celebrates all night 🎉',
  },
  village: {
    found: 'You found the hidden village!',
    hint: 'A village is hiding somewhere on this island. Look for it from above 👀',
    fisherHint: 'The fisherman by the jetty has riddles for you 🎣',
    fish: (n: number) => `🐟 × ${n}`,
    feast: 'A dragon feast! Every dragon has had a fish 💛',
    fedFirst: (name: string) => `${name}: yum! 🐟`,
    fedLine: {
      wegielek: (n: string) => `${n} tosses the fish up and catches it in the air!`,
      kropka: () => 'Dot purrs with her eyes closed.',
      pestka: () => 'Pip wants another one!',
      kropelka: () => 'Droplet splashes with joy!',
      wicherek: () => 'Breezy flutters his little wings!',
      spioszek: () => 'Sleepy yawns… a full tummy!',
      perelka: (n: string) => `${n} says thank you and bows.`,
      bursztyn: (n: string) => `${n} swallows the fish in one snap!`,
    },
  },
};
