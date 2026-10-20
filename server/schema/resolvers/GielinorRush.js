const queries = require('./gielinorRush/queries');
const lifecycleMutations = require('./gielinorRush/lifecycle');
const teamMutations = require('./gielinorRush/teams');
const staffMutations = require('./gielinorRush/staff');
const submissionMutations = require('./gielinorRush/submissions');
const buffMutations = require('./gielinorRush/buffs');
const nodeMutations = require('./gielinorRush/nodes');
const innMutations = require('./gielinorRush/inns');

const GielinorRushResolvers = {
  Query: queries,

  Mutation: {
    ...lifecycleMutations,
    ...teamMutations,
    ...staffMutations,
    ...submissionMutations,
    ...buffMutations,
    ...nodeMutations,
    ...innMutations,
  },
};

module.exports = GielinorRushResolvers;
