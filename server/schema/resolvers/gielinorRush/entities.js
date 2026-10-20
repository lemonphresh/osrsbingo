'use strict';

const { GREvent, GRTeam, GRNode } = require('../../../db/models');

async function loadEventAndTeam(eventId, teamId) {
  const [event, team] = await Promise.all([
    GREvent.findByPk(eventId),
    GRTeam.findOne({ where: { teamId, eventId } }),
  ]);

  if (!event) throw new Error('Event not found');
  if (!team) throw new Error('Team not found');
  return { event, team };
}

async function loadEventTeamNode(eventId, teamId, nodeId) {
  const [event, team, node] = await Promise.all([
    GREvent.findByPk(eventId),
    GRTeam.findOne({ where: { teamId, eventId } }),
    GRNode.findByPk(nodeId),
  ]);

  if (!event) throw new Error('Event not found');
  if (!team) throw new Error('Team not found');
  if (!node || node.eventId !== eventId) throw new Error('Node not found');
  return { event, team, node };
}

module.exports = { loadEventAndTeam, loadEventTeamNode };
