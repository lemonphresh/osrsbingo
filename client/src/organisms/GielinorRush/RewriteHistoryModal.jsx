import {
  Badge,
  Box,
  Button,
  Divider,
  HStack,
  Icon,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  Text,
  Tooltip,
  VStack,
} from '@chakra-ui/react';
import { FaHistory, FaUsers } from 'react-icons/fa';
import { formatRewriteTime, getRewriteHistoryState } from './rewriteHistory';

function CompletionRow({
  activity,
  team,
  isSafeToUndo,
  isCurrentlyCompleted,
  useUtc,
  uncompletingId,
  onUncomplete,
}) {
  const key = `${activity.teamId}:${activity.data?.nodeId}`;

  return (
    <Box
      p={2}
      bg="gray.700"
      borderRadius="md"
      borderLeft="3px solid"
      borderLeftColor={
        !isCurrentlyCompleted ? 'gray.600' : isSafeToUndo ? 'green.500' : 'orange.400'
      }
      opacity={!isCurrentlyCompleted ? 0.5 : 1}
    >
      <HStack justify="space-between" spacing={2}>
        <VStack align="start" spacing={0} flex={1} minW={0}>
          <Text fontSize="sm" fontWeight="medium" noOfLines={1}>
            {activity.data?.nodeTitle ?? activity.data?.nodeId}
          </Text>
          {!team && (
            <HStack spacing={1}>
              <Icon as={FaUsers} boxSize={3} color="gray.400" />
              <Text fontSize="xs" color="gray.400">
                {activity.teamId}
              </Text>
            </HStack>
          )}
        </VStack>
        <HStack spacing={2} flexShrink={0}>
          <Text fontSize="xs" color="gray.500">
            {formatRewriteTime(activity.timestamp, useUtc)}
          </Text>
          <Tooltip
            label={
              !isCurrentlyCompleted
                ? 'Already uncompleted'
                : isSafeToUndo
                ? 'Safe — most recent completion for this team'
                : 'Caution: later completions exist for this team'
            }
            hasArrow
            placement="top"
          >
            <Button
              size="xs"
              colorScheme={!isCurrentlyCompleted ? 'gray' : isSafeToUndo ? 'green' : 'orange'}
              variant={isSafeToUndo ? 'solid' : 'outline'}
              isLoading={uncompletingId === key}
              isDisabled={!!uncompletingId || !isCurrentlyCompleted}
              onClick={() => onUncomplete(activity.teamId, activity.data?.nodeId)}
            >
              Undo
            </Button>
          </Tooltip>
        </HStack>
      </HStack>
    </Box>
  );
}

export default function RewriteHistoryModal({
  isOpen,
  onClose,
  teams,
  activities,
  loading,
  hasMore,
  onLoadMore,
  useUtc,
  onUseUtcChange,
  locallyUncompleted,
  locallyReCompleted,
  uncompletingId,
  reCompletingId,
  onUncomplete,
  onReComplete,
}) {
  const { completionGroups, completionCount, uncompleted } = getRewriteHistoryState(
    activities,
    teams,
    locallyUncompleted,
    locallyReCompleted
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} scrollBehavior="inside" size="lg">
      <ModalOverlay />
      <ModalContent bg="gray.800" color="white">
        <ModalHeader pb={2}>
          <HStack justify="space-between" align="center" mr={8}>
            <HStack spacing={2}>
              <Icon as={FaHistory} color="orange.400" />
              <Text>Rewrite History Tool</Text>
            </HStack>
            <HStack spacing={1}>
              <Button
                size="xs"
                variant={!useUtc ? 'solid' : 'outline'}
                colorScheme={!useUtc ? 'orange' : 'gray'}
                color={!useUtc ? 'white' : 'gray.300'}
                onClick={() => onUseUtcChange(false)}
              >
                Local
              </Button>
              <Button
                size="xs"
                variant={useUtc ? 'solid' : 'outline'}
                colorScheme={useUtc ? 'orange' : 'gray'}
                color={useUtc ? 'white' : 'gray.300'}
                onClick={() => onUseUtcChange(true)}
              >
                UTC
              </Button>
            </HStack>
          </HStack>
          <Text fontSize="xs" fontWeight="normal" color="gray.400" mt={1}>
            Completions grouped by team — most recent first, safe to Undo top-down. Click the "load
            more" button at the bottom to also see the "recomplete" section, which shows recently
            uncompleted nodes that can be quickly re-completed if undone by mistake.{' '}
            <strong>TREAD LIGHTLY</strong>.
          </Text>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={6}>
          {loading && activities.length === 0 ? (
            <VStack py={6}>
              <Text color="gray.400" fontSize="sm">
                Loading…
              </Text>
            </VStack>
          ) : (
            <VStack align="stretch" spacing={4}>
              {completionGroups.map(({ teamId, activities: teamActivities }) => {
                const team = teams.find((candidate) => candidate.teamId === teamId);
                return (
                  <Box key={teamId}>
                    <HStack mb={2} spacing={2}>
                      <Icon as={FaUsers} color="orange.400" boxSize={3} />
                      <Text
                        fontSize="xs"
                        fontWeight="semibold"
                        color="orange.300"
                        textTransform="uppercase"
                        letterSpacing="wide"
                      >
                        {team?.teamName ?? teamId}
                      </Text>
                      <Badge colorScheme="orange" fontSize="xs" variant="subtle">
                        {teamActivities.length} nodes
                      </Badge>
                    </HStack>
                    <VStack align="stretch" spacing={1}>
                      {teamActivities.map((completion) => (
                        <CompletionRow
                          key={completion.activity.id}
                          {...completion}
                          team={team}
                          useUtc={useUtc}
                          uncompletingId={uncompletingId}
                          onUncomplete={onUncomplete}
                        />
                      ))}
                    </VStack>
                  </Box>
                );
              })}
              {completionCount === 0 && (
                <Text color="gray.500" fontSize="sm" textAlign="center" py={4}>
                  No completions yet
                </Text>
              )}
              {hasMore && (
                <Button
                  size="sm"
                  variant="outline"
                  colorScheme="gray"
                  color="grey.300"
                  isLoading={loading}
                  onClick={onLoadMore}
                  mt={2}
                >
                  Load older entries
                </Button>
              )}
            </VStack>
          )}

          {uncompleted.length > 0 && (
            <>
              <Divider borderColor="gray.600" mt={4} mb={3} />
              <Text
                fontSize="xs"
                fontWeight="semibold"
                color="yellow.300"
                textTransform="uppercase"
                letterSpacing="wide"
                mb={2}
              >
                Uncomplete History — nodes that were completed then undone
              </Text>
              <Text fontSize="xs" color="gray.500" mb={3}>
                Re-complete silently: fixes game state only — no rewards granted, no notifications
                sent.
              </Text>
              <VStack align="stretch" spacing={1}>
                {uncompleted.map((activity) => {
                  const team = teams.find((candidate) => candidate.teamId === activity.teamId);
                  const key = `${activity.teamId}:${activity.data?.nodeId}`;
                  return (
                    <Box
                      key={key}
                      p={2}
                      bg="gray.700"
                      borderRadius="md"
                      borderLeft="3px solid"
                      borderLeftColor="yellow.500"
                    >
                      <HStack justify="space-between" spacing={2}>
                        <VStack align="start" spacing={0} flex={1} minW={0}>
                          <Text fontSize="sm" fontWeight="medium" noOfLines={1}>
                            {activity.data?.nodeTitle ?? activity.data?.nodeId}
                          </Text>
                          <HStack spacing={1}>
                            <Icon as={FaUsers} boxSize={3} color="gray.400" />
                            <Text fontSize="xs" color="gray.400">
                              {team?.teamName ?? activity.teamId}
                            </Text>
                            <Text fontSize="xs" color="gray.600">
                              ·
                            </Text>
                            <Text fontSize="xs" color="gray.500">
                              originally {formatRewriteTime(activity.timestamp, false)}
                            </Text>
                          </HStack>
                        </VStack>
                        <Button
                          size="xs"
                          colorScheme="yellow"
                          variant="solid"
                          isLoading={reCompletingId === key}
                          isDisabled={!!reCompletingId || !!uncompletingId}
                          onClick={() => onReComplete(activity.teamId, activity.data?.nodeId)}
                        >
                          Re-complete
                        </Button>
                      </HStack>
                    </Box>
                  );
                })}
              </VStack>
            </>
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
