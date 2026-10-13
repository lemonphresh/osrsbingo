import {
  Box,
  HStack,
  Icon,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  Select,
  Text,
  VStack,
} from '@chakra-ui/react';
import { FaGift } from 'react-icons/fa';
import AdminBuffManager from './GRAdminGiveBuff';

export default function GrantTeamBuffModal({
  isOpen,
  onClose,
  eventId,
  teams,
  onUpdate,
  selectedTeamId,
  onSelectedTeamChange,
}) {
  const selectedTeam = teams.find((team) => team.teamId === selectedTeamId);

  return (
    <Modal isOpen={isOpen} onClose={onClose} scrollBehavior="inside" size="md">
      <ModalOverlay />
      <ModalContent bg="gray.800" color="white">
        <ModalHeader pb={2}>
          <HStack spacing={2}>
            <Icon as={FaGift} color="purple.300" />
            <Text>Grant Team Buff</Text>
          </HStack>
          <Text fontSize="xs" fontWeight="normal" color="gray.400" mt={1}>
            Grants the buff at no cost. Useful for making a team whole after a bug or missed reward.
          </Text>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={6}>
          <VStack spacing={4} align="stretch">
            <Box>
              <Text fontSize="sm" fontWeight="semibold" color="white" mb={2}>
                Team
              </Text>
              <Select
                value={selectedTeamId}
                onChange={(event) => onSelectedTeamChange(event.target.value)}
                bg="whiteAlpha.200"
                color="white"
                borderColor="purple.400"
              >
                {teams.map((team) => (
                  <option
                    key={team.teamId}
                    value={team.teamId}
                    style={{ background: '#2D3748', color: 'white' }}
                  >
                    {team.teamName}
                  </option>
                ))}
              </Select>
            </Box>
            {selectedTeam ? (
              <AdminBuffManager eventId={eventId} team={selectedTeam} onUpdate={onUpdate} />
            ) : (
              <Text fontSize="sm" color="gray.400" textAlign="center">
                No team selected.
              </Text>
            )}
          </VStack>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
