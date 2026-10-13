export function formatSplitGp(value) {
  const gp = Number(value);
  if (!gp) return '0';
  if (gp >= 1_000_000) return `${(gp / 1_000_000).toFixed(2)}M`;
  if (gp >= 1_000) return `${Math.round(gp / 1_000)}k`;
  return `${gp}`;
}

export function calculateGpSplit(event, teams, awardRemainder, splitTopTwo) {
  const prizePoolTotal = Number(event?.eventConfig?.prize_pool_total || 0);
  const totalEarned = teams.reduce((sum, team) => sum + Number(team.currentPot || 0), 0);
  const prizePoolLeftover = prizePoolTotal > 0 ? Math.max(0, prizePoolTotal - totalEarned) : 0;
  const sortedTeams = [...teams].sort(
    (a, b) => Number(b.currentPot || 0) - Number(a.currentPot || 0)
  );
  const leadingTeamId = sortedTeams[0]?.teamId;
  const isTopTied =
    sortedTeams.length >= 2 &&
    Number(sortedTeams[0]?.currentPot || 0) === Number(sortedTeams[1]?.currentPot || 0);
  const topTwoIds = isTopTied
    ? new Set([sortedTeams[0]?.teamId, sortedTeams[1]?.teamId])
    : new Set();

  const teamSplits = sortedTeams.map((team) => {
    const isLeader = team.teamId === leadingTeamId;
    const isTopTwo = topTwoIds.has(team.teamId);
    const basePot = Number(team.currentPot || 0);
    const pot =
      isLeader && awardRemainder
        ? basePot + prizePoolLeftover
        : splitTopTwo && isTopTwo
        ? basePot + Math.floor(prizePoolLeftover / 2)
        : basePot;
    const memberCount = (team.members || []).length;

    return {
      team,
      isLeader,
      isTopTwo,
      pot,
      memberCount,
      perMember: memberCount > 0 ? Math.floor(pot / memberCount) : 0,
    };
  });

  return {
    prizePoolTotal,
    totalEarned,
    prizePoolLeftover,
    isTopTied,
    teamSplits,
  };
}
