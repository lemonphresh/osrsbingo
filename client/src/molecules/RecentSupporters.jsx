import React from 'react';
import { Box, Flex, Text, VStack } from '@chakra-ui/react';
import { useQuery } from '@apollo/client';
import { formatDistanceToNowStrict } from 'date-fns';
import { GET_RECENT_TIPS } from '../graphql/supportOperations';
import { formatTipAmount } from './RecentTipsTicker';

// Recent public Ko-fi supporters for the /support page. Name + amount only;
// supporters who weren't public on Ko-fi never appear. Hidden when empty.
export default function RecentSupporters() {
  const { data } = useQuery(GET_RECENT_TIPS, { fetchPolicy: 'cache-and-network' });
  const tips = data?.recentTips || [];
  if (tips.length === 0) return null;

  return (
    <Box
      mt={8}
      p={4}
      border="1px solid"
      borderColor="whiteAlpha.200"
      borderRadius="10px"
      bg="whiteAlpha.50"
      w="100%"
    >
      <Text fontWeight="semibold" color="#F4D35E" mb={3}>
        Recent supporters 💛
      </Text>
      <VStack align="stretch" spacing={2}>
        {tips.map((t) => (
          <Flex key={t.id} justify="space-between" fontSize="sm" gap={3}>
            <Text color="whiteAlpha.900" noOfLines={1}>
              {t.name}
              {t.isSubscription && (
                <Text as="span" color="whiteAlpha.600">
                  {' '}
                  (monthly)
                </Text>
              )}
            </Text>
            <Text color="whiteAlpha.600" flexShrink={0}>
              {formatTipAmount(t.amount, t.currency)} ·{' '}
              {formatDistanceToNowStrict(new Date(t.receivedAt), { addSuffix: true })}
            </Text>
          </Flex>
        ))}
      </VStack>
    </Box>
  );
}
