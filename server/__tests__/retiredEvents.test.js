'use strict';

// Spoopy is retired: every root resolver in the assembled schema must
// require a site admin. Exercises the wrapper directly plus the real
// assembled resolver map, without touching a database.

const {
  siteAdminOnlyResolvers,
  siteAdminOnlySubscriptions,
} = require('../utils/retiredEvents');

describe('Spoopy retirement guard', () => {
  const inner = jest.fn(async () => 'ok');
  const wrapped = siteAdminOnlyResolvers({ q: inner });
  const sub = siteAdminOnlySubscriptions({ s: { subscribe: jest.fn(() => 'iter'), resolve: (p) => p } });

  beforeEach(() => inner.mockClear());

  test('rejects anonymous callers', () => {
    expect(() => wrapped.q(null, {}, {})).toThrow('Must be logged in');
    expect(inner).not.toHaveBeenCalled();
  });

  test('rejects logged-in non-admins with a generic error', () => {
    expect(() => wrapped.q(null, {}, { user: { id: 1, admin: false } })).toThrow('Not available');
    expect(inner).not.toHaveBeenCalled();
  });

  test('passes site admins through', async () => {
    await expect(wrapped.q(null, { a: 1 }, { user: { id: 1, admin: true } })).resolves.toBe('ok');
    expect(inner).toHaveBeenCalledWith(null, { a: 1 }, { user: { id: 1, admin: true } }, undefined);
  });

  test('guards subscriptions and keeps their resolve', () => {
    expect(() => sub.s.subscribe(null, {}, { user: { id: 1, admin: false } })).toThrow('Not available');
    expect(sub.s.subscribe(null, {}, { user: { id: 1, admin: true } })).toBe('iter');
    expect(sub.s.resolve('x')).toBe('x');
  });

  test.each([
    ['Spoopy', '../schema/resolvers/SpoopyBingo'],
    ['Rainbow Bingo', '../schema/resolvers/RainbowBingo'],
  ])('every %s root field in the assembled schema is guarded', (_label, modulePath) => {
    const resolvers = require('../schema/resolvers');
    const event = require(modulePath);
    const nonAdmin = { user: { id: 1, admin: false } };
    const anon = {};
    const fields = [
      ...Object.keys(event.Query || {}).map((n) => (ctx) => resolvers.Query[n](null, {}, ctx)),
      ...Object.keys(event.Mutation || {}).map((n) => (ctx) => resolvers.Mutation[n](null, {}, ctx)),
      ...Object.keys(event.Subscription || {}).map(
        (n) => (ctx) => resolvers.Subscription[n].subscribe(null, {}, ctx),
      ),
    ];
    expect(fields.length).toBeGreaterThan(0);
    for (const call of fields) {
      expect(() => call(nonAdmin)).toThrow('Not available');
      expect(() => call(anon)).toThrow('Must be logged in');
    }
  });
});
