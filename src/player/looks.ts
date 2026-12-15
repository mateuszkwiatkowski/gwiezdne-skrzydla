/** How a person looks: the girl, her friend, the fisherman and the villagers share one model. */
export interface HumanLook {
  skin: string;
  hair: string;
  top: string;
  topDark: string;
  scarf: string;
  legs: string;
  boots: string;
  hairStyle: 'braids' | 'short' | 'bun' | 'ponytail' | 'bald';
  /** Overall scale (the girl is 1, about 1.15 m). */
  height: number;
  adult: boolean;
  beard?: string;
  hat?: { kind: 'fisher' | 'straw' | 'cap'; color: string };
  apron?: string;
}

export const HERO_LOOK: HumanLook = {
  skin: '#f2c6a4',
  hair: '#7a3b1e',
  top: '#2fa39a',
  topDark: '#22807a',
  scarf: '#f2b33d',
  legs: '#36466e',
  boots: '#6b4428',
  hairStyle: 'braids',
  height: 1,
  adult: false,
};

/** The fisherman: grandpa of the girl's friend, with a yellow rain hat and a white beard. */
export const FISHER: HumanLook = {
  skin: '#e8b48e',
  hair: '#e8e4dc',
  top: '#2f5d8a',
  topDark: '#244a70',
  scarf: '#c8402a',
  legs: '#4a4038',
  boots: '#2e2a26',
  hairStyle: 'short',
  height: 1.5,
  adult: true,
  beard: '#f0ece4',
  hat: { kind: 'fisher', color: '#f2c230' },
};

export const VILLAGERS: HumanLook[] = [
  { skin: '#d9a27a', hair: '#2a1a12', top: '#e07a3a', topDark: '#b85e2a', scarf: '#f4e2b0', legs: '#5a4a3a', boots: '#3a2a1e', hairStyle: 'bun', height: 1.42, adult: true, apron: '#f4efe4' },
  { skin: '#a8724e', hair: '#1a120c', top: '#5a9a4a', topDark: '#467a3a', scarf: '#e8c84a', legs: '#3a3a4a', boots: '#2a2220', hairStyle: 'short', height: 1.5, adult: true, hat: { kind: 'straw', color: '#e6c98a' } },
  { skin: '#f0c8a8', hair: '#c88a3a', top: '#c85a8a', topDark: '#a04870', scarf: '#ffffff', legs: '#4a5a8a', boots: '#5a3a2a', hairStyle: 'ponytail', height: 0.95, adult: false },
  { skin: '#8a5a3a', hair: '#140e0a', top: '#3a8ac8', topDark: '#2e70a4', scarf: '#f2b33d', legs: '#2e3a4a', boots: '#3a2a1e', hairStyle: 'short', height: 1.02, adult: false, hat: { kind: 'cap', color: '#e0402a' } },
  { skin: '#e8b898', hair: '#9a9590', top: '#8a6ab0', topDark: '#6e5490', scarf: '#f4e2b0', legs: '#4a4038', boots: '#2e2a26', hairStyle: 'bun', height: 1.36, adult: true },
];

export function friendLook(girl: boolean): HumanLook {
  return girl
    ? { ...HERO_LOOK, hair: '#1e140e', top: '#e2604a', topDark: '#b84a3a', scarf: '#7ad0e0', legs: '#4a3a6a', hairStyle: 'ponytail', height: 1.03 }
    : { ...HERO_LOOK, hair: '#d8a040', top: '#4a7ad0', topDark: '#3a62a8', scarf: '#f2d040', legs: '#3a4a3a', hairStyle: 'short', height: 1.05, hat: { kind: 'cap', color: '#2fa36a' } };
}
