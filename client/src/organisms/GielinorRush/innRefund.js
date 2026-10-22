import { formatCompactGP } from '../../utils/grHelpers';

export function formatInnRefundGp(gp) {
  return `${formatCompactGP(gp)} gp`;
}

export function getInnRefundGroups(teams) {
  const groups = {};

  teams.forEach((team) => {
    (team.innTransactions || []).forEach((transaction) => {
      if (!groups[team.teamId]) groups[team.teamId] = { team, transactions: [] };
      groups[team.teamId].transactions.push(transaction);
    });
  });

  return Object.values(groups);
}
