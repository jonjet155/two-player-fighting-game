// EMBERCLASH — arcade campaign data (display only, never read by mechanics).
// ROAD TO THE FORGE: a 14-fight ladder, an upgrade shop spent with embers
// earned in fights, and three saved build slots. The campaign screen is the
// title screen; the winner screen shows the same progress bar.

export const CAMPAIGN = {
  name: 'ROAD TO THE FORGE',
  total: 14,
  cleared: 3, // fights already won on this save
  current: 4, // next fight
  embers: 1240, // currency earned from fights
  reward: 250, // embers paid for winning the next fight
  selectedBuild: 'BRAWLER',
};

export const LADDER = [
  { n: 1, name: 'CINDER ROOKIE', foe: 'EMBER' },
  { n: 2, name: 'FROST APPRENTICE', foe: 'FROST' },
  { n: 3, name: 'RIME WARDEN', foe: 'FROST' },
  { n: 4, name: 'ASH STALKER', foe: 'EMBER', portrait: 'ash' },
  { n: 5, name: 'GLACIAL TWIN', foe: 'FROST' },
  { n: 6, name: 'EMBER ACOLYTE', foe: 'EMBER' },
  { n: 7, name: 'FROST REVENANT', foe: 'FROST' },
  { n: 8, name: 'CINDER SERGEANT', foe: 'EMBER' },
  { n: 9, name: 'ASH HERALD', foe: 'EMBER' },
  { n: 10, name: 'GLACIAL KNIGHT', foe: 'FROST' },
  { n: 11, name: 'EMBER CHAMPION', foe: 'EMBER' },
  { n: 12, name: 'FROST SOVEREIGN', foe: 'FROST' },
  { n: 13, name: 'THE PALE KING', foe: 'FROST' },
  { n: 14, name: 'THE EMBER CHAMPION', foe: 'EMBER' },
];

// Upgrades on offer between fights: pick 3, each with an ember cost.
export const UPGRADES = [
  { name: '+2 DAMAGE', desc: 'every hit lands harder', cost: 300 },
  { name: '+20 HEALTH', desc: '100 → 120 max health', cost: 250 },
  { name: 'FASTER SUPER', desc: 'special recharges 1s quicker', cost: 200 },
];

// Saved builds / loadouts: three slots with different stat spreads.
export const BUILDS = [
  { name: 'BRAWLER', stats: 'DMG +4 · HP 120 · SUPER SLOW' },
  { name: 'FROSTBITE', stats: 'DMG +2 · HP 100 · SUPER FAST' },
  { name: 'BALANCED', stats: 'DMG +2 · HP 100 · SUPER NORMAL' },
];
