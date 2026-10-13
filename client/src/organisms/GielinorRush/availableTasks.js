export function getAvailableNodes(nodes, team, getNodeStatus) {
  const filteredNodes = nodes.filter((node) => {
    const status = getNodeStatus(node);
    return (
      status === 'available' ||
      (node.nodeType === 'INN' &&
        status === 'completed' &&
        !team.innTransactions?.some((transaction) => transaction.nodeId === node.nodeId))
    );
  });

  const groupPriority = {};
  filteredNodes.forEach((node) => {
    const key = node.locationGroupId || `solo-${node.nodeId}`;
    if (!groupPriority[key]) groupPriority[key] = { isInn: false };
    if (node.nodeType === 'INN' && getNodeStatus(node) === 'completed') {
      groupPriority[key].isInn = true;
    }
  });

  return filteredNodes.sort((a, b) => {
    const aKey = a.locationGroupId || `solo-${a.nodeId}`;
    const bKey = b.locationGroupId || `solo-${b.nodeId}`;
    const aPriority = groupPriority[aKey];
    const bPriority = groupPriority[bKey];
    if (aPriority.isInn !== bPriority.isInn) return aPriority.isInn ? -1 : 1;
    if (aKey !== bKey) return aKey < bKey ? -1 : 1;
    return (a.difficultyTier || 0) - (b.difficultyTier || 0);
  });
}
