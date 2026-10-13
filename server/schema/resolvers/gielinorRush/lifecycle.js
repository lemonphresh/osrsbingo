const { v4: uuidv4 } = require('uuid');
const { GREvent, GRTeam, GRNode } = require('../../../db/models');
const { generateMap } = require('../../../utils/gielinorRush/grMapGenerator');
const { getDefaultContentSelections } = require('../../../utils/gielinorRush/objectiveBuilder');
const { invalidateEventNodes } = require('../../../utils/gielinorRush/nodeCache');
const { verifyGuild } = require('../../../../bot/utils/verify');
const { sendLaunchMessage, sendCompleteMessage } = require('../../../../bot/verify');
const logger = require('../../../utils/logger');
const { isEventAdmin } = require('./auth');

const calculateDerivedValues = (config, startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const durationInDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24));

  const hoursPerPlayerPerDay = config.estimated_hours_per_player_per_day || 2.0;
  const totalPlayerHoursPerTeam = config.players_per_team * durationInDays * hoursPerPlayerPerDay;

  const difficultyMultiplier = { easy: 0.7, normal: 1.0, hard: 1.3, sweatlord: 1.6 };
  const baseHoursPerNode = 1.5;
  const hoursPerNode = baseHoursPerNode * (difficultyMultiplier[config.difficulty] || 1.0);

  const nodesNeeded = Math.ceil(totalPlayerHoursPerTeam / hoursPerNode);
  const locationGroups = Math.ceil(nodesNeeded / 3);
  const totalNodes = locationGroups * 3;
  const completableNodesPerTeam = locationGroups;

  const nodeToInnRatio = config.node_to_inn_ratio || 5;
  const numOfInns = Math.floor(locationGroups / nodeToInnRatio);

  const maxRewardPerTeam = config.prize_pool_total / config.num_of_teams;
  const rewardSplit = config.reward_split_ratio || { nodes: 0.7, inns: 0.3 };

  const nodeBudgetPerTeam = maxRewardPerTeam * rewardSplit.nodes;
  const innBudgetPerTeam = maxRewardPerTeam * rewardSplit.inns;

  const WORST_CASE_NODE_MULTIPLIER = 1.3;
  const WORST_CASE_INN_MULTIPLIER = 1.15;

  const avgGpPerNode = Math.floor(
    nodeBudgetPerTeam / (completableNodesPerTeam * WORST_CASE_NODE_MULTIPLIER)
  );
  const avgGpPerInn =
    numOfInns > 0 ? Math.floor(innBudgetPerTeam / (numOfInns * WORST_CASE_INN_MULTIPLIER)) : 0;

  return {
    max_reward_per_team: maxRewardPerTeam,
    expected_nodes_per_team: completableNodesPerTeam,
    total_player_hours_per_team: totalPlayerHoursPerTeam,
    hours_per_node: hoursPerNode,
    avg_gp_per_node: avgGpPerNode,
    avg_gp_per_inn: avgGpPerInn,
    num_of_inns: numOfInns,
    total_nodes: totalNodes,
    location_groups: locationGroups,
    completable_nodes_per_team: completableNodesPerTeam,
  };
};

module.exports = {
  createGREvent: async (_, { input }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    logger.info(`[createGREvent] userId=${context.user.id} eventName="${input.eventName}"`);

    function generateEventPassword() {
      const adjectives = [
        'SWIFT',
        'BRAVE',
        'WILD',
        'RUSH',
        'EPIC',
        'BOLD',
        'MIGHTY',
        'FIERCE',
        'NOBLE',
        'VALIANT',
        'BLAZING',
        'FEARLESS',
      ];
      const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
      const code = Math.random().toString(36).substring(2, 6).toUpperCase();
      return `${adj}-${code}`;
    }

    const eventId = `event_${uuidv4().substring(0, 8)}`;
    const config = input.eventConfig;
    const eventPassword = input.eventPassword || generateEventPassword();

    if (!config.prize_pool_total || !config.num_of_teams || !config.players_per_team) {
      throw new Error('Missing required event configuration fields');
    }

    const start = new Date(input.startDate);
    const end = new Date(input.endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new Error('Invalid start or end date');
    }

    const derivedValues = calculateDerivedValues(config, input.startDate, input.endDate);

    const eventData = {
      eventId,
      eventName: input.eventName,
      clanId: input.clanId || null,
      startDate: input.startDate,
      endDate: input.endDate,
      contentSelections: input.contentSelections,
      discordConfig: input.discordConfig || null,
      eventConfig: config,
      derivedValues,
      creatorId: context.user.id,
      adminIds: [context.user.id],
      status: 'DRAFT',
      eventPassword,
    };

    const event = await GREvent.create(eventData);
    logger.info(`[createGREvent] ✅ created eventId=${eventId}`);
    return event;
  },

  confirmDiscordSetup: async (_, { eventId, guildId }, context) => {
    if (!context.user) throw new Error('Not authenticated');

    const event = await GREvent.findByPk(eventId);
    if (!event) throw new Error('Event not found');

    // Verify bot is actually in the guild before confirming
    const { success, error } = await verifyGuild(guildId);
    if (!success) throw new Error(error || 'Bot not found in that server');

    await event.update({
      discordConfig: {
        ...event.discordConfig,
        guildId,
        confirmed: true,
      },
    });

    return { success: true, guildId };
  },

  launchEvent: async (_, { eventId }, context) => {
    if (!context.user) throw new Error('Not authenticated');

    const isAdmin = await isEventAdmin(context.user.id, eventId);
    if (!isAdmin) throw new Error('Not authorized. Admin access required.');

    const event = await GREvent.findByPk(eventId, {
      include: [{ model: GRTeam, as: 'teams' }],
    });
    if (!event) throw new Error('Event not found');
    if (event.status !== 'DRAFT') throw new Error('Event is not in draft status');

    await event.update({ status: 'PUBLIC' });

    const { guildId } = event.discordConfig || {};
    if (guildId) {
      sendLaunchMessage(guildId, eventId, event.eventName, event.teams, event.startDate).catch(
        (err) => logger.error('[launchEvent] launch message failed:', err.message)
      );
    }

    logger.info(`[launchEvent] ✅ eventId=${eventId} launched`);
    return event;
  },

  completeEvent: async (_, { eventId }, context) => {
    if (!context.user) throw new Error('Not authenticated');

    const isAdmin = await isEventAdmin(context.user.id, eventId);
    if (!isAdmin) throw new Error('Not authorized. Admin access required.');

    const event = await GREvent.findByPk(eventId, {
      include: [{ model: GRTeam, as: 'teams' }],
    });
    if (!event) throw new Error('Event not found');
    if (event.status !== 'PUBLIC') throw new Error('Event is not active');

    await event.update({ status: 'COMPLETED' });

    const { guildId } = event.discordConfig || {};
    if (guildId) {
      sendCompleteMessage(guildId, eventId, event.eventName, event.teams).catch((err) =>
        logger.error('[completeEvent] complete message failed:', err.message)
      );
    }

    logger.info(`[completeEvent] ✅ eventId=${eventId} completed`);
    return event;
  },

  generateGRMap: async (_, { eventId }) => {
    logger.info(`[generateGRMap] eventId=${eventId}`);
    const sequelize = GREvent.sequelize;
    const transaction = await sequelize.transaction();

    const MAP_COOLDOWN_MS = 60 * 1000; // 60 seconds

    try {
      const event = await GREvent.findByPk(eventId);
      if (!event) throw new Error('Event not found');

      if (event.status.toLowerCase() !== 'draft') {
        throw new Error(
          `Map cannot be regenerated once the event is ${event.status.toLowerCase()}. Only draft events can have their map regenerated.`
        );
      }

      if (event.lastMapGeneratedAt) {
        const elapsed = Date.now() - new Date(event.lastMapGeneratedAt).getTime();
        if (elapsed < MAP_COOLDOWN_MS) {
          const secondsLeft = Math.ceil((MAP_COOLDOWN_MS - elapsed) / 1000);
          throw new Error(
            `Map was recently generated. Please wait ${secondsLeft} more second${
              secondsLeft === 1 ? '' : 's'
            } before regenerating.`
          );
        }
      }

      if (!event.eventConfig) throw new Error('Event configuration is missing');
      if (!event.derivedValues) throw new Error('Event derived values are missing');

      await GRNode.destroy({ where: { eventId }, force: true, transaction });

      const contentSelections = event.contentSelections || getDefaultContentSelections();
      const generated = generateMap(event.eventConfig, event.derivedValues, contentSelections);
      const { mapStructure, nodes } = generated;

      logger.info(`[generateGRMap] generating ${nodes.length} nodes for eventId=${eventId}`);

      const validatedNodes = nodes.map((node, index) => ({
        nodeId: node.nodeId || `node_${String(index).padStart(3, '0')}`,
        eventId,
        nodeType: ['START', 'STANDARD', 'INN', 'TREASURE'].includes(node.nodeType)
          ? node.nodeType
          : 'STANDARD',
        title: node.title || 'Untitled Node',
        description: node.description || '',
        coordinates: node.coordinates || { x: 3222, y: 3218 },
        mapLocation: node.mapLocation || 'Unknown',
        locationGroupId: node.locationGroupId || null,
        prerequisites: Array.isArray(node.prerequisites) ? node.prerequisites : [],
        unlocks: Array.isArray(node.unlocks) ? node.unlocks : [],
        paths: Array.isArray(node.paths) ? node.paths : [],
        objective: node.objective || null,
        rewards: node.rewards || null,
        difficultyTier: node.difficultyTier || null,
        innTier: node.innTier || null,
        availableRewards: node.availableRewards || null,
      }));

      await event.update({ mapStructure, lastMapGeneratedAt: new Date() }, { transaction });
      await GRNode.bulkCreate(validatedNodes, { transaction, validate: true });

      const startNode = validatedNodes.find((n) => n.nodeType === 'START');
      const startNodeId = startNode ? startNode.nodeId : validatedNodes[0]?.nodeId;

      if (startNodeId) {
        const mapGenTime = new Date().toISOString();
        await GRTeam.update(
          {
            completedNodes: [],
            availableNodes: [startNodeId],
            keysHeld: [],
            currentPot: '0',
            nodeUnlockTimes: { [startNodeId]: mapGenTime },
          },
          { where: { eventId }, transaction }
        );
      }

      await transaction.commit();
      invalidateEventNodes(eventId);
      logger.info(
        `[generateGRMap] ✅ map generated for eventId=${eventId} nodes=${validatedNodes.length}`
      );
      return GREvent.findByPk(eventId);
    } catch (error) {
      if (transaction && !transaction.finished) await transaction.rollback();
      logger.error(`[generateGRMap] ❌ failed for eventId=${eventId}:`, error.message);
      throw new Error(`Failed to generate map: ${error.message}`);
    }
  },

  updateGREvent: async (_, { eventId, input }) => {
    logger.info(`[updateGREvent] eventId=${eventId} fields=${Object.keys(input).join(',')}`);
    const event = await GREvent.findByPk(eventId);
    if (!event) throw new Error('Event not found');

    if (input.eventConfig || input.startDate || input.endDate) {
      const config = input.eventConfig || event.eventConfig;
      input.derivedValues = calculateDerivedValues(
        config,
        input.startDate || event.startDate,
        input.endDate || event.endDate
      );
    }

    if (input.discordConfig) {
      input.discordConfig = { ...(event.discordConfig || {}), ...input.discordConfig };
    }

    await event.update(input);
    return event;
  },

  deleteGREvent: async (_, { eventId }) => {
    logger.info(`[deleteGREvent] eventId=${eventId}`);
    const event = await GREvent.findByPk(eventId);
    if (!event) throw new Error('Event not found');
    invalidateEventNodes(eventId);
    await event.destroy();
    logger.info(`[deleteGREvent] ✅ deleted eventId=${eventId}`);
    return { success: true, message: 'Event deleted successfully' };
  },
};
