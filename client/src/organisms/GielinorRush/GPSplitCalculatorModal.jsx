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
  Switch,
  Text,
  VStack,
} from '@chakra-ui/react';
import { FaTrophy } from 'react-icons/fa';
import { calculateGpSplit, formatSplitGp } from './gpSplitCalculator';

export default function GPSplitCalculatorModal({
  event,
  teams,
  isOpen,
  onClose,
  awardRemainder,
  setAwardRemainder,
  splitTopTwo,
  setSplitTopTwo,
}) {
  const { prizePoolTotal, totalEarned, prizePoolLeftover, isTopTied, teamSplits } =
    calculateGpSplit(event, teams, awardRemainder, splitTopTwo);

  return (
    <Modal isOpen={isOpen} onClose={onClose} scrollBehavior="inside" size="md">
      <ModalOverlay />
      <ModalContent bg="gray.800" color="white">
        <ModalHeader pb={2}>
          <HStack spacing={2}>
            <Icon as={FaTrophy} color="yellow.400" />
            <Text>GP Split Calculator</Text>
          </HStack>
          <Text fontSize="xs" fontWeight="normal" color="gray.400" mt={1}>
            Current pot divided equally among team members.
          </Text>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={6}>
          {teams.length === 0 ? (
            <Text color="gray.500" fontSize="sm">
              No teams.
            </Text>
          ) : (
            <VStack align="stretch" spacing={3}>
              {teamSplits.map(({ team, isLeader, isTopTwo, pot, memberCount, perMember }) => (
                <Box
                  key={team.teamId}
                  p={3}
                  bg="gray.700"
                  borderRadius="md"
                  borderLeft="3px solid"
                  borderLeftColor={
                    isLeader && awardRemainder
                      ? 'green.400'
                      : splitTopTwo && isTopTwo
                      ? 'blue.400'
                      : 'yellow.400'
                  }
                >
                  <HStack justify="space-between" mb={1}>
                    <HStack spacing={2}>
                      <Text fontWeight="semibold" fontSize="sm">
                        {team.teamName}
                      </Text>
                      {isLeader && awardRemainder && (
                        <Badge colorScheme="green" fontSize="xs">
                          +leftover
                        </Badge>
                      )}
                      {splitTopTwo && isTopTwo && (
                        <Badge colorScheme="blue" fontSize="xs">
                          +½ leftover
                        </Badge>
                      )}
                    </HStack>
                    <Badge colorScheme="yellow">{pot.toLocaleString()} gp total</Badge>
                  </HStack>
                  <HStack justify="space-between" mb={memberCount > 0 ? 2 : 0}>
                    <Text fontSize="xs" color="gray.400">
                      {memberCount} member{memberCount !== 1 ? 's' : ''}
                    </Text>
                    <Text fontSize="sm" color="yellow.300" fontWeight="semibold">
                      {memberCount > 0 ? `${formatSplitGp(perMember)} gp each` : '—'}
                    </Text>
                  </HStack>
                  {memberCount > 0 && (
                    <VStack align="stretch" spacing={0.5}>
                      {(team.members || []).map((member) => (
                        <HStack
                          key={member.discordUserId}
                          justify="space-between"
                          px={1}
                          py={0.5}
                          borderRadius="sm"
                          _hover={{ bg: 'whiteAlpha.50' }}
                        >
                          <Text fontSize="xs" color="gray.300">
                            {member.username || member.discordUsername || member.discordUserId}
                          </Text>
                          <Text fontSize="xs" color="gray.400" fontFamily="mono">
                            {formatSplitGp(perMember)} gp
                          </Text>
                        </HStack>
                      ))}
                    </VStack>
                  )}
                </Box>
              ))}

              {prizePoolTotal > 0 && (
                <Box
                  p={3}
                  bg="gray.750"
                  borderRadius="md"
                  borderTop="2px solid"
                  borderColor="gray.600"
                >
                  <VStack align="stretch" spacing={2}>
                    <HStack justify="space-between">
                      <Text fontSize="xs" color="gray.400">
                        Total prize pool
                      </Text>
                      <Text fontSize="xs" color="gray.300" fontFamily="mono">
                        {formatSplitGp(prizePoolTotal)} gp
                      </Text>
                    </HStack>
                    <HStack justify="space-between">
                      <Text fontSize="xs" color="gray.400">
                        Awarded to teams
                      </Text>
                      <Text fontSize="xs" color="gray.300" fontFamily="mono">
                        {formatSplitGp(totalEarned)} gp
                      </Text>
                    </HStack>
                    <HStack justify="space-between">
                      <Text
                        fontSize="xs"
                        color={prizePoolLeftover > 0 ? 'yellow.300' : 'gray.400'}
                        fontWeight="semibold"
                      >
                        Leftover
                      </Text>
                      <Text
                        fontSize="xs"
                        color={prizePoolLeftover > 0 ? 'yellow.300' : 'gray.400'}
                        fontFamily="mono"
                        fontWeight="semibold"
                      >
                        {formatSplitGp(prizePoolLeftover)} gp
                      </Text>
                    </HStack>
                    {prizePoolLeftover > 0 && (
                      <VStack
                        align="stretch"
                        spacing={1}
                        pt={1}
                        borderTop="1px solid"
                        borderColor="whiteAlpha.100"
                      >
                        <HStack justify="space-between">
                          <Text fontSize="xs" color="gray.300">
                            Award leftover to leading team
                          </Text>
                          <Switch
                            size="sm"
                            colorScheme="green"
                            isChecked={awardRemainder}
                            onChange={(event) => {
                              setAwardRemainder(event.target.checked);
                              if (event.target.checked) setSplitTopTwo(false);
                            }}
                          />
                        </HStack>
                        {isTopTied && (
                          <HStack justify="space-between">
                            <Text fontSize="xs" color="gray.300">
                              Split leftover between tied #1 teams
                            </Text>
                            <Switch
                              size="sm"
                              colorScheme="blue"
                              isChecked={splitTopTwo}
                              onChange={(event) => {
                                setSplitTopTwo(event.target.checked);
                                if (event.target.checked) setAwardRemainder(false);
                              }}
                            />
                          </HStack>
                        )}
                      </VStack>
                    )}
                  </VStack>
                </Box>
              )}
            </VStack>
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
