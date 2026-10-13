const { v4: uuidv4 } = require('uuid');
const { GREvent, GRTeam, GRNode, GRSubmission } = require('../../../db/models');
const {
  sendSubmissionApprovalNotification,
  sendSubmissionDenialNotification,
} = require('../../../utils/discordNotifications');
const { pubsub } = require('../../pubsub');
const logger = require('../../../utils/logger');
const { isEventAdminOrRef } = require('./auth');
const { getCompletedNodeInGroup } = require('./helpers');

module.exports = {
  submitNodeCompletion: async (
    _,
    { eventId, teamId, nodeId, proofUrl, submittedBy, submittedByUsername, channelId },
    context
  ) => {
    logger.info(
      `[submitNodeCompletion] eventId=${eventId} teamId=${teamId} nodeId=${nodeId} submittedBy=${submittedByUsername}`
    );

    const [event, team] = await Promise.all([
      GREvent.findByPk(eventId),
      GRTeam.findOne({ where: { teamId, eventId } }),
    ]);

    if (!event) throw new Error('Event not found');
    if (!team) throw new Error('Team not found');

    if (event.startDate && new Date() < new Date(event.startDate))
      throw new Error("Event hasn't started yet. Submissions open at the start time.");

    const nodes = context.loaders
      ? await context.loaders.nodesByEventId.load(eventId)
      : (
          await GREvent.findByPk(eventId, {
            include: [{ model: GRNode, as: 'nodes' }],
          })
        )?.nodes || [];

    if (!team.availableNodes.includes(nodeId)) {
      logger.warn(`[submitNodeCompletion] ⚠️ node ${nodeId} not available for teamId=${teamId}`);
      throw new Error('This node is not available to your team.');
    }

    const node = nodes.find((item) => item.nodeId === nodeId);

    if (node?.locationGroupId) {
      const completedNodeInGroup = getCompletedNodeInGroup(team, node.locationGroupId, {
        mapStructure: event.mapStructure,
      });
      if (completedNodeInGroup) {
        const completedNode = nodes.find((item) => item.nodeId === completedNodeInGroup);
        logger.warn(
          `[submitNodeCompletion] ⚠️ location group already completed for teamId=${teamId} nodeId=${nodeId}`
        );
        throw new Error(
          `Your team has already completed "${completedNode?.title}" at ${node.mapLocation}. Only one difficulty per location.`
        );
      }
    }

    const submissionId = `sub_${uuidv4().substring(0, 8)}`;
    const submission = await GRSubmission.create({
      submissionId,
      teamId,
      nodeId,
      submittedBy,
      proofUrl,
      status: 'PENDING_REVIEW',
      channelId: channelId || null,
      submittedByUsername,
    });

    logger.info(`[submitNodeCompletion] ✅ submission created submissionId=${submissionId}`);
    await pubsub.publish(`SUBMISSION_ADDED_${eventId}`, { submissionAdded: submission });
    return submission;
  },

  reviewSubmission: async (_, { submissionId, approved, reviewerId, denialReason }, context) => {
    logger.info(
      `[reviewSubmission] submissionId=${submissionId} approved=${approved} reviewerId=${reviewerId}`
    );

    const submission = await GRSubmission.findByPk(submissionId, {
      include: [{ model: GRTeam, as: 'team' }],
    });

    if (!submission) throw new Error('Submission not found');

    if (!(await isEventAdminOrRef(context.user?.id, submission.team.eventId))) {
      throw new Error('Not authorized. Admin or ref access required.');
    }

    if (submission.status !== 'PENDING_REVIEW') {
      throw new Error(
        `Submission has already been ${submission.status.toLowerCase()}. Refresh and try again.`
      );
    }

    const nodes = context.loaders
      ? await context.loaders.nodesByEventId.load(submission.team.eventId)
      : [];

    const node = nodes.find((item) => item.nodeId === submission.nodeId);
    const status = approved ? 'APPROVED' : 'DENIED';

    await submission.update({ status, reviewedBy: reviewerId, reviewedAt: new Date() });
    await submission.reload();

    logger.info(`[reviewSubmission] ✅ submission ${submissionId} marked ${status}`);

    await pubsub.publish(`SUBMISSION_REVIEWED_${submission.team.eventId}`, {
      submissionReviewed: submission,
    });

    if (submission.channelId && !submission.team?.completedNodes?.includes(submission.nodeId)) {
      const notificationData = {
        channelId: submission.channelId,
        submissionId: submission.submissionId,
        submittedBy: submission.submittedBy,
        nodeName: node?.title || 'Unknown Node',
        nodeLocation: node?.mapLocation || null,
        difficultyTier: node?.difficultyTier || null,
        teamName: submission.team?.teamName || 'Unknown Team',
        reviewerName: context.user?.displayName || context.user?.username || reviewerId,
        proofUrl: submission.proofUrl,
        teamPageUrl: `${process.env.FRONTEND_URL}/gielinor-rush/${submission.team.eventId}/team/${submission.team.teamId}`,
      };

      try {
        if (approved) {
          await sendSubmissionApprovalNotification(notificationData);
        } else {
          await sendSubmissionDenialNotification({
            ...notificationData,
            denialReason:
              denialReason ||
              'No specific reason provided, but common issues include missing proof or incorrect event password.',
          });
        }
      } catch (notifError) {
        logger.error(`[reviewSubmission] ❌ Discord notification failed:`, notifError.message);
      }
    }

    return submission;
  },
};
