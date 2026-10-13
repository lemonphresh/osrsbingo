function getCompletedNodeInGroup(team, locationGroupId, event) {
  if (!event.mapStructure?.locationGroups) return null;
  const group = event.mapStructure.locationGroups.find((item) => item.groupId === locationGroupId);
  if (!group) return null;
  return group.nodeIds.find((nodeId) => team.completedNodes?.includes(nodeId));
}

module.exports = { getCompletedNodeInGroup };
