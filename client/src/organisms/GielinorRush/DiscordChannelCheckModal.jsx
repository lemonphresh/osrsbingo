import {
  Badge,
  Box,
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
import { FaDiscord } from 'react-icons/fa';
import { getDiscordChannelCheckState } from './discordChannelCheck';

export default function DiscordChannelCheckModal({ isOpen, onClose, loading, data }) {
  const state = getDiscordChannelCheckState(loading, data);

  return (
    <Modal isOpen={isOpen} onClose={onClose} scrollBehavior="inside" size="lg">
      <ModalOverlay />
      <ModalContent bg="gray.800" color="white">
        <ModalHeader pb={2}>
          <HStack spacing={2}>
            <Icon as={FaDiscord} color="blue.400" />
            <Text>Discord Channel Check</Text>
          </HStack>
          <Text fontSize="xs" fontWeight="normal" color="gray.400" mt={1}>
            Channels in this guild whose topic contains the event ID.
          </Text>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={6}>
          {state.kind === 'loading' ? (
            <VStack py={6} spacing={2}>
              <Icon as={FaDiscord} boxSize={8} color="blue.400" />
              <Text color="gray.400" fontSize="sm">
                Querying Discord…
              </Text>
            </VStack>
          ) : state.kind === 'idle' ? (
            <Text color="gray.500" fontSize="sm">
              No data yet.
            </Text>
          ) : state.kind === 'error' ? (
            <Box
              p={3}
              bg="red.900"
              borderRadius="md"
              borderLeft="3px solid"
              borderLeftColor="red.400"
            >
              <Text fontSize="sm" color="red.200">
                {state.message}
              </Text>
            </Box>
          ) : (
            <VStack align="stretch" spacing={4}>
              <Badge colorScheme="blue" fontSize="sm" px={2} py={1} alignSelf="start">
                {state.channels?.length ?? 0} channels found
              </Badge>

              {state.channels?.length === 0 ? (
                <Box p={3} bg="gray.700" borderRadius="md">
                  <Text fontSize="sm" color="gray.400">
                    No channels found with the event ID in their topic.
                  </Text>
                </Box>
              ) : (
                <VStack align="stretch" spacing={2}>
                  <Text
                    fontSize="xs"
                    fontWeight="semibold"
                    color="gray.400"
                    textTransform="uppercase"
                    letterSpacing="wide"
                  >
                    Channels
                  </Text>
                  {state.channels.map((channel) => (
                    <Box
                      key={channel.channelId}
                      p={3}
                      bg="gray.700"
                      borderRadius="md"
                      borderLeft="3px solid"
                      borderLeftColor="blue.400"
                    >
                      <HStack spacing={2}>
                        <Icon as={FaDiscord} color="blue.400" boxSize={3} />
                        <Text fontSize="sm" fontWeight="semibold">
                          #{channel.channelName}
                        </Text>
                      </HStack>
                      {channel.topic && (
                        <Text fontSize="xs" color="gray.400" mt={1} fontFamily="mono">
                          {channel.topic}
                        </Text>
                      )}
                    </Box>
                  ))}
                </VStack>
              )}
            </VStack>
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
