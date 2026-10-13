const { GREvent } = require('../../../db/models');
const logger = require('../../../utils/logger');

module.exports = {
  addEventAdmin: async (_, { eventId, userId }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    const userIdInt = Number(userId);
    logger.info(
      `[addEventAdmin] eventId=${eventId} newAdminUserId=${userIdInt} requestedBy=${context.user.id}`
    );

    const event = await GREvent.findByPk(eventId);
    if (!event) throw new Error('Event not found');

    const isAdmin =
      event.creatorId === context.user.id || event.adminIds?.includes(context.user.id);
    if (!isAdmin) throw new Error('Not authorized to add admins');

    if (!event.adminIds?.includes(userIdInt)) {
      await event.update({ adminIds: [...(event.adminIds || []), userIdInt] });
    }

    return GREvent.findByPk(eventId);
  },

  removeEventAdmin: async (_, { eventId, userId }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    const userIdInt = Number(userId);
    logger.info(
      `[removeEventAdmin] eventId=${eventId} removingUserId=${userIdInt} requestedBy=${context.user.id}`
    );

    const event = await GREvent.findByPk(eventId);
    if (!event) throw new Error('Event not found');

    if (event.creatorId !== context.user.id) {
      throw new Error('Only the event creator can remove admins');
    }
    if (userIdInt === event.creatorId) {
      throw new Error('Cannot remove the event creator as admin');
    }

    await event.update({ adminIds: event.adminIds?.filter((id) => id !== userIdInt) || [] });
    return GREvent.findByPk(eventId);
  },

  updateEventAdmins: async (_, { eventId, adminIds }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    logger.info(
      `[updateEventAdmins] eventId=${eventId} adminCount=${adminIds.length} requestedBy=${context.user.id}`
    );

    const event = await GREvent.findByPk(eventId);
    if (!event) throw new Error('Event not found');

    if (event.creatorId !== context.user.id) {
      throw new Error('Only the event creator can update admins');
    }

    const uniqueAdminIds = [...new Set([event.creatorId, ...adminIds])];
    await event.update({ adminIds: uniqueAdminIds });
    return GREvent.findByPk(eventId);
  },

  addEventRef: async (_, { eventId, userId }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    logger.info(
      `[addEventRef] eventId=${eventId} newRefUserId=${userId} requestedBy=${context.user.id}`
    );

    const event = await GREvent.findByPk(eventId);
    if (!event) throw new Error('Event not found');

    const isAdmin =
      event.creatorId === context.user.id || event.adminIds?.includes(context.user.id);
    if (!isAdmin) throw new Error('Not authorized to add refs');

    const refIds = event.refIds || [];
    if (!refIds.includes(Number(userId))) {
      await event.update({ refIds: [...refIds, Number(userId)] });
    }

    return GREvent.findByPk(eventId);
  },

  removeEventRef: async (_, { eventId, userId }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    logger.info(
      `[removeEventRef] eventId=${eventId} removingUserId=${userId} requestedBy=${context.user.id}`
    );

    const event = await GREvent.findByPk(eventId);
    if (!event) throw new Error('Event not found');

    const isAdmin =
      event.creatorId === context.user.id || event.adminIds?.includes(context.user.id);
    if (!isAdmin) throw new Error('Not authorized to remove refs');

    await event.update({
      refIds: (event.refIds || []).filter((id) => id !== Number(userId)),
    });
    return GREvent.findByPk(eventId);
  },
};
