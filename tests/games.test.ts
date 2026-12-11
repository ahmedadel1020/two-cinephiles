import { describe, expect, it } from 'vitest';
import { RANK_DECKS, RANK_MOVIE_POOL, pickRankDeck } from '../src/server/filmData.js';
import { applyGameAction, createGameState, normalizeTitle, toPublicGameView } from '../src/server/games.js';

describe('cinephile games engine', () => {
  it('hides hottake votes until both players vote, then reveals both', () => {
    const state = createGameState('hottake');
    expect(applyGameAction(state, 0, { type: 'hottake_vote', stance: 'agree' })).toBe(true);

    const p0Before = toPublicGameView(state, 0);
    const p1Before = toPublicGameView(state, 1);
    expect(p0Before.kind).toBe('hottake');
    expect(p1Before.kind).toBe('hottake');
    if (p0Before.kind === 'hottake' && p1Before.kind === 'hottake') {
      expect(p0Before.revealed).toBe(false);
      expect(p1Before.partnerVoted).toBe(true);
      expect(p1Before.partnerVote).toBeNull();
    }

    expect(applyGameAction(state, 1, { type: 'hottake_vote', stance: 'disagree' })).toBe(true);
    const p0After = toPublicGameView(state, 0);
    if (p0After.kind === 'hottake') {
      expect(p0After.revealed).toBe(true);
      expect(p0After.myVote).toBe('agree');
      expect(p0After.partnerVote).toBe('disagree');
    }
  });

  it('reveals trivia answer and fact only after both players pick', () => {
    const state = createGameState('trivia');
    expect(applyGameAction(state, 0, { type: 'trivia_pick', optionIndex: 1 })).toBe(true);

    const hidden = toPublicGameView(state, 0);
    if (hidden.kind === 'trivia') {
      expect(hidden.revealed).toBe(false);
      expect(hidden.correctIndex).toBeNull();
      expect(hidden.fact).toBeNull();
    }

    expect(applyGameAction(state, 1, { type: 'trivia_pick', optionIndex: 2 })).toBe(true);
    const shown = toPublicGameView(state, 1);
    if (shown.kind === 'trivia') {
      expect(shown.revealed).toBe(true);
      expect(shown.correctIndex).not.toBeNull();
      expect(shown.fact).toBeTruthy();
      expect(shown.partnerPick).toBe(1);
    }
  });

  it('advances blind ranking rounds when both place and prevents duplicate slot placement', () => {
    const state = createGameState('rank');
    expect(applyGameAction(state, 0, { type: 'rank_place', slot: 0 })).toBe(true);
    // Cannot place twice in the same round
    expect(applyGameAction(state, 0, { type: 'rank_place', slot: 1 })).toBe(false);
    expect(applyGameAction(state, 1, { type: 'rank_place', slot: 4 })).toBe(true);

    // Round 2: slot 0 is already taken for player 0
    expect(applyGameAction(state, 0, { type: 'rank_place', slot: 0 })).toBe(false);

    // Finish remaining 4 rounds
    for (let r = 1; r < 5; r++) {
      expect(applyGameAction(state, 0, { type: 'rank_place', slot: r })).toBe(true);
      expect(applyGameAction(state, 1, { type: 'rank_place', slot: 4 - r })).toBe(true);
    }

    const done = toPublicGameView(state, 0);
    if (done.kind === 'rank') {
      expect(done.completed).toBe(true);
      expect(done.partnerBoard).not.toBeNull();
      expect(done.myBoard.every(Boolean)).toBe(true);
      expect(done.partnerBoard?.every(Boolean)).toBe(true);
    }
  });

  it('normalizes guess-the-film titles and reveals progressive clues', () => {
    expect(normalizeTitle('The Shining!')).toBe('shining');
    const state = createGameState('guess');
    if (state.kind !== 'guess') throw new Error('expected guess');

    expect(applyGameAction(state, 0, { type: 'guess_clue' })).toBe(true);
    expect(state.revealedClues).toBe(2);

    expect(applyGameAction(state, 0, { type: 'guess_submit', guess: 'Wrong Movie' })).toBe(true);
    expect(state.solvedBy).toBeNull();
    expect(state.lastWrongGuess).toBe('Wrong Movie');

    expect(applyGameAction(state, 1, { type: 'guess_submit', guess: state.title })).toBe(true);
    const view0 = toPublicGameView(state, 0);
    const view1 = toPublicGameView(state, 1);
    if (view0.kind === 'guess' && view1.kind === 'guess') {
      expect(view0.solvedBy).toBe('stranger');
      expect(view1.solvedBy).toBe('you');
      expect(view0.answer).toBe(state.title);
    }
  });

  it('provides at least 20 blind ranking decks and always draws 5 unique items', () => {
    expect(RANK_DECKS.length).toBeGreaterThanOrEqual(20);
    expect(RANK_MOVIE_POOL.length).toBeGreaterThanOrEqual(40);
    for (let i = 0; i < 20; i++) {
      const deck = pickRankDeck();
      expect(deck).toHaveLength(5);
      expect(new Set(deck).size).toBe(5);
    }
  });

  it('plays rock paper scissors secretly until both pick, then computes outcome', () => {
    const state = createGameState('rps');
    expect(applyGameAction(state, 0, { type: 'rps_pick', choice: 'rock' })).toBe(true);

    const before0 = toPublicGameView(state, 0);
    const before1 = toPublicGameView(state, 1);
    if (before0.kind === 'rps' && before1.kind === 'rps') {
      expect(before0.revealed).toBe(false);
      expect(before1.partnerPicked).toBe(true);
      expect(before1.partnerPick).toBeNull();
    }

    expect(applyGameAction(state, 1, { type: 'rps_pick', choice: 'scissors' })).toBe(true);
    const after0 = toPublicGameView(state, 0);
    const after1 = toPublicGameView(state, 1);
    if (after0.kind === 'rps' && after1.kind === 'rps') {
      expect(after0.revealed).toBe(true);
      expect(after0.outcome).toBe('win');
      expect(after1.outcome).toBe('lose');
      expect(after0.partnerPick).toBe('scissors');
    }
  });
});
