const activityKey = (activity) => `${activity.teamId}:${activity.data?.nodeId}`;

export function getRewriteHistoryState(
  activities,
  teams,
  locallyUncompleted,
  locallyReCompleted
) {
  const completions = activities.filter((activity) => activity.type === 'node_completed');
  const teamById = new Map(teams.map((team) => [team.teamId, team]));
  const mostRecentIdByTeam = {};

  completions
    .filter((activity) => {
      if (locallyUncompleted.has(activityKey(activity))) return false;
      return teamById.get(activity.teamId)?.completedNodes?.includes(activity.data?.nodeId);
    })
    .forEach((activity) => {
      const current = completions.find(
        (candidate) => candidate.id === mostRecentIdByTeam[activity.teamId]
      );
      if (!current || new Date(activity.timestamp) > new Date(current.timestamp)) {
        mostRecentIdByTeam[activity.teamId] = activity.id;
      }
    });

  const byTeam = {};
  completions.forEach((activity) => {
    if (!byTeam[activity.teamId]) byTeam[activity.teamId] = [];
    byTeam[activity.teamId].push({
      activity,
      isSafeToUndo: mostRecentIdByTeam[activity.teamId] === activity.id,
      isCurrentlyCompleted:
        !locallyUncompleted.has(activityKey(activity)) &&
        !!teamById.get(activity.teamId)?.completedNodes?.includes(activity.data?.nodeId),
    });
  });

  Object.values(byTeam).forEach((teamActivities) =>
    teamActivities.sort(
      (a, b) => new Date(b.activity.timestamp) - new Date(a.activity.timestamp)
    )
  );

  const completionGroups = Object.keys(byTeam)
    .sort(
      (a, b) =>
        new Date(byTeam[b][0].activity.timestamp) - new Date(byTeam[a][0].activity.timestamp)
    )
    .map((teamId) => ({ teamId, activities: byTeam[teamId] }));

  const seen = new Set();
  const uncompleted = completions.filter((activity) => {
    const key = activityKey(activity);
    if (seen.has(key)) return false;
    seen.add(key);
    if (locallyReCompleted.has(key)) return false;
    return !teamById.get(activity.teamId)?.completedNodes?.includes(activity.data?.nodeId);
  });

  return { completionGroups, completionCount: completions.length, uncompleted };
}

export function formatRewriteTime(timestamp, useUtc, includeDate = true) {
  const date = new Date(timestamp);
  if (useUtc) return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  return date.toLocaleString(undefined, {
    ...(includeDate && { month: 'short', day: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
  });
}
