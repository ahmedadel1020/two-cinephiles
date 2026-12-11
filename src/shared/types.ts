export type MoodId = 'any' | 'indie' | 'horror' | 'classics' | 'scifi' | 'new';

export type GameKind = 'hottake' | 'trivia' | 'rank' | 'guess' | 'rps';

export interface ChatReplyRef {
  id: string;
  sender: 'you' | 'stranger';
  text: string;
}

export interface MessageReaction {
  emoji: string;
  count: number;
  mine: boolean;
}

export interface ChatLine {
  id: string;
  sender: 'you' | 'stranger' | 'system';
  text: string;
  ts: number;
  replyTo?: ChatReplyRef | null;
  reactions?: MessageReaction[];
}

export type GameActionPayload =
  | { type: 'hottake_vote'; stance: 'agree' | 'disagree' | 'nuanced' }
  | { type: 'trivia_pick'; optionIndex: number }
  | { type: 'rank_place'; slot: number }
  | { type: 'guess_submit'; guess: string }
  | { type: 'guess_clue' }
  | { type: 'guess_reveal' }
  | { type: 'rps_pick'; choice: 'rock' | 'paper' | 'scissors' };

export type PublicGameView =
  | {
      kind: 'hottake';
      id: string;
      prompt: string;
      myVote: 'agree' | 'disagree' | 'nuanced' | null;
      partnerVoted: boolean;
      partnerVote: 'agree' | 'disagree' | 'nuanced' | null;
      revealed: boolean;
    }
  | {
      kind: 'trivia';
      id: string;
      question: string;
      options: string[];
      myPick: number | null;
      partnerPicked: boolean;
      partnerPick: number | null;
      correctIndex: number | null;
      fact: string | null;
      revealed: boolean;
    }
  | {
      kind: 'rank';
      id: string;
      round: number;
      totalRounds: number;
      currentItem: string | null;
      myBoard: (string | null)[];
      partnerPlacedCurrent: boolean;
      partnerBoard: (string | null)[] | null;
      completed: boolean;
    }
  | {
      kind: 'guess';
      id: string;
      clues: string[];
      revealedClues: number;
      maxClues: number;
      attempts: number;
      solvedBy: 'you' | 'stranger' | 'revealed' | null;
      answer: string | null;
      lastWrongGuess: string | null;
    }
  | {
      kind: 'rps';
      id: string;
      myPick: 'rock' | 'paper' | 'scissors' | null;
      partnerPicked: boolean;
      partnerPick: 'rock' | 'paper' | 'scissors' | null;
      outcome: 'win' | 'lose' | 'tie' | null;
      revealed: boolean;
    };

export interface GameScore {
  you: number;
  stranger: number;
}

export type ClientMessage =
  | { type: 'join'; mood?: MoodId; spoilerFree?: boolean }
  | { type: 'widen' }
  | { type: 'chat'; text: string; replyToId?: string }
  | { type: 'react'; messageId: string; emoji: string }
  | { type: 'skip' }
  | { type: 'next_icebreaker' }
  | { type: 'report'; reason?: string }
  | { type: 'game_start'; kind: GameKind }
  | { type: 'game_action'; action: GameActionPayload }
  | { type: 'ping' };

export type ServerMessage =
  | { type: 'hello'; browserId: string; country: string; online: number }
  | { type: 'online'; online: number }
  | { type: 'waiting'; mood: MoodId; spoilerFree: boolean }
  | {
      type: 'matched';
      roomId: string;
      partnerCountry: string;
      mood: MoodId;
      spoilerFree: boolean;
      icebreaker: string;
      resumed?: boolean;
      recentMessages?: ChatLine[];
      activeGame?: PublicGameView | null;
      scores?: GameScore;
    }
  | { type: 'chat'; line: ChatLine }
  | { type: 'reaction'; messageId: string; reactions: MessageReaction[] }
  | { type: 'icebreaker'; text: string }
  | { type: 'game_state'; game: PublicGameView; scores?: GameScore }
  | { type: 'partner_left'; reason: 'skipped' | 'disconnected' | 'reported' }
  | { type: 'banned'; until: number; reason: string }
  | { type: 'error'; code: string; message: string }
  | { type: 'pong' };
