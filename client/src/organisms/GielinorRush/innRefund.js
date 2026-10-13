export function formatInnRefundGp(gp) {
  const amount = Number(gp);
  if (!amount) return '0 gp';
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)}M gp`;
  if (amount >= 1_000) return `${Math.round(amount / 1_000)}K gp`;
  return `${amount} gp`;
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
