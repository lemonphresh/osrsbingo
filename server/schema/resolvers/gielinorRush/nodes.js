const { v4: uuidv4 } = require('uuid');
const { GREvent, GRTeam, GRNode, GRSubmission, User } = require('../../../db/models');
const { createBuff } = require('../../../utils/gielinorRush/buffHelpers');
const {
  sendNodeCompletionNotification,
  sendAllNodesCompletedNotification,
} = require('../../../utils/discordNotifications');
const { pubsub } = require('../../pubsub');
const logger = require('../../../utils/logger');
const { isEventAdminOrRef, canPerformTeamAction } = require('./auth');
const { getCompletedNodeInGroup } = require('./helpers');
const { logGRActivity } = require('./activity');

module.exports = {
  adminCompleteNode: async (_, { eventId, teamId, nodeId }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    logger.info(
      `[adminCompleteNode] eventId=${eventId} teamId=${teamId} nodeId=${nodeId} adminId=${context.user.id}`
    );

    const isAdmin = await isEventAdminOrRef(context.user.id, eventId);
    if (!isAdmin) throw new Error('Not authorized. Admin or ref access required.');

    const [event, team, node] = await Promise.all([
      GREvent.findByPk(eventId),
      GRTeam.findOne({ where: { teamId, eventId } }),
      GRNode.findByPk(nodeId),
    ]);

    if (!event) throw new Error('Event not found');
    if (!team) throw new Error('Team not found');
    if (!node || node.eventId !== eventId) throw new Error('Node not found');

    const nodes = context.loaders ? await context.loaders.nodesByEventId.load(eventId) : [];

    if (team.completedNodes?.includes(nodeId)) {
      throw new Error('Node is already completed');
    }

    if (node.locationGroupId) {
      const completedNodeInGroup = getCompletedNodeInGroup(team, node.locationGroupId, {
        mapStructure: event.mapStructure,
      });
      if (completedNodeInGroup) {
        const completedNode = nodes.find((n) => n.nodeId === completedNodeInGroup);
        throw new Error(`Team has already completed "${completedNode?.title}" at this location.`);
      }
    }

    const completedNodes = [...(team.completedNodes || []), nodeId];
    let availableNodes = (team.availableNodes || []).filter((n) => n !== nodeId);
    const nodeUnlockTimes = { ...(team.nodeUnlockTimes || {}) };
    const now = new Date().toISOString();

    if (node.locationGroupId) {
      const group = event.mapStructure?.locationGroups?.find(
        (g) => g.groupId === node.locationGroupId
      );
      if (group) {
        const otherNodesInGroup = group.nodeIds.filter((id) => id !== nodeId);
        availableNodes = availableNodes.filter((n) => !otherNodesInGroup.includes(n));
      }
    }

    if (node.unlocks && Array.isArray(node.unlocks)) {
      node.unlocks.forEach((unlockedNode) => {
        if (!availableNodes.includes(unlockedNode) && !completedNodes.includes(unlockedNode)) {
          availableNodes.push(unlockedNode);
          nodeUnlockTimes[unlockedNode] = now;
        }
      });
    }

    const rewardGP = BigInt(node.rewards?.gp || 0);
    const currentPot = BigInt(team.currentPot || 0) + rewardGP;

    const keysHeld = JSON.parse(JSON.stringify(team.keysHeld || []));
    if (node.rewards?.keys?.length > 0) {
      node.rewards.keys.forEach((key) => {
        if (!key?.color || typeof key.quantity !== 'number') return;
        const existingKeyIndex = keysHeld.findIndex((k) => k.color === key.color);
        if (existingKeyIndex >= 0) {
          keysHeld[existingKeyIndex].quantity += key.quantity;
        } else {
          keysHeld.push({ color: key.color, quantity: key.quantity });
        }
      });
    }

    const activeBuffs = [...(team.activeBuffs || [])];
    if (node.rewards?.buffs?.length > 0) {
      node.rewards.buffs.forEach((buffReward) => {
        try {
          activeBuffs.push(createBuff(buffReward.buffType));
        } catch (error) {
          logger.warn(
            `[adminCompleteNode] failed to create buff ${buffReward.buffType}:`,
            error.message
          );
        }
      });
    }

    // Remove the completed node and its location group siblings from inProgressNodes
    const groupNodeIds = (() => {
      if (!node.locationGroupId) return [nodeId];
      const group = event.mapStructure?.locationGroups?.find(
        (g) => g.groupId === node.locationGroupId
      );
      return group ? group.nodeIds : [nodeId];
    })();
    const inProgressNodes = (team.inProgressNodes || []).filter((id) => !groupNodeIds.includes(id));

    await team.update({
      completedNodes,
      availableNodes,
      currentPot: currentPot.toString(),
      keysHeld,
      activeBuffs,
      inProgressNodes,
      nodeUnlockTimes,
    });

    await logGRActivity(eventId, teamId, 'node_completed', {
      nodeId,
      nodeTitle: node.title,
      difficulty: node.difficultyTier,
      reward: node.rewards?.gp || 0,
      keyRewards: node.rewards?.keys || [],
      buffRewards: node.rewards?.buffs || [],
      completedBy: 'admin',
    });

    if (node.rewards?.gp > 0) {
      await logGRActivity(eventId, teamId, 'gp_gained', {
        amount: node.rewards.gp.toString(),
        source: 'node_completion',
        nodeId,
        newTotal: currentPot.toString(),
      });
    }

    await team.reload();

    await pubsub.publish(`NODE_COMPLETED_${eventId}`, {
      nodeCompleted: {
        eventId,
        teamId,
        nodeId,
        teamName: team.teamName,
        nodeName: node.title,
        rewards: node.rewards,
      },
    });

    const submissions = await GRSubmission.findAll({ where: { nodeId, teamId } });
    if (submissions.length > 0) {
      const channelIds = submissions.map((s) => s.channelId).filter(Boolean);
      const notificationChannels =
        channelIds.length > 0
          ? channelIds
          : [
              event.discordConfig?.submissionChannelId ||
                event.discordConfig?.channels?.submissions,
            ].filter(Boolean);

      const submitters = submissions.map((s) => ({
        discordId: s.submittedBy,
        username: s.submittedByUsername || 'Unknown',
      }));

      await sendNodeCompletionNotification({
        channelIds: notificationChannels,
        submitters,
        nodeName: node.title,
        nodeLocation: node.mapLocation,
        difficultyTier: node.difficultyTier,
        teamName: team.teamName,
        gpReward: node.rewards?.gp || 0,
        keyRewards: node.rewards?.keys || [],
        buffRewards: node.rewards?.buffs || [],
        teamPageUrl: `${process.env.FRONTEND_URL}/gielinor-rush/${eventId}/team/${teamId}`,
      });
    }

    // Check if the team has now completed every completeable location (non-INN, non-START)
    if (nodes.length > 0) {
      const completeableNodeIds = nodes
        .filter((n) => n.nodeType !== 'INN' && n.nodeType !== 'START')
        .map((n) => n.nodeId);

      const allCompleted =
        completeableNodeIds.length > 0 &&
        completeableNodeIds.every((nId) => completedNodes.includes(nId));

      if (allCompleted) {
        const allTeamSubmissions = await GRSubmission.findAll({
          where: { teamId },
          attributes: ['channelId'],
        });
        const teamChannelIds = [
          ...new Set(allTeamSubmissions.map((s) => s.channelId).filter(Boolean)),
        ];

        if (teamChannelIds.length > 0) {
          const completeableNodes = nodes.filter(
            (n) => n.nodeType !== 'INN' && n.nodeType !== 'START'
          );
          const gpFromNodes = completeableNodes.reduce((sum, n) => sum + (n.rewards?.gp || 0), 0);

          sendAllNodesCompletedNotification({
            channelIds: teamChannelIds,
            teamName: team.teamName,
            teamPageUrl: `${process.env.FRONTEND_URL}/gielinor-rush/${eventId}/team/${teamId}`,
            finalPot: currentPot.toString(),
            nodesCompleted: completeableNodes.length,
            gpFromNodes,
            buffsUsed: team.buffHistory?.length || 0,
          }).catch((err) =>
            logger.error(
              '[adminCompleteNode] all-nodes-completed notification failed:',
              err.message
            )
          );
        }
      }
    }

    logger.info(
      `[adminCompleteNode] ✅ node completed teamId=${teamId} nodeId=${nodeId} gp=${
        node.rewards?.gp || 0
      }`
    );
    return team;
  },

  adminUncompleteNode: async (_, { eventId, teamId, nodeId }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    logger.info(
      `[adminUncompleteNode] eventId=${eventId} teamId=${teamId} nodeId=${nodeId} adminId=${context.user.id}`
    );

    const isAdmin = await isEventAdminOrRef(context.user.id, eventId);
    if (!isAdmin) throw new Error('Not authorized. Admin or ref access required.');

    const [event, team, node] = await Promise.all([
      GREvent.findByPk(eventId),
      GRTeam.findOne({ where: { teamId, eventId } }),
      GRNode.findByPk(nodeId),
    ]);

    if (!event) throw new Error('Event not found');
    if (!team) throw new Error('Team not found');
    if (!node || node.eventId !== eventId) throw new Error('Node not found');

    if (!team.completedNodes?.includes(nodeId)) {
      throw new Error('Node is not completed');
    }

    const nodes = context.loaders ? await context.loaders.nodesByEventId.load(eventId) : [];

    const completedNodes = team.completedNodes.filter((n) => n !== nodeId);
    let availableNodes = [...(team.availableNodes || [])];

    if (!availableNodes.includes(nodeId)) {
      availableNodes.push(nodeId);
    }

    // Restore location group siblings that were removed when this node was completed
    if (node.locationGroupId) {
      const group = event.mapStructure?.locationGroups?.find(
        (g) => g.groupId === node.locationGroupId
      );
      if (group) {
        const siblings = group.nodeIds.filter((id) => id !== nodeId);
        siblings.forEach((siblingId) => {
          if (!availableNodes.includes(siblingId) && !completedNodes.includes(siblingId)) {
            availableNodes.push(siblingId);
          }
        });
      }
    }

    const nodeUnlockTimes = { ...(team.nodeUnlockTimes || {}) };

    if (node.unlocks && Array.isArray(node.unlocks)) {
      availableNodes = availableNodes.filter((n) => {
        if (completedNodes.includes(n)) return true;
        const otherUnlockers = completedNodes.some((completedNodeId) => {
          const completedNode = nodes.find((nd) => nd.nodeId === completedNodeId);
          return completedNode?.unlocks?.includes(n);
        });
        const stillAvailable = otherUnlockers || !node.unlocks.includes(n);
        if (!stillAvailable) delete nodeUnlockTimes[n];
        return stillAvailable;
      });
    }

    const currentPotBigInt = BigInt(team.currentPot || 0);
    const rewardGpBigInt = BigInt(node.rewards?.gp || 0);
    const newPotBigInt = currentPotBigInt - rewardGpBigInt;
    const currentPot = newPotBigInt < 0n ? '0' : newPotBigInt.toString();

    const keysHeld = JSON.parse(JSON.stringify(team.keysHeld || []));
    if (node.rewards?.keys?.length > 0) {
      node.rewards.keys.forEach((key) => {
        if (!key?.color || typeof key.quantity !== 'number') return;
        const existingKey = keysHeld.find((k) => k.color === key.color);
        if (existingKey) {
          existingKey.quantity = Math.max(0, existingKey.quantity - key.quantity);
        }
      });
    }
    const filteredKeys = keysHeld.filter((k) => k.quantity > 0);

    let activeBuffs = JSON.parse(JSON.stringify(team.activeBuffs || []));
    const consumedBuffs = [];

    if (node.rewards?.buffs?.length > 0) {
      node.rewards.buffs.forEach((buffReward) => {
        const buffIndex = activeBuffs.findIndex(
          (buff) => buff.buffType === buffReward.buffType && buff.usesRemaining === buff.maxUses
        );
        if (buffIndex !== -1) {
          activeBuffs.splice(buffIndex, 1);
        } else {
          consumedBuffs.push(buffReward.buffType);
          logger.info(
            `[adminUncompleteNode] buff ${buffReward.buffType} was already used, cannot be returned`
          );
        }
      });
    }

    await team.update({
      completedNodes,
      availableNodes,
      currentPot,
      keysHeld: filteredKeys,
      activeBuffs,
      nodeUnlockTimes,
    });

    await logGRActivity(eventId, teamId, 'node_uncompleted', {
      nodeId,
      nodeTitle: node.title,
      gpRemoved: node.rewards?.gp || 0,
      keysRemoved: node.rewards?.keys || [],
      consumedBuffs,
      uncompletedBy: context.user.id,
    });

    logger.info(`[adminUncompleteNode] ✅ node uncompleted teamId=${teamId} nodeId=${nodeId}`);
    await team.reload();
    return team;
  },

  // Re-completes a node silently: fixes game state (completedNodes, availableNodes, unlocks,
  // location groups) and restores rewards (GP, keys, buffs) without sending normal completion
  // notifications. The repair remains visible in activity history for accountability.
  adminSilentReCompleteNode: async (_, { eventId, teamId, nodeId }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    logger.info(
      `[adminSilentReCompleteNode] eventId=${eventId} teamId=${teamId} nodeId=${nodeId} adminId=${context.user.id}`
    );

    const isAdmin = await isEventAdminOrRef(context.user.id, eventId);
    if (!isAdmin) throw new Error('Not authorized. Admin or ref access required.');

    const [event, team, node] = await Promise.all([
      GREvent.findByPk(eventId),
      GRTeam.findOne({ where: { teamId, eventId } }),
      GRNode.findByPk(nodeId),
    ]);

    if (!event) throw new Error('Event not found');
    if (!team) throw new Error('Team not found');
    if (!node || node.eventId !== eventId) throw new Error('Node not found');

    if (team.completedNodes?.includes(nodeId)) {
      throw new Error('Node is already completed');
    }

    const completedNodes = [...(team.completedNodes || []), nodeId];
    let availableNodes = (team.availableNodes || []).filter((n) => n !== nodeId);

    // Remove location group siblings (same logic as adminCompleteNode)
    if (node.locationGroupId) {
      const group = event.mapStructure?.locationGroups?.find(
        (g) => g.groupId === node.locationGroupId
      );
      if (group) {
        const otherNodesInGroup = group.nodeIds.filter((id) => id !== nodeId);
        availableNodes = availableNodes.filter((n) => !otherNodesInGroup.includes(n));
      }
    }

    // Unlock downstream nodes
    const nodeUnlockTimes = { ...(team.nodeUnlockTimes || {}) };
    const now = new Date().toISOString();

    if (node.unlocks && Array.isArray(node.unlocks)) {
      node.unlocks.forEach((unlockedNode) => {
        if (!availableNodes.includes(unlockedNode) && !completedNodes.includes(unlockedNode)) {
          availableNodes.push(unlockedNode);
          nodeUnlockTimes[unlockedNode] = now;
        }
      });
    }

    // Restore GP
    const rewardGP = BigInt(node.rewards?.gp || 0);
    const currentPot = (BigInt(team.currentPot || 0) + rewardGP).toString();

    // Restore keys
    const keysHeld = JSON.parse(JSON.stringify(team.keysHeld || []));
    if (node.rewards?.keys?.length > 0) {
      node.rewards.keys.forEach((key) => {
        if (!key?.color || typeof key.quantity !== 'number') return;
        const existingKeyIndex = keysHeld.findIndex((k) => k.color === key.color);
        if (existingKeyIndex >= 0) {
          keysHeld[existingKeyIndex].quantity += key.quantity;
        } else {
          keysHeld.push({ color: key.color, quantity: key.quantity });
        }
      });
    }

    // Restore buffs
    const activeBuffs = [...(team.activeBuffs || [])];
    if (node.rewards?.buffs?.length > 0) {
      node.rewards.buffs.forEach((buffReward) => {
        try {
          activeBuffs.push(createBuff(buffReward.buffType));
        } catch (error) {
          logger.warn(
            `[adminSilentReCompleteNode] failed to restore buff ${buffReward.buffType}:`,
            error.message
          );
        }
      });
    }

    // Clean up inProgressNodes
    const groupNodeIds = (() => {
      if (!node.locationGroupId) return [nodeId];
      const group = event.mapStructure?.locationGroups?.find(
        (g) => g.groupId === node.locationGroupId
      );
      return group ? group.nodeIds : [nodeId];
    })();
    const inProgressNodes = (team.inProgressNodes || []).filter((id) => !groupNodeIds.includes(id));

    await team.update({
      completedNodes,
      availableNodes,
      inProgressNodes,
      currentPot,
      keysHeld,
      activeBuffs,
      nodeUnlockTimes,
    });

    await logGRActivity(eventId, teamId, 'node_recompleted', {
      nodeId,
      nodeTitle: node.title,
      gpRestored: node.rewards?.gp || 0,
      keysRestored: node.rewards?.keys || [],
      buffsRestored: node.rewards?.buffs || [],
      recompletedBy: context.user.id,
    });

    logger.info(
      `[adminSilentReCompleteNode] ✅ silent re-complete teamId=${teamId} nodeId=${nodeId}`
    );
    await team.reload();
    return team;
  },
  adminRestoreLocationGroupSiblings: async (_, { eventId, teamId, nodeId }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    const isAdmin = await isEventAdminOrRef(context.user.id, eventId);
    if (!isAdmin) throw new Error('Not authorized. Admin or ref access required.');

    const [event, team, node] = await Promise.all([
      GREvent.findByPk(eventId),
      GRTeam.findOne({ where: { teamId, eventId } }),
      GRNode.findByPk(nodeId),
    ]);

    if (!event || !team || !node) throw new Error('Event, team, or node not found');
    if (!node.locationGroupId) throw new Error('Node has no location group');

    const group = event.mapStructure?.locationGroups?.find(
      (g) => g.groupId === node.locationGroupId
    );
    if (!group) throw new Error('Location group not found in map structure');

    const availableNodes = [...(team.availableNodes || [])];
    const completedNodes = team.completedNodes || [];

    group.nodeIds
      .filter((id) => id !== nodeId)
      .forEach((siblingId) => {
        if (!availableNodes.includes(siblingId) && !completedNodes.includes(siblingId)) {
          availableNodes.push(siblingId);
        }
      });

    await team.update({ availableNodes });
    logger.info(
      `[adminRestoreLocationGroupSiblings] ✅ restored siblings for nodeId=${nodeId} teamId=${teamId}`
    );
    await team.reload();
    return team;
  },

  adminRepairLocationGroupAvailability: async (_, { eventId }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    const isAdmin = await isEventAdminOrRef(context.user.id, eventId);
    if (!isAdmin) throw new Error('Not authorized. Admin or ref access required.');

    const [event, teams] = await Promise.all([
      GREvent.findByPk(eventId),
      GRTeam.findAll({ where: { eventId } }),
    ]);
    if (!event) throw new Error('Event not found');

    const locationGroups = event.mapStructure?.locationGroups || [];
    const updated = [];

    for (const team of teams) {
      const completedNodes = team.completedNodes || [];
      const availableNodes = [...(team.availableNodes || [])];
      let changed = false;

      for (const group of locationGroups) {
        const hasAvailable = group.nodeIds.some((id) => availableNodes.includes(id));
        if (!hasAvailable) continue;

        for (const siblingId of group.nodeIds) {
          if (!availableNodes.includes(siblingId) && !completedNodes.includes(siblingId)) {
            availableNodes.push(siblingId);
            changed = true;
          }
        }
      }

      if (changed) {
        await team.update({ availableNodes });
        await team.reload();
        updated.push(team);
        logger.info(`[adminRepairLocationGroupAvailability] ✅ repaired teamId=${team.teamId}`);
      }
    }

    logger.info(`[adminRepairLocationGroupAvailability] done — ${updated.length} teams patched`);
    return updated;
  },

  addNodeComment: async (_, { eventId, teamId, nodeId, text }, context) => {
    if (!(await isEventAdminOrRef(context.user?.id, eventId))) {
      throw new Error('Not authorized. Admin or ref access required.');
    }

    const [team, author] = await Promise.all([
      GRTeam.findOne({ where: { teamId, eventId } }),
      User.findByPk(context.user.id),
    ]);
    if (!team) throw new Error('Team not found');

    const comment = {
      id: `c_${uuidv4().substring(0, 8)}`,
      text,
      authorId: context.user.id,
      authorName: author?.displayName || author?.username || 'Unknown',
      timestamp: new Date().toISOString(),
    };

    const existing = team.nodeNotes || {};
    const updatedNotes = { ...existing, [nodeId]: [...(existing[nodeId] || []), comment] };
    await team.update({ nodeNotes: updatedNotes });
    await team.reload();

    logger.info(`[addNodeComment] ✅ teamId=${teamId} nodeId=${nodeId} by=${comment.authorName}`);
    return team;
  },

  deleteNodeComment: async (_, { eventId, teamId, nodeId, commentId }, context) => {
    if (!(await isEventAdminOrRef(context.user?.id, eventId))) {
      throw new Error('Not authorized. Admin or ref access required.');
    }

    const team = await GRTeam.findOne({ where: { teamId, eventId } });
    if (!team) throw new Error('Team not found');

    const existing = team.nodeNotes || {};
    const comments = existing[nodeId] || [];
    const comment = comments.find((c) => c.id === commentId);

    if (!comment) throw new Error('Comment not found');
    const isAdmin = context.user?.admin;
    if (!isAdmin && comment.authorId !== context.user?.id) {
      throw new Error('You can only delete your own comments.');
    }

    const updatedNotes = { ...existing, [nodeId]: comments.filter((c) => c.id !== commentId) };
    await team.update({ nodeNotes: updatedNotes });
    await team.reload();

    logger.info(`[deleteNodeComment] ✅ commentId=${commentId} teamId=${teamId}`);
    return team;
  },

  updateNodeProgress: async (_, { eventId, teamId, nodeId, value }, context) => {
    if (!(await isEventAdminOrRef(context.user?.id, eventId))) {
      throw new Error('Not authorized. Admin or ref access required.');
    }

    const [team, node] = await Promise.all([
      GRTeam.findOne({ where: { teamId, eventId } }),
      GRNode.findOne({ where: { nodeId, eventId } }),
    ]);
    if (!team) throw new Error('Team not found');
    if (!node) throw new Error('Node not found');

    const max = node.objective?.quantity ?? Infinity;
    const clamped = Math.max(0, Math.min(value, max));

    const updatedProgress = { ...(team.nodeProgress || {}), [nodeId]: clamped };
    team.nodeProgress = updatedProgress;
    team.changed('nodeProgress', true);
    await team.save();
    await team.reload();
    await pubsub.publish(`NODE_PROGRESS_UPDATED_${eventId}`, {
      nodeProgressUpdated: { eventId, teamId, nodeId, value: clamped },
    });

    logger.info(`[updateNodeProgress] ✅ teamId=${teamId} nodeId=${nodeId} value=${clamped}`);
    return team;
  },

  toggleNodeInProgress: async (_, { eventId, teamId, nodeId }, context) => {
    const { authorized } = await canPerformTeamAction(context, teamId, eventId);
    if (!authorized) {
      throw new Error('Not authorized. Must be a team member or event admin.');
    }

    const [team, node, event] = await Promise.all([
      GRTeam.findOne({ where: { teamId, eventId } }),
      GRNode.findOne({ where: { nodeId, eventId } }),
      GREvent.findByPk(eventId),
    ]);
    if (!team) throw new Error('Team not found');

    const current = team.inProgressNodes || [];
    const isMarked = current.includes(nodeId);

    let updated;
    if (isMarked) {
      updated = current.filter((id) => id !== nodeId);
    } else {
      // One node per location group — remove any sibling in the same group before adding
      let base = [...current];
      if (node?.locationGroupId && event?.mapStructure?.locationGroups) {
        const group = event.mapStructure.locationGroups.find(
          (g) => g.groupId === node.locationGroupId
        );
        if (group) {
          const siblings = group.nodeIds.filter((id) => id !== nodeId);
          base = base.filter((id) => !siblings.includes(id));
        }
      }
      updated = [...base, nodeId];
    }

    team.inProgressNodes = updated;
    await team.save();
    await team.reload();

    await pubsub.publish(`TEAM_UPDATED_${eventId}`, { teamUpdated: team });

    logger.info(`[toggleNodeInProgress] ✅ teamId=${teamId} nodeId=${nodeId} marked=${!isMarked}`);
    return team;
  },
};
