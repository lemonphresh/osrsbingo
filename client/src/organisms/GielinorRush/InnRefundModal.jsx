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
import { FaKey, FaUsers } from 'react-icons/fa';
import { formatInnRefundGp, getInnRefundGroups } from './innRefund';

const keyColorScheme = {
  bronze: 'orange',
  silver: 'gray',
  gold: 'yellow',
  green: 'green',
  blue: 'blue',
  red: 'red',
  purple: 'purple',
};

export default function InnRefundModal({
  isOpen,
  onClose,
  event,
  teams,
  locallyRefunded,
  refundingInn,
  onRefund,
}) {
  const nodes = event?.nodes || [];
  const groups = getInnRefundGroups(teams);

  return (
    <Modal isOpen={isOpen} onClose={onClose} scrollBehavior="inside" size="lg">
      <ModalOverlay />
      <ModalContent bg="gray.800" color="white">
        <ModalHeader pb={2}>
          <HStack spacing={2}>
            <Icon as={FaKey} color="orange.400" />
            <Text>Refund Inn Purchase</Text>
          </HStack>
          <Text fontSize="xs" fontWeight="normal" color="gray.400" mt={1}>
            Restores keys and GP to the team and removes any buffs granted. Cannot be undone.
          </Text>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={6}>
          {groups.length === 0 ? (
            <Text color="gray.500" fontSize="sm" textAlign="center" py={8}>
              No inn purchases to refund.
            </Text>
          ) : (
            <VStack align="stretch" spacing={4}>
              {groups.map(({ team, transactions }) => (
                <Box key={team.teamId}>
                  <HStack mb={2} spacing={2}>
                    <Icon as={FaUsers} color="orange.400" boxSize={3} />
                    <Text
                      fontSize="xs"
                      fontWeight="semibold"
                      color="orange.300"
                      textTransform="uppercase"
                      letterSpacing="wide"
                    >
                      {team.teamName}
                    </Text>
                    <Badge colorScheme="orange" fontSize="xs" variant="subtle">
                      {transactions.length} purchase{transactions.length !== 1 ? 's' : ''}
                    </Badge>
                  </HStack>
                  <VStack align="stretch" spacing={2}>
                    {transactions.map((transaction) => {
                      const key = `${team.teamId}:${transaction.nodeId}`;
                      const isRefunded = locallyRefunded.has(key);
                      const innNode = nodes.find((node) => node.nodeId === transaction.nodeId);

                      return (
                        <Box
                          key={transaction.nodeId}
                          p={3}
                          bg="gray.700"
                          borderRadius="md"
                          borderLeft="3px solid"
                          borderLeftColor={isRefunded ? 'gray.600' : 'orange.400'}
                          opacity={isRefunded ? 0.5 : 1}
                        >
                          <HStack justify="space-between" align="start" spacing={2}>
                            <VStack align="start" spacing={1} flex={1} minW={0}>
                              <Text fontSize="sm" fontWeight="medium" noOfLines={1}>
                                {innNode?.title ?? transaction.nodeId}
                              </Text>
                              <HStack spacing={1} flexWrap="wrap">
                                <Badge colorScheme="yellow" variant="subtle" fontSize="xs">
                                  +{formatInnRefundGp(transaction.payout)}
                                </Badge>
                                {(transaction.keysSpent || []).map((spentKey, index) => (
                                  <Badge
                                    key={index}
                                    colorScheme={
                                      keyColorScheme[spentKey.color?.toLowerCase()] ?? 'gray'
                                    }
                                    variant="outline"
                                    fontSize="xs"
                                  >
                                    -{spentKey.quantity} {spentKey.color}
                                  </Badge>
                                ))}
                                {(transaction.buffsGranted || []).map((buff, index) => (
                                  <Badge
                                    key={index}
                                    colorScheme="purple"
                                    variant="subtle"
                                    fontSize="xs"
                                  >
                                    +{buff.buffType}
                                  </Badge>
                                ))}
                              </HStack>
                              {transaction.purchasedAt && (
                                <Text fontSize="xs" color="gray.500">
                                  {new Date(transaction.purchasedAt).toLocaleString(undefined, {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </Text>
                              )}
                            </VStack>
                            <Button
                              size="xs"
                              colorScheme="orange"
                              variant={isRefunded ? 'ghost' : 'solid'}
                              isDisabled={isRefunded || !!refundingInn}
                              isLoading={refundingInn === key}
                              onClick={() => onRefund(team.teamId, transaction.nodeId)}
                              flexShrink={0}
                            >
                              {isRefunded ? 'Refunded' : 'Refund'}
                            </Button>
                          </HStack>
                        </Box>
                      );
                    })}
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
