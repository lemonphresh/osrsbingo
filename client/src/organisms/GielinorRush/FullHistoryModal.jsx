import {
  Badge,
  Box,
  Button,
  HStack,
  Icon,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  Text,
  VStack,
} from '@chakra-ui/react';
import { FaBook } from 'react-icons/fa';
import {
  activityConfig,
  getHistoryNodeName,
  getHistoryRewards,
  getHistorySections,
} from './fullHistory';

export default function FullHistoryModal({
  isOpen,
  onClose,
  teams,
  activities,
  loading,
  hasMore,
  onLoadMore,
  useUtc,
  onUseUtcChange,
  teamFilter,
  onTeamFilterChange,
}) {
  const sections = getHistorySections(activities, teamFilter, useUtc);

  return (
    <Modal isOpen={isOpen} onClose={onClose} scrollBehavior="inside" size="xl">
      <ModalOverlay />
      <ModalContent
        bg="gray.800"
        color="white"
        maxH={{ base: '90dvh', md: '85vh' }}
        overflowY="auto"
      >
        <ModalHeader pb={2}>
          <HStack justify="space-between" align="start" mr={8}>
            <VStack align="start" spacing={1}>
              <HStack spacing={2}>
                <Icon as={FaBook} color="teal.400" />
                <Text>Comprehensive Move History</Text>
              </HStack>
              <HStack spacing={1}>
                <Button
                  size="xs"
                  variant={!useUtc ? 'solid' : 'outline'}
                  colorScheme={!useUtc ? 'teal' : 'gray'}
                  color={!useUtc ? 'white' : 'gray.300'}
                  onClick={() => onUseUtcChange(false)}
                >
                  Local
                </Button>
                <Button
                  size="xs"
                  variant={useUtc ? 'solid' : 'outline'}
                  colorScheme={useUtc ? 'teal' : 'gray'}
                  color={useUtc ? 'white' : 'gray.300'}
                  onClick={() => onUseUtcChange(true)}
                >
                  UTC
                </Button>
              </HStack>
            </VStack>
            <HStack spacing={1} flexWrap="wrap" justify="flex-end" flex={1} ml={3}>
              <Button
                size="xs"
                variant={teamFilter === null ? 'solid' : 'outline'}
                colorScheme={teamFilter === null ? 'teal' : 'gray'}
                color={teamFilter === null ? 'white' : 'gray.300'}
                onClick={() => onTeamFilterChange(null)}
              >
                All
              </Button>
              {teams.map((team) => (
                <Button
                  key={team.teamId}
                  size="xs"
                  variant={teamFilter === team.teamId ? 'solid' : 'outline'}
                  colorScheme={teamFilter === team.teamId ? 'teal' : 'gray'}
                  color={teamFilter === team.teamId ? 'white' : 'gray.300'}
                  onClick={() =>
                    onTeamFilterChange((current) => (current === team.teamId ? null : team.teamId))
                  }
                >
                  {team.teamName}
                </Button>
              ))}
            </HStack>
          </HStack>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody
          overflowY="auto"
          css={{
            '&::-webkit-scrollbar': { height: '6px' },
            '&::-webkit-scrollbar-track': { background: 'transparent', borderRadius: '10px' },
            '&::-webkit-scrollbar-thumb': { background: '#abb8ceff', borderRadius: '10px' },
            scrollbarWidth: 'thin',
            scrollbarColor: '#abb8ceff transparent',
          }}
          pb={4}
        >
          {loading && sections.length === 0 ? (
            <VStack py={6}>
              <Text color="gray.400" fontSize="sm">
                Loading…
              </Text>
            </VStack>
          ) : sections.length === 0 ? (
            <Text color="gray.500" fontSize="sm" textAlign="center" py={8}>
              No activity recorded yet.
            </Text>
          ) : (
            <VStack align="stretch" spacing={4}>
              {sections.map(([date, entries]) => (
                <Box key={date}>
                  <Text
                    fontSize="xs"
                    fontWeight="semibold"
                    color="gray.400"
                    textTransform="uppercase"
                    letterSpacing="wide"
                    mb={2}
                  >
                    {date}
                  </Text>
                  <VStack align="stretch" spacing={1}>
                    {entries.map((activity) => {
                      const team = teams.find((candidate) => candidate.teamId === activity.teamId);
                      const config = activityConfig[activity.type] ?? {
                        label: activity.type,
                        color: 'gray.500',
                        scheme: 'gray',
                      };
                      const time = useUtc
                        ? `${new Date(activity.timestamp).toISOString().slice(11, 16)} UTC`
                        : new Date(activity.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          });
                      const rewards = getHistoryRewards(activity);

                      return (
                        <Box
                          key={activity.id}
                          p={2}
                          bg="gray.700"
                          borderRadius="md"
                          borderLeft="3px solid"
                          borderLeftColor={config.color}
                        >
                          <HStack spacing={2} align="flex-start">
                            <Text fontSize="xs" color="gray.500" flexShrink={0} w="50px" pt="2px">
                              {time}
                            </Text>
                            <VStack align="start" spacing={1} minW="110px">
                              <Badge bg="gray.600" color="gray.300" fontSize="xs" flexShrink={0}>
                                {team?.teamName ?? activity.teamId}
                              </Badge>
                              <Badge
                                colorScheme={config.scheme}
                                fontSize="xs"
                                flexShrink={0}
                                alignSelf="flex-start"
                              >
                                {config.label}
                              </Badge>
                            </VStack>
                            <VStack align="start" spacing={1} flex={1} minW={0}>
                              <HStack spacing={1} flexWrap="nowrap" minW={0}>
                                <Text
                                  fontSize="sm"
                                  fontWeight="medium"
                                  noOfLines={1}
                                  flex={1}
                                  minW={0}
                                >
                                  {getHistoryNodeName(activity)}
                                </Text>
                              </HStack>
                              {rewards.length > 0 && (
                                <HStack spacing={1} flexWrap="wrap">
                                  {rewards.map((reward) => (
                                    <Badge
                                      key={reward.key}
                                      colorScheme={reward.scheme}
                                      variant={reward.variant}
                                      fontSize="xs"
                                    >
                                      {reward.text}
                                    </Badge>
                                  ))}
                                </HStack>
                              )}
                            </VStack>
                          </HStack>
                        </Box>
                      );
                    })}
                  </VStack>
                </Box>
              ))}
              {hasMore && (
                <Button
                  size="sm"
                  variant="outline"
                  colorScheme="gray"
                  color="gray.300"
                  isLoading={loading}
                  onClick={onLoadMore}
                  mt={2}
                >
                  Load older entries
                </Button>
              )}
            </VStack>
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
