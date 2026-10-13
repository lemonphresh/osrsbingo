export const activityConfig = {
  node_completed: { label: 'Completed', color: 'green.500', scheme: 'green' },
  node_uncompleted: { label: 'Uncompleted', color: 'red.400', scheme: 'red' },
  node_recompleted: { label: 'Re-completed', color: 'yellow.400', scheme: 'yellow' },
  inn_visited: { label: 'Inn', color: 'purple.400', scheme: 'purple' },
  inn_refunded: { label: 'Inn Refunded', color: 'orange.400', scheme: 'orange' },
  gp_gained: { label: 'GP Gained', color: 'yellow.300', scheme: 'yellow' },
};

const keyColorSchemes = {
  bronze: 'orange',
  silver: 'gray',
  gold: 'yellow',
  green: 'green',
  blue: 'blue',
  red: 'red',
  purple: 'purple',
};

export function formatHistoryGp(gp) {
  const amount = Number(gp);
  if (!amount) return null;
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)}M gp`;
  if (amount >= 1_000) return `${Math.round(amount / 1_000)}K gp`;
  return `${amount} gp`;
}

export function getHistorySections(activities, teamFilter, useUtc) {
  const byDate = {};

  activities
    .filter((activity) => activity.type !== 'gp_gained')
    .filter((activity) => (teamFilter ? activity.teamId === teamFilter : true))
    .forEach((activity) => {
      const date = new Date(activity.timestamp);
      const dateKey = useUtc
        ? date.toISOString().slice(0, 10)
        : date.toLocaleDateString(undefined, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          });
      if (!byDate[dateKey]) byDate[dateKey] = [];
      byDate[dateKey].push(activity);
    });

  return Object.entries(byDate);
}

export function getHistoryRewards(activity) {
  const rewards = [];
  const data = activity.data || {};
  const gp = data.reward || data.gpRemoved || data.gpRestored || data.gpEarned || data.amount;
  const formattedGp = formatHistoryGp(gp);

  if (formattedGp) {
    rewards.push({
      key: 'gp',
      text: `${activity.type === 'node_uncompleted' ? '−' : '+'}${formattedGp}`,
      scheme: 'yellow',
      variant: 'subtle',
    });
  }

  (data.keyRewards || data.keysRestored || []).forEach((keyReward, index) => {
    if (!keyReward?.color || !keyReward?.quantity) return;
    rewards.push({
      key: `key-gain-${index}`,
      text: `+${keyReward.quantity}`,
      scheme: keyColorSchemes[keyReward.color.toLowerCase()] ?? 'gray',
      variant: 'subtle',
    });
  });

  (data.keysRemoved || []).forEach((keyReward, index) => {
    if (!keyReward?.color || !keyReward?.quantity) return;
    rewards.push({
      key: `key-rm-${index}`,
      text: `−${keyReward.quantity}`,
      scheme: keyColorSchemes[keyReward.color.toLowerCase()] ?? 'gray',
      variant: 'outline',
    });
  });

  (data.keysSpent || []).forEach((keyReward, index) => {
    if (!keyReward?.color || !keyReward?.quantity) return;
    rewards.push({
      key: `key-spent-${index}`,
      text: `−${keyReward.quantity}`,
      scheme: keyColorSchemes[keyReward.color.toLowerCase()] ?? 'gray',
      variant: 'outline',
    });
  });

  (data.buffRewards || data.buffsRestored || data.buffsEarned || []).forEach((buff, index) => {
    const name = buff?.buffType || buff?.name || buff;
    if (!name) return;
    rewards.push({
      key: `buff-gain-${index}`,
      text: `+${name}`,
      scheme: 'purple',
      variant: 'subtle',
    });
  });

  (data.consumedBuffs || []).forEach((buff, index) => {
    rewards.push({
      key: `consumed-${index}`,
      text: `${buff} already used`,
      scheme: 'red',
      variant: 'outline',
    });
  });

  return rewards;
}

export function getHistoryNodeName(activity) {
  const data = activity.data || {};
  return data.nodeTitle || data.innName || data.nodeId || data.innId || '—';
}
