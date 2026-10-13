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
import { FaUnlock } from 'react-icons/fa';
import { formatUnlockTime, getUnlockHistorySections } from './unlockHistory';

export default function UnlockHistoryModal({
  isOpen,
  onClose,
  event,
  teams,
  useUtc,
  onUseUtcChange,
}) {
  const sections = getUnlockHistorySections(teams, event?.nodes || [], useUtc);

  return (
    <Modal isOpen={isOpen} onClose={onClose} scrollBehavior="inside" size="lg">
      <ModalOverlay />
      <ModalContent bg="gray.800" color="white" maxH={{ base: '90dvh', md: '80vh' }}>
        <ModalHeader pb={2}>
          <HStack justify="space-between" align="center" mr={8}>
            <HStack spacing={2}>
              <Icon as={FaUnlock} color="teal.400" />
              <Text>Unlock History</Text>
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
          </HStack>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody overflowY="auto" pb={4}>
          {sections.length === 0 ? (
            <Text color="gray.500" fontSize="sm" textAlign="center" py={8}>
              No unlock data yet. Timestamps are recorded as nodes are unlocked going forward.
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
                    {entries.map(({ team, nodeId, timestamp, node }, index) => (
                      <HStack
                        key={`${team.teamId}-${nodeId}-${index}`}
                        spacing={3}
                        px={2}
                        py={1}
                        borderRadius="md"
                        _hover={{ bg: 'whiteAlpha.100' }}
                      >
                        <Text fontSize="xs" color="gray.500" flexShrink={0} w="72px">
                          {formatUnlockTime(timestamp, useUtc)}
                        </Text>
                        <Badge bg="teal.700" color="teal.200" fontSize="xs" flexShrink={0}>
                          {team.teamName}
                        </Badge>
                        <Text fontSize="sm" color="white" noOfLines={1} flex={1} minW={0}>
                          {node?.title ?? nodeId}
                        </Text>
                      </HStack>
                    ))}
                  </VStack>
                </Box>
              ))}
            </VStack>
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
