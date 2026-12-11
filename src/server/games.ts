import crypto from 'node:crypto';
import type { GameActionPayload, GameKind, PublicGameView } from '../shared/types.js';
import { GUESS_BANK, HOT_TAKES, TRIVIA_BANK, pickRandom, pickRankDeck } from './filmData.js';

export type PlayerSlot = 0 | 1;

export type RoomGameState =
  | {
      kind: 'hottake';
      id: string;
      prompt: string;
      votes: [null | 'agree' | 'disagree' | 'nuanced', null | 'agree' | 'disagree' | 'nuanced'];
    }
  | {
      kind: 'trivia';
      id: string;
      question: string;
      options: [string, string, string, string];
      correctIndex: 0 | 1 | 2 | 3;
      fact: string;
      picks: [number | null, number | null];
      scored?: boolean;
    }
  | {
      kind: 'rank';
      id: string;
      items: string[];
      round: number; // 0..4 while playing, 5 when done
      boards: [(string | null)[], (string | null)[]];
      placedThisRound: [boolean, boolean];
    }
  | {
      kind: 'guess';
      id: string;
      title: string;
      aliases: string[];
      clues: [string, string, string];
      revealedClues: number;
      attempts: number;
      solvedBy: PlayerSlot | 'revealed' | null;
      lastWrongGuess: string | null;
      scored?: boolean;
    }
  | {
      kind: 'rps';
      id: string;
      picks: [null | 'rock' | 'paper' | 'scissors', null | 'rock' | 'paper' | 'scissors'];
      scored?: boolean;
    };

export function createGameState(kind: GameKind): RoomGameState {
  const id = crypto.randomUUID();
  switch (kind) {
    case 'hottake':
      return {
        kind: 'hottake',
        id,
        prompt: pickRandom(HOT_TAKES),
        votes: [null, null],
      };
    case 'trivia': {
      const item = pickRandom(TRIVIA_BANK);
      return {
        kind: 'trivia',
        id,
        question: item.question,
        options: item.options,
        correctIndex: item.correctIndex,
        fact: item.fact,
        picks: [null, null],
      };
    }
    case 'rank': {
      const deck = pickRankDeck();
      return {
        kind: 'rank',
        id,
        items: deck,
        round: 0,
        boards: [
          [null, null, null, null, null],
          [null, null, null, null, null],
        ],
        placedThisRound: [false, false],
      };
    }
    case 'guess': {
      const item = pickRandom(GUESS_BANK);
      return {
        kind: 'guess',
        id,
        title: item.title,
        aliases: item.aliases,
        clues: item.clues,
        revealedClues: 1,
        attempts: 0,
        solvedBy: null,
        lastWrongGuess: null,
      };
    }
    case 'rps':
      return {
        kind: 'rps',
        id,
        picks: [null, null],
      };
  }
}

export function normalizeTitle(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’`":;,.!?()-]/g, ' ')
    .replace(/^(the|a|an)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function applyGameAction(
  state: RoomGameState,
  slot: PlayerSlot,
  action: GameActionPayload,
): boolean {
  const other: PlayerSlot = slot === 0 ? 1 : 0;

  if (state.kind === 'hottake' && action.type === 'hottake_vote') {
    if (state.votes[0] !== null && state.votes[1] !== null) return false;
    state.votes[slot] = action.stance;
    return true;
  }

  if (state.kind === 'trivia' && action.type === 'trivia_pick') {
    if (action.optionIndex < 0 || action.optionIndex > 3) return false;
    if (state.picks[0] !== null && state.picks[1] !== null) return false;
    state.picks[slot] = action.optionIndex;
    return true;
  }

  if (state.kind === 'rank' && action.type === 'rank_place') {
    if (state.round >= state.items.length) return false;
    if (state.placedThisRound[slot]) return false;
    if (action.slot < 0 || action.slot >= state.items.length) return false;
    if (state.boards[slot][action.slot] !== null) return false;

    state.boards[slot][action.slot] = state.items[state.round];
    state.placedThisRound[slot] = true;

    if (state.placedThisRound[other]) {
      state.round += 1;
      state.placedThisRound = [false, false];
    }
    return true;
  }

  if (state.kind === 'guess') {
    if (state.solvedBy !== null) return false;

    if (action.type === 'guess_clue') {
      if (state.revealedClues >= state.clues.length) return false;
      state.revealedClues += 1;
      return true;
    }

    if (action.type === 'guess_reveal') {
      state.solvedBy = 'revealed';
      state.revealedClues = state.clues.length;
      return true;
    }

    if (action.type === 'guess_submit') {
      const cleaned = normalizeTitle(action.guess);
      if (!cleaned) return false;
      state.attempts += 1;
      const isMatch =
        cleaned === normalizeTitle(state.title) ||
        state.aliases.some((alias) => normalizeTitle(alias) === cleaned);
      if (isMatch) {
        state.solvedBy = slot;
        state.lastWrongGuess = null;
      } else {
        state.lastWrongGuess = action.guess.trim().slice(0, 60);
      }
      return true;
    }
  }

  if (state.kind === 'rps' && action.type === 'rps_pick') {
    if (state.picks[0] !== null && state.picks[1] !== null) return false;
    if (action.choice !== 'rock' && action.choice !== 'paper' && action.choice !== 'scissors') {
      return false;
    }
    state.picks[slot] = action.choice;
    return true;
  }

  return false;
}

export function rpsOutcome(
  mine: 'rock' | 'paper' | 'scissors',
  theirs: 'rock' | 'paper' | 'scissors',
): 'win' | 'lose' | 'tie' {
  if (mine === theirs) return 'tie';
  if (
    (mine === 'rock' && theirs === 'scissors') ||
    (mine === 'paper' && theirs === 'rock') ||
    (mine === 'scissors' && theirs === 'paper')
  ) {
    return 'win';
  }
  return 'lose';
}

export function settleCompetitiveScore(state: RoomGameState): [number, number] | null {
  if (state.kind === 'trivia') {
    if (state.scored || state.picks[0] === null || state.picks[1] === null) return null;
    state.scored = true;
    return [
      state.picks[0] === state.correctIndex ? 1 : 0,
      state.picks[1] === state.correctIndex ? 1 : 0,
    ];
  }
  if (state.kind === 'guess') {
    if (state.scored || state.solvedBy === null) return null;
    state.scored = true;
    if (state.solvedBy === 0) return [1, 0];
    if (state.solvedBy === 1) return [0, 1];
    return [0, 0];
  }
  if (state.kind === 'rps') {
    if (state.scored || state.picks[0] === null || state.picks[1] === null) return null;
    state.scored = true;
    const res = rpsOutcome(state.picks[0], state.picks[1]);
    if (res === 'win') return [1, 0];
    if (res === 'lose') return [0, 1];
    return [0, 0];
  }
  return null;
}

export function toPublicGameView(state: RoomGameState, viewerSlot: PlayerSlot): PublicGameView {
  const other: PlayerSlot = viewerSlot === 0 ? 1 : 0;

  switch (state.kind) {
    case 'hottake': {
      const revealed = state.votes[0] !== null && state.votes[1] !== null;
      return {
        kind: 'hottake',
        id: state.id,
        prompt: state.prompt,
        myVote: state.votes[viewerSlot],
        partnerVoted: state.votes[other] !== null,
        partnerVote: revealed ? state.votes[other] : null,
        revealed,
      };
    }
    case 'trivia': {
      const revealed = state.picks[0] !== null && state.picks[1] !== null;
      return {
        kind: 'trivia',
        id: state.id,
        question: state.question,
        options: [...state.options],
        myPick: state.picks[viewerSlot],
        partnerPicked: state.picks[other] !== null,
        partnerPick: revealed ? state.picks[other] : null,
        correctIndex: revealed ? state.correctIndex : null,
        fact: revealed ? state.fact : null,
        revealed,
      };
    }
    case 'rank': {
      const completed = state.round >= state.items.length;
      return {
        kind: 'rank',
        id: state.id,
        round: Math.min(state.round + 1, state.items.length),
        totalRounds: state.items.length,
        currentItem: completed ? null : state.items[state.round],
        myBoard: [...state.boards[viewerSlot]],
        partnerPlacedCurrent: completed ? true : state.placedThisRound[other],
        partnerBoard: completed ? [...state.boards[other]] : null,
        completed,
      };
    }
    case 'guess': {
      const finished = state.solvedBy !== null;
      const solvedBy =
        state.solvedBy === null
          ? null
          : state.solvedBy === 'revealed'
            ? 'revealed'
            : state.solvedBy === viewerSlot
              ? 'you'
              : 'stranger';
      return {
        kind: 'guess',
        id: state.id,
        clues: state.clues.slice(0, state.revealedClues),
        revealedClues: state.revealedClues,
        maxClues: state.clues.length,
        attempts: state.attempts,
        solvedBy,
        answer: finished ? state.title : null,
        lastWrongGuess: state.lastWrongGuess,
      };
    }
    case 'rps': {
      const myPick = state.picks[viewerSlot];
      const theirPick = state.picks[other];
      const revealed = myPick !== null && theirPick !== null;
      return {
        kind: 'rps',
        id: state.id,
        myPick,
        partnerPicked: theirPick !== null,
        partnerPick: revealed ? theirPick : null,
        outcome: revealed ? rpsOutcome(myPick, theirPick) : null,
        revealed,
      };
    }
  }
}
