export type ErrorCode = 'BAD_TIME' | 'NOT_AN_INTEGER' | 'CONFIG_INVALID' | 'LOG_INVALID' | 'NOW_BEFORE_EVENT' | 'INPUT_INVALID';

/** Thrown, never recorded: an event's own result code is a value in `replay(...).results`. */
export class MisfireError extends Error {
  constructor(readonly code: ErrorCode, detail: string) {
    super(`${code}: ${detail}`);
    this.name = 'MisfireError';
  }
}
