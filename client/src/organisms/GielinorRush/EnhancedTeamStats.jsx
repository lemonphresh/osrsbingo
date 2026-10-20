import React from 'react';
import {
  Box,
  StatGroup,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Image,
  HStack,
  VStack,
  Badge,
  Text,
  Progress,
  Icon,
  Tooltip,
  Button,
  useColorMode,
  Skeleton,
} from '@chakra-ui/react';
import { InfoIcon, WarningIcon } from '@chakra-ui/icons';
import { FaHome } from 'react-icons/fa';
import Key from '../../assets/Key.png';
import AdventurePath from '../../assets/adventurepath-small.webp';

// Compact progression summary shown beside the team's buff inventory.
export const EnhancedTeamStats = ({
  team,
  maxCompletableNodes = 0,
  availableInns = [],
  onVisitInn,
  loading = false,
}) => {
  const { colorMode } = useColorMode();
  const textColor = colorMode === 'dark' ? '#F7FAFC' : '#171923';
  const completionRate =
    maxCompletableNodes > 0 ? (team.completedNodes?.length / maxCompletableNodes) * 100 : 0;
  const totalKeys = team.keysHeld?.reduce((sum, k) => sum + k.quantity, 0) || 0;

  if (loading) {
    return (
      <VStack w="100%" spacing={4} align="stretch" maxW="740px" alignSelf="center">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} height="140px" borderRadius="md" />
        ))}
      </VStack>
    );
  }

  return (
    <VStack w="100%" spacing={4} align="stretch" maxW="740px" alignSelf="center">
      <StatGroup
        justifyContent="space-between"
        alignItems="center"
        flexDirection={['column', 'column', 'row']}
        gap={4}
      >
        <Stat
          bg="blackAlpha.100"
          p={4}
          minH="130px"
          w={['100%', '75%', 'auto']}
          borderRadius="md"
          position="relative"
          transition="all 0.3s"
          _hover={{ transform: 'translateY(-2px)', shadow: 'lg' }}
        >
          <StatLabel fontWeight="semibold" color={textColor} fontSize="sm" mb={1}>
            Nodes Done
          </StatLabel>

          <HStack justifyContent="center" textAlign="center" w="100%" spacing={2} mb={2}>
            <Image h="32px" src={AdventurePath} alt="Path" />
            <StatNumber color={textColor} fontSize="2xl">
              {team.completedNodes?.length || 0}
              <Text as="span" fontSize="md" color="gray.500" ml={1}>
                / {maxCompletableNodes}
              </Text>
            </StatNumber>
          </HStack>

          <Box>
            <HStack justify="space-between" mb={1}>
              <StatHelpText fontSize="xs" color="gray.500" mb={0}>
                {completionRate.toFixed(0)}% complete
              </StatHelpText>
              <Tooltip label="Your progress through the event" placement="top">
                <Icon as={InfoIcon} boxSize={3} color="gray.400" />
              </Tooltip>
            </HStack>
            <Progress
              value={completionRate}
              size="sm"
              colorScheme={completionRate > 75 ? 'green' : completionRate > 50 ? 'blue' : 'purple'}
              borderRadius="full"
              hasStripe
              isAnimated={completionRate > 0}
            />
          </Box>
        </Stat>

        <Stat
          bg="blackAlpha.100"
          p={4}
          w={['100%', '75%', 'auto']}
          minH="130px"
          borderRadius="md"
          position="relative"
          transition="all 0.3s"
          _hover={{ transform: 'translateY(-2px)', shadow: 'lg' }}
        >
          {totalKeys > 0 && availableInns.length > 0 && (
            <Tooltip label="You have keys ready to trade at the Inn!" placement="top">
              <Icon
                as={WarningIcon}
                position="absolute"
                top={2}
                right={2}
                color="yellow.500"
                boxSize={4}
                animation="pulse 2s infinite"
              />
            </Tooltip>
          )}

          <StatLabel fontWeight="semibold" color={textColor} fontSize="sm" mb={1}>
            Keys Held
          </StatLabel>

          <HStack
            justifyContent="center"
            textAlign="center"
            w="100%"
            spacing={2}
            mb={2}
            align="center"
          >
            <Image h="32px" src={Key} alt="Key" />
            <StatNumber color={textColor} fontSize="2xl">
              {totalKeys}
            </StatNumber>
          </HStack>

          {totalKeys === 0 ? (
            <StatHelpText textAlign="center" fontSize="xs" color="gray.500" mb={0}>
              Complete nodes to earn keys
            </StatHelpText>
          ) : (
            <VStack align="stretch" spacing={2}>
              <HStack spacing={1} flexWrap="wrap" justify="center">
                {team.keysHeld?.map((key) => (
                  <Tooltip key={key.color} label={`${key.color} key`} placement="top">
                    <Badge colorScheme={key.color} fontSize="xs" px={2}>
                      {key.quantity}
                    </Badge>
                  </Tooltip>
                ))}
              </HStack>
            </VStack>
          )}
        </Stat>
      </StatGroup>

      {availableInns.length > 0 && (
        <Button
          size="md"
          colorScheme="yellow"
          leftIcon={<Icon as={FaHome} />}
          onClick={onVisitInn}
          w="100%"
          variant="solid"
        >
          Trade at Inn ({availableInns.length} available)
        </Button>
      )}
    </VStack>
  );
};

export default EnhancedTeamStats;
