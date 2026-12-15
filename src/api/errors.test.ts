import { describe, expect, it } from 'vitest';

import { messageFromBody } from './errors';

describe('messageFromBody', () => {
  it('uses a string detail as-is', () => {
    expect(messageFromBody({ detail: 'Registration is closed' }, 'x')).toBe(
      'Registration is closed',
    );
  });

  it('flattens FastAPI validation errors', () => {
    const body = {
      detail: [{ loc: ['body', 'password'], msg: 'String should have at least 10 characters' }],
    };
    expect(messageFromBody(body, 'x')).toBe('password: String should have at least 10 characters');
  });

  it('falls back when the body is not a FastAPI error', () => {
    expect(messageFromBody(null, 'fallback')).toBe('fallback');
  });
});
