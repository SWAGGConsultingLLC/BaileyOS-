import type { PublicTally } from './question001';

export type BallotInitial = {
  prompt: string;
  message: string;
  closed: boolean;
  total: number;
  options: PublicTally['options'];
};

/** Server pages call this. It stays out of the client ballot module so the server bundle can run it. */
export function ballotInitial(question: BallotInitial): BallotInitial {
  return {
    prompt: question.prompt,
    message: question.message,
    closed: question.closed,
    total: question.total,
    options: question.options,
  };
}
