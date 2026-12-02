import { describe, expect, it } from 'vitest';
import { envSchema, validateEnv } from './env.validation.js';

const base = {
  DATABASE_URL:
    'postgresql://rtc:rtc@localhost:5432/realtime_canvas?schema=public',
  JWT_SECRET: 'change-me-in-production',
};

describe('validateEnv', () => {
  it('accepts a valid minimal config and applies defaults', () => {
    const result = validateEnv({ ...base });

    expect(result.PORT).toBe(3000);
    expect(result.NODE_ENV).toBe('development');
    expect(result.JWT_EXPIRES_IN).toBe('7d');
    expect(result.DATABASE_URL).toBe(base.DATABASE_URL);
  });

  it('coerces a string PORT into a number', () => {
    const result = validateEnv({ ...base, PORT: '4000' });
    expect(result.PORT).toBe(4000);
  });

  it('rejects an out-of-range PORT', () => {
    expect(() => validateEnv({ ...base, PORT: '70000' })).toThrow();
    expect(() => validateEnv({ ...base, PORT: '0' })).toThrow();
  });

  it('throws when DATABASE_URL is missing', () => {
    expect(() => validateEnv({ JWT_SECRET: 's' })).toThrow(/DATABASE_URL/);
  });

  it('throws when DATABASE_URL uses a wrong scheme', () => {
    expect(() =>
      validateEnv({
        DATABASE_URL: 'mysql://user@localhost/db',
        JWT_SECRET: 's',
      }),
    ).toThrow(/DATABASE_URL/);
  });

  it('throws when JWT_SECRET is missing', () => {
    expect(() => validateEnv({ DATABASE_URL: base.DATABASE_URL })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('allows an optional valid REDIS_URL', () => {
    const result = validateEnv({
      ...base,
      REDIS_URL: 'redis://localhost:6379',
    });
    expect(result.REDIS_URL).toBe('redis://localhost:6379');
  });

  it('rejects an invalid REDIS_URL', () => {
    expect(() => validateEnv({ ...base, REDIS_URL: 'not-a-url' })).toThrow();
  });
});

describe('envSchema', () => {
  it('exposes the inferred Env type shape', () => {
    const parsed = envSchema.parse(base);
    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.PORT).toBe(3000);
  });
});
