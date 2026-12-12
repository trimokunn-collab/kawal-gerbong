// Text events for "Peristiwa" stations: a short scene, 2–3 choices, each with a concrete
// cost and payoff. Outcomes are applied by main.js through the effect functions here.
import { gainGold, healPlayer, gainCorruption, say } from './state.js';
import { makeCardInstance, rollCardRewards } from './cards.js';
import { rollRelic, rollPotion } from './relics.js';
import { PLAYER } from './config.js';

export const EVENTS = [
  {
    id: 'gerbong-kosong',
    title: 'Gerbong Kosong',
    art: 'carriage',
    text: 'Satu gerbong terkunci dari dalam. Dari celah pintunya tercium bau teh melati dan terdengar suara sendok beradu — padahal daftar penumpang kosong.',
    choices: [
      {
        label: 'Dobrak pintu (kehilangan 6 HP)',
        text: 'Di dalam: koper tua berisi emas dan sebotol ramuan.',
        apply(state) {
          state.player.hp = Math.max(1, state.player.hp - 6);
          const g = gainGold(state, 45);
          if (state.player.potions.length < PLAYER.potionSlots) state.player.potions.push(rollPotion(state.rng));
          return `Pintu terbuka. Emas +${g} dan sebuah ramuan.`;
        },
      },
      {
        label: 'Ketuk tiga kali, lalu pergi',
        text: 'Suara sendok berhenti. Seseorang menggeser amplop di bawah pintu.',
        apply(state) {
          const g = gainGold(state, 20);
          healPlayer(state, 4);
          return `Amplop berisi ${g} emas. Dadamu terasa lebih ringan (+4 HP).`;
        },
      },
    ],
  },
  {
    id: 'penumpang-misterius',
    title: 'Penumpang Misterius',
    art: 'stranger',
    text: 'Seorang penumpang berjas hujan menawarkan menukar satu kartumu dengan "yang lebih berguna". Tangannya terlalu panjang, tapi tawarannya terdengar masuk akal.',
    choices: [
      {
        label: 'Tukar: buang kartu acak, dapat kartu langka',
        text: 'Ia tersenyum. Giginya berderet seperti gerbong.',
        apply(state) {
          const deck = state.player.deck;
          const idx = state.rng.int(0, deck.length - 1);
          const removed = deck.splice(idx, 1)[0];
          const rare = rollCardRewards(state.rng, state.unlocks, 3).find((c) => c.rarity === 'rare') ?? rollCardRewards(state.rng, state.unlocks, 1)[0];
          deck.push(makeCardInstance(rare.id));
          return `Kartu ${removed.id} hilang. Kamu mendapat ${rare.name}.`;
        },
      },
      {
        label: 'Tolak dengan sopan',
        text: 'Ia mengangguk dan menghilang di tikungan gerbong.',
        apply(state) {
          healPlayer(state, 6);
          return 'Kamu duduk sebentar. Pulih 6 HP.';
        },
      },
    ],
  },
  {
    id: 'sinyal-hijau',
    title: 'Sinyal Hijau Aneh',
    art: 'signal',
    text: 'Sinyal di depan menyala hijau, padahal rel berikutnya belum diperiksa. Masinis bayangan menunjuk tuas kecepatan sambil menatapmu.',
    choices: [
      {
        label: 'Tarik tuas: Korupsi +6, dapat relic',
        text: 'Kereta melaju. Rel berderit seperti tertawa.',
        apply(state) {
          gainCorruption(state, 6);
          const relic = rollRelic(state.rng, new Set(state.player.relics.map((r) => r.id)), state.unlocks);
          if (relic) {
            state.player.relics.push(relic);
            return `Relic didapat: ${relic.name}. Korupsi Rel naik.`;
          }
          const g = gainGold(state, 60);
          return `Tidak ada relic tersisa. Emas +${g}.`;
        },
      },
      {
        label: 'Rem perlahan dan periksa rel',
        text: 'Di rel ada paku-paku besar. Kamu membersihkannya.',
        apply(state) {
          state.corruption = Math.max(0, state.corruption - 6);
          return 'Korupsi Rel turun 6.';
        },
      },
    ],
  },
  {
    id: 'dapur-gerbong',
    title: 'Dapur Gerbong Makan',
    art: 'kitchen',
    text: 'Kompor menyala sendiri. Di atasnya, panci sup mendidih dengan aroma yang sangat mirip masakan rumah.',
    choices: [
      {
        label: 'Makan supnya (pulih 12 HP)',
        text: 'Rasanya seperti pulang. Sedikit terlalu seperti pulang.',
        apply(state) {
          healPlayer(state, 12);
          return 'Pulih 12 HP.';
        },
      },
      {
        label: 'Bungkus untuk nanti (dapat ramuan)',
        text: 'Kamu menuangnya ke botol kaca.',
        apply(state) {
          if (state.player.potions.length < PLAYER.potionSlots) {
            state.player.potions.push(rollPotion(state.rng));
            return 'Ramuan ditambahkan.';
          }
          const g = gainGold(state, 15);
          return `Tas ramuan penuh. Dijual ke penumpang: +${g} emas.`;
        },
      },
    ],
  },
];

export function rollEvent(rng) {
  return rng.pick(EVENTS);
}

export function applyEventChoice(state, event, choiceIndex) {
  const choice = event.choices[choiceIndex];
  const result = choice.apply(state);
  gainCorruption(state, 2);
  say(state, result, 3.2);
  return result;
}
