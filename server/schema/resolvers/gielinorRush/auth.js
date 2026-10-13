const { GREvent, GRTeam, User } = require('../../../db/models');

async function isEventAdmin(userId, eventId) {
  if (!userId) return false;
  const event = await GREvent.findByPk(eventId);
  if (!event) return false;
  return event.creatorId === userId || event.adminIds?.includes(userId);
}

async function isEventAdminOrRef(userId, eventId) {
  if (!userId) return false;
  const event = await GREvent.findByPk(eventId);
  if (!event) return false;
  return (
    event.creatorId === userId || event.adminIds?.includes(userId) || event.refIds?.includes(userId)
  );
}

async function isDiscordUserOnTeam(discordUserId, teamId, eventId) {
  if (!discordUserId) return false;
  const team = await GRTeam.findOne({ where: { teamId, eventId } });
  if (!team || !team.members) return false;
  return team.members.some((memberId) => memberId.toString() === discordUserId.toString());
}

async function isWebUserOnTeam(userId, teamId, eventId) {
  if (!userId) return false;
  const user = await User.findByPk(userId);
  if (!user?.discordUserId) return false;
  return isDiscordUserOnTeam(user.discordUserId, teamId, eventId);
}

async function canPerformTeamAction(context, teamId, eventId) {
  if (context.user) {
    const isAdmin = await isEventAdmin(context.user.id, eventId);
    if (isAdmin) return { authorized: true, reason: 'admin' };
  }
  if (context.user?.discordUserId) {
    const isOnTeam = await isDiscordUserOnTeam(context.user.discordUserId, teamId, eventId);
    if (isOnTeam) return { authorized: true, reason: 'discord_member' };
  }
  if (context.user) {
    const isOnTeam = await isWebUserOnTeam(context.user.id, teamId, eventId);
    if (isOnTeam) return { authorized: true, reason: 'linked_member' };
  }
  return { authorized: false, reason: 'not_authorized' };
}

module.exports = {
  isEventAdmin,
  isEventAdminOrRef,
  isDiscordUserOnTeam,
  isWebUserOnTeam,
  canPerformTeamAction,
};
