'use strict';

// Retired events (Spoopy, Halloween 2026; Rainbow Bingo, June 2026). Their
// GraphQL surface stays in the schema so the data is still reachable for
// site admins, but every root query, mutation, and subscription is wrapped
// here to require a site admin. Everyone else (including anonymous callers)
// gets a generic error that doesn't describe what's behind it.
//
// Applied where the resolver map is assembled (schema/resolvers.js), so the
// raw event resolvers and their unit tests are unchanged.

const { AuthenticationError, ForbiddenError } = require('apollo-server-express');

function assertSiteAdmin(context) {
  if (!context?.user) throw new AuthenticationError('Must be logged in');
  if (!context.user.admin) throw new ForbiddenError('Not available');
}

// Query / Mutation maps: { name: (parent, args, context, info) => ... }
function siteAdminOnlyResolvers(map) {
  const out = {};
  for (const [name, fn] of Object.entries(map || {})) {
    out[name] = (parent, args, context, info) => {
      assertSiteAdmin(context);
      return fn(parent, args, context, info);
    };
  }
  return out;
}

// Subscription map: { name: { subscribe, resolve? } }
function siteAdminOnlySubscriptions(map) {
  const out = {};
  for (const [name, def] of Object.entries(map || {})) {
    out[name] = {
      ...def,
      subscribe: (parent, args, context, info) => {
        assertSiteAdmin(context);
        return def.subscribe(parent, args, context, info);
      },
    };
  }
  return out;
}

module.exports = { assertSiteAdmin, siteAdminOnlyResolvers, siteAdminOnlySubscriptions };
