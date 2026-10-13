import {
  Avatar,
  Badge,
  Box,
  Button,
  HStack,
  Icon,
  IconButton,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  Text,
  Tooltip,
  useClipboard,
  VStack,
} from '@chakra-ui/react';
import { CheckIcon, CopyIcon } from '@chakra-ui/icons';
import { FaUsers, FaUserTimes } from 'react-icons/fa';
import { buildDiscordMentions } from './unverifiedMembers';

function CopyIdButton({ id }) {
  const { onCopy, hasCopied } = useClipboard(id);

  return (
    <Tooltip label={hasCopied ? 'Copied!' : 'Copy Discord ID'} hasArrow placement="top">
      <IconButton
        size="xs"
        icon={hasCopied ? <CheckIcon /> : <CopyIcon />}
        onClick={onCopy}
        variant="ghost"
        color={hasCopied ? 'green.400' : 'gray.500'}
        _hover={{ color: 'white' }}
        aria-label="Copy Discord ID"
      />
    </Tooltip>
  );
}

export default function UnverifiedMembersModal({ isOpen, onClose, groups, count }) {
  const allMentions = buildDiscordMentions(groups);
  const { onCopy: onCopyAll, hasCopied: hasCopiedAll } = useClipboard(allMentions);

  return (
    <Modal isOpen={isOpen} onClose={onClose} scrollBehavior="inside" size="md">
      <ModalOverlay />
      <ModalContent bg="gray.800" color="white">
        <ModalHeader pb={2}>
          <HStack spacing={2}>
            <Icon as={FaUserTimes} color="yellow.400" />
            <Text>Unverified Members</Text>
            <Badge colorScheme="yellow" variant="solid">
              {count}
            </Badge>
          </HStack>
          <Text fontSize="xs" fontWeight="normal" color="gray.400" mt={1}>
            These players haven't linked a site account. They won't see team progress on the site.
          </Text>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={6}>
          <VStack align="stretch" spacing={4}>
            <Box p={3} bg="gray.700" borderRadius="md">
              <Text fontSize="xs" color="gray.400" mb={2}>
                Paste into Discord to ping everyone at once:
              </Text>
              <HStack>
                <Text
                  fontSize="xs"
                  fontFamily="mono"
                  color="gray.200"
                  flex={1}
                  noOfLines={2}
                  wordBreak="break-all"
                >
                  {allMentions}
                </Text>
                <Button
                  size="xs"
                  leftIcon={hasCopiedAll ? <CheckIcon /> : <CopyIcon />}
                  colorScheme={hasCopiedAll ? 'green' : 'yellow'}
                  variant="solid"
                  onClick={onCopyAll}
                  flexShrink={0}
                >
                  {hasCopiedAll ? 'Copied!' : 'Copy All'}
                </Button>
              </HStack>
            </Box>
            {groups.map((team) => (
              <Box key={team.teamId}>
                <HStack mb={2}>
                  <Icon as={FaUsers} color="gray.400" boxSize={3} />
                  <Text
                    fontSize="xs"
                    fontWeight="semibold"
                    color="gray.400"
                    textTransform="uppercase"
                    letterSpacing="wide"
                  >
                    {team.teamName}
                  </Text>
                  <Badge colorScheme="yellow" fontSize="xs" variant="subtle">
                    {team.members.length}
                  </Badge>
                </HStack>
                <VStack align="stretch" spacing={1}>
                  {team.members.map((member) => (
                    <HStack
                      key={member.discordUserId}
                      p={2}
                      bg="gray.700"
                      borderRadius="md"
                      justify="space-between"
                    >
                      <HStack spacing={2}>
                        <Avatar
                          size="xs"
                          name={member.discordUsername || member.discordUserId}
                          src={
                            member.discordAvatar
                              ? `https://cdn.discordapp.com/avatars/${member.discordUserId}/${member.discordAvatar}.png`
                              : undefined
                          }
                          bg="gray.600"
                        />
                        <VStack align="start" spacing={0}>
                          <Text fontSize="sm" fontWeight="medium">
                            {member.discordUsername || 'Unknown'}
                          </Text>
                          <Text fontSize="xs" color="gray.400" fontFamily="mono">
                            {member.discordUserId}
                          </Text>
                        </VStack>
                      </HStack>
                      <CopyIdButton id={member.discordUserId} />
                    </HStack>
                  ))}
                </VStack>
              </Box>
            ))}
          </VStack>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
