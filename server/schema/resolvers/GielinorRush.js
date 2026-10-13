const { v4: uuidv4 } = require('uuid');
const { GREvent, GRTeam, GRNode, GRSubmission, GRActivity, User } = require('../../db/models');
const { createBuff } = require('../../utils/gielinorRush/buffHelpers');
const {
  sendNodeCompletionNotification,
  sendAllNodesCompletedNotification,
} = require('../../utils/discordNotifications');
const { pubsub } = require('../pubsub');
const logger = require('../../utils/logger');
const {
  isEventAdminOrRef,
  canPerformTeamAction,
} = require('./gielinorRush/auth');
const queries = require('./gielinorRush/queries');
const lifecycleMutations = require('./gielinorRush/lifecycle');
const teamMutations = require('./gielinorRush/teams');
const staffMutations = require('./gielinorRush/staff');
const submissionMutations = require('./gielinorRush/submissions');
const buffMutations = require('./gielinorRush/buffs');
const { getCompletedNodeInGroup } = require('./gielinorRush/helpers');

// ============================================================
// HELPER FUNCTIONS
// ============================================================

const logGRActivity = async (eventId, teamId, type, data = {}) => {
  const activity = {
    id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    eventId,
    teamId,
    type,
    data,
    timestamp: new Date().toISOString(),
  };

  try {
    await GRActivity.create(activity);
  } catch (err) {
    logger.error('❌ Failed to save activity:', err.message);
  }

  const topic = `GR_ACTIVITY_${eventId}`;
  await pubsub.publish(topic, { grActivity: activity });
  return activity;
};

// ============================================================
// RESOLVERS
// ============================================================

const GielinorRushResolvers = {
  Query: queries,

  Mutation: {
    ...lifecycleMutations,
    ...teamMutations,
    ...staffMutations,
    ...submissionMutations,
    ...buffMutations,

    visitInn: async (_, { eventId, teamId, nodeId }, context) => {
      logger.info(`[visitInn] eventId=${eventId} teamId=${teamId} nodeId=${nodeId}`);

      const authCheck = await canPerformTeamAction(context, teamId, eventId);
      if (!authCheck.authorized) {
        logger.warn(`[visitInn] ⚠️ unauthorized userId=${context.user?.id}`);
        throw new Error('Not authorized. You must be a member of this team.');
      }

      const [event, team, node] = await Promise.all([
        GREvent.findByPk(eventId),
        GRTeam.findOne({ where: { teamId, eventId } }),
        GRNode.findByPk(nodeId),
      ]);

      if (!event) throw new Error('Event not found');
      if (!team) throw new Error('Team not found');
      if (!node || node.eventId !== eventId) throw new Error('Node not found');

      if (event.startDate && new Date() < new Date(event.startDate))
        throw new Error("Event hasn't started yet.");

      if (node.nodeType !== 'INN') throw new Error('This node is not an Inn');
      if (!team.availableNodes?.includes(nodeId))
        throw new Error('This inn is not available to your team');

      // Inn is no longer completed on visit — completion happens on purchase.
      logger.info(`[visitInn] inn is available, no state change teamId=${teamId} nodeId=${nodeId}`);
      await team.reload();
      return team;
    },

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
      const inProgressNodes = (team.inProgressNodes || []).filter(
        (id) => !groupNodeIds.includes(id)
      );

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
    // location groups) and restores rewards (GP, keys, buffs) without logging activity or
    // sending notifications. Use for correcting state after erroneous uncompletes.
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
      const inProgressNodes = (team.inProgressNodes || []).filter(
        (id) => !groupNodeIds.includes(id)
      );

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

      logger.info(
        `[toggleNodeInProgress] ✅ teamId=${teamId} nodeId=${nodeId} marked=${!isMarked}`
      );
      return team;
    },

    purchaseInnReward: async (_, { eventId, teamId, rewardId, keySelection }, context) => {
      logger.info(`[purchaseInnReward] eventId=${eventId} teamId=${teamId} rewardId=${rewardId}`);

      const event = await GREvent.findByPk(eventId);
      if (!event) throw new Error('Event not found');

      if (event.startDate && new Date() < new Date(event.startDate))
        throw new Error("Event hasn't started yet.");

      const nodes = context.loaders ? await context.loaders.nodesByEventId.load(eventId) : [];

      let innNode = null;
      let reward = null;

      for (const node of nodes) {
        if (node.availableRewards) {
          const foundReward = node.availableRewards.find((r) => r.reward_id === rewardId);
          if (foundReward) {
            innNode = node;
            reward = foundReward;
            break;
          }
        }
      }

      if (!reward || !innNode) throw new Error('Reward not found');

      // Serialize concurrent purchases for the same team by acquiring a row-level
      // lock inside a transaction. Without this, two overlapping requests can
      // both pass the "already purchased" and "sufficient keys" checks and each
      // credit the payout while double-spending keys.
      const sequelize = GRTeam.sequelize;
      const { team, keysSpent } = await sequelize.transaction(async (t) => {
        const lockedTeam = await GRTeam.findOne({
          where: { eventId, teamId },
          lock: t.LOCK.UPDATE,
          transaction: t,
        });
        if (!lockedTeam) throw new Error('Team not found');

        const alreadyPurchased = lockedTeam.innTransactions?.some(
          (tx) => tx.nodeId === innNode.nodeId
        );
        if (alreadyPurchased) throw new Error('Team has already purchased from this Inn');

        if (!lockedTeam.availableNodes?.includes(innNode.nodeId))
          throw new Error('This inn is not available to your team');

        // Aggregate cost by kind: exact-color demand is deducted first, then a single
        // "any" budget consumes from what remains. Avoids two bugs the old per-cost-entry
        // loop had:
        //   (a) exact-color demand overlapping with "any" (i.e. 2 red + 1 any vs 2 red keys)
        //       was incorrectly marked affordable.
        //   (b) multiple "any" cost entries on one reward would re-consume the caller's
        //       selection quantities on each pass.
        const exactColorDemand = {};
        let anyCostTotal = 0;
        for (const cost of reward.key_cost) {
          if (cost.color === 'any') {
            anyCostTotal += cost.quantity;
          } else {
            exactColorDemand[cost.color] = (exactColorDemand[cost.color] || 0) + cost.quantity;
          }
        }

        // Validate exact-color demand
        for (const [color, needed] of Object.entries(exactColorDemand)) {
          const teamKey = lockedTeam.keysHeld.find((k) => k.color === color);
          if (!teamKey || teamKey.quantity < needed) {
            throw new Error(`Insufficient ${color} keys`);
          }
        }

        // Validate remaining keys (after exact-color demand is set aside) cover the "any" total
        if (anyCostTotal > 0) {
          const availableForAny = lockedTeam.keysHeld.reduce(
            (sum, k) => sum + Math.max(0, k.quantity - (exactColorDemand[k.color] || 0)),
            0
          );
          if (availableForAny < anyCostTotal) throw new Error('Insufficient keys');
        }

        // If the caller supplied an explicit selection for "any" costs, validate it
        // sums to the required "any" quantity and doesn't step on exact-color demand.
        const hasSelection = Array.isArray(keySelection) && keySelection.length > 0;
        let selectionByColor = null;
        if (hasSelection) {
          const selectionTotal = keySelection.reduce((sum, k) => sum + k.quantity, 0);
          if (selectionTotal !== anyCostTotal) {
            throw new Error(
              `Key selection totals ${selectionTotal} but reward requires ${anyCostTotal} "any" keys`
            );
          }
          // Collapse per-color entries in case the client sent the same color twice.
          selectionByColor = {};
          for (const sel of keySelection) {
            selectionByColor[sel.color] = (selectionByColor[sel.color] || 0) + sel.quantity;
          }
          for (const [color, needed] of Object.entries(selectionByColor)) {
            const teamKey = lockedTeam.keysHeld.find((k) => k.color === color);
            const available = (teamKey?.quantity || 0) - (exactColorDemand[color] || 0);
            if (needed > available) {
              throw new Error(`Insufficient ${color} keys for selection`);
            }
          }
        }

        // Deduct: exact-color costs first, then the single "any" budget.
        const spent = [];
        for (const [color, needed] of Object.entries(exactColorDemand)) {
          const teamKey = lockedTeam.keysHeld.find((k) => k.color === color);
          teamKey.quantity -= needed;
          spent.push({ color, quantity: needed });
        }
        if (anyCostTotal > 0) {
          let remaining = anyCostTotal;
          if (hasSelection) {
            for (const [color, qty] of Object.entries(selectionByColor)) {
              if (remaining <= 0) break;
              const teamKey = lockedTeam.keysHeld.find((k) => k.color === color);
              if (!teamKey) continue;
              const toDeduct = Math.min(qty, remaining);
              teamKey.quantity -= toDeduct;
              remaining -= toDeduct;
              spent.push({ color, quantity: toDeduct });
            }
          } else {
            for (const key of lockedTeam.keysHeld) {
              if (remaining <= 0) break;
              const toDeduct = Math.min(key.quantity, remaining);
              key.quantity -= toDeduct;
              remaining -= toDeduct;
              spent.push({ color: key.color, quantity: toDeduct });
            }
          }
        }

        lockedTeam.keysHeld = lockedTeam.keysHeld.filter((k) => k.quantity > 0);
        lockedTeam.changed('keysHeld', true);

        const currentPotBigInt = BigInt(lockedTeam.currentPot || 0);
        const payoutBigInt = BigInt(reward.payout || 0);
        lockedTeam.currentPot = (currentPotBigInt + payoutBigInt).toString();

        const activeBuffs = [...(lockedTeam.activeBuffs || [])];
        const grantedBuffIds = [];
        if (reward.buffs?.length > 0) {
          reward.buffs.forEach((buffReward) => {
            try {
              const newBuff = createBuff(buffReward.buffType);
              activeBuffs.push(newBuff);
              grantedBuffIds.push(newBuff.buffId);
            } catch (err) {
              logger.warn(
                `[purchaseInnReward] failed to create buff ${buffReward.buffType}:`,
                err.message
              );
            }
          });
          lockedTeam.activeBuffs = activeBuffs;
          lockedTeam.changed('activeBuffs', true);
        }

        lockedTeam.innTransactions = [
          ...(lockedTeam.innTransactions || []),
          {
            nodeId: innNode.nodeId,
            rewardId: reward.reward_id,
            keysSpent: spent,
            payout: reward.payout,
            buffsGranted: reward.buffs || [],
            buffIds: grantedBuffIds,
            purchasedAt: new Date().toISOString(),
          },
        ];
        lockedTeam.changed('innTransactions', true);

        // Complete the inn on purchase (not on visit)
        const completedNodes = [...(lockedTeam.completedNodes || []), innNode.nodeId];
        const availableNodes = (lockedTeam.availableNodes || []).filter(
          (n) => n !== innNode.nodeId
        );
        const nodeUnlockTimes = { ...(lockedTeam.nodeUnlockTimes || {}) };
        const now = new Date().toISOString();
        if (innNode.unlocks?.length > 0) {
          innNode.unlocks.forEach((unlockedNodeId) => {
            if (
              !availableNodes.includes(unlockedNodeId) &&
              !completedNodes.includes(unlockedNodeId)
            ) {
              availableNodes.push(unlockedNodeId);
              nodeUnlockTimes[unlockedNodeId] = now;
            }
          });
        }
        lockedTeam.completedNodes = completedNodes;
        lockedTeam.changed('completedNodes', true);
        lockedTeam.availableNodes = availableNodes;
        lockedTeam.changed('availableNodes', true);
        lockedTeam.nodeUnlockTimes = nodeUnlockTimes;
        lockedTeam.changed('nodeUnlockTimes', true);

        await lockedTeam.save({ transaction: t });
        return { team: lockedTeam, keysSpent: spent };
      });

      await logGRActivity(eventId, teamId, 'inn_purchased', {
        innId: innNode.nodeId,
        innName: innNode.title,
        rewardId: reward.reward_id,
        keysSpent,
        gpEarned: reward.payout,
        buffsEarned: reward.buffs || [],
      });

      logger.info(
        `[purchaseInnReward] ✅ teamId=${teamId} purchased rewardId=${rewardId} payout=${reward.payout}`
      );
      return team;
    },

    adminRefundInnPurchase: async (_, { eventId, teamId, nodeId }, context) => {
      logger.info(`[adminRefundInnPurchase] eventId=${eventId} teamId=${teamId} nodeId=${nodeId}`);

      if (!context.user) throw new Error('Not authenticated');
      const isAdminOrRef = await isEventAdminOrRef(context.user.id, eventId);
      if (!isAdminOrRef) throw new Error('Not authorized');

      const team = await GRTeam.findOne({ where: { eventId, teamId } });
      if (!team) throw new Error('Team not found');

      await team.reload();

      const transaction = team.innTransactions?.find((t) => t.nodeId === nodeId);
      if (!transaction) throw new Error('No inn purchase found for this node');

      // Restore keys
      const keysHeld = [...(team.keysHeld || [])];
      for (const spent of transaction.keysSpent || []) {
        const existing = keysHeld.find((k) => k.color === spent.color);
        if (existing) {
          existing.quantity += spent.quantity;
        } else {
          keysHeld.push({ color: spent.color, quantity: spent.quantity });
        }
      }
      team.keysHeld = keysHeld;
      team.changed('keysHeld', true);

      // Refund GP
      const currentPotBigInt = BigInt(team.currentPot || 0);
      const payoutBigInt = BigInt(transaction.payout || 0);
      team.currentPot = (currentPotBigInt - payoutBigInt).toString();

      // Remove buffs granted by this purchase
      if (transaction.buffIds?.length > 0) {
        team.activeBuffs = (team.activeBuffs || []).filter(
          (b) => !transaction.buffIds.includes(b.buffId)
        );
      } else if (transaction.buffsGranted?.length > 0) {
        // Fallback for older transactions: match by buffType, remove first match per type
        const activeBuffs = [...(team.activeBuffs || [])];
        for (const granted of transaction.buffsGranted) {
          const idx = activeBuffs.findIndex((b) => b.buffType === granted.buffType);
          if (idx !== -1) activeBuffs.splice(idx, 1);
        }
        team.activeBuffs = activeBuffs;
      }
      team.changed('activeBuffs', true);

      // Remove the transaction
      team.innTransactions = (team.innTransactions || []).filter((t) => t.nodeId !== nodeId);
      team.changed('innTransactions', true);

      // Un-complete the inn — move it back to available so team can purchase again
      team.completedNodes = (team.completedNodes || []).filter((n) => n !== nodeId);
      team.changed('completedNodes', true);
      if (!team.availableNodes?.includes(nodeId)) {
        team.availableNodes = [...(team.availableNodes || []), nodeId];
        team.changed('availableNodes', true);
      }

      await team.save();

      await logGRActivity(eventId, teamId, 'inn_refunded', {
        innId: nodeId,
        keysRefunded: transaction.keysSpent || [],
        gpRefunded: transaction.payout,
        buffsRemoved: transaction.buffsGranted || [],
        refundedBy: context.user.id,
      });

      logger.info(`[adminRefundInnPurchase] ✅ teamId=${teamId} nodeId=${nodeId} refunded`);
      return team;
    },
  },
};

module.exports = GielinorRushResolvers;
