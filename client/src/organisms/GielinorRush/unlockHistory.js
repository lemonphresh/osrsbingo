export function getUnlockHistorySections(teams, nodes, useUtc) {
  const entries = [];

  teams.forEach((team) => {
    Object.entries(team.nodeUnlockTimes || {}).forEach(([nodeId, timestamp]) => {
      entries.push({
        team,
        nodeId,
        timestamp,
        node: nodes.find((candidate) => candidate.nodeId === nodeId),
      });
    });
  });

  entries.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  const byDate = {};
  entries.forEach((entry) => {
    const timestamp = new Date(entry.timestamp);
    const date = useUtc ? timestamp.toISOString().slice(0, 10) : timestamp.toLocaleDateString();
    if (!byDate[date]) byDate[date] = [];
    byDate[date].push(entry);
  });

  return Object.entries(byDate);
}

export function formatUnlockTime(timestamp, useUtc) {
  const date = new Date(timestamp);
  return useUtc
    ? `${date.toISOString().slice(11, 16)} UTC`
    : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
