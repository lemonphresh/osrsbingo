import React from 'react';
import { Box, Flex, Text } from '@chakra-ui/react';
import { useQuery } from '@apollo/client';
import { GET_SUPPORT_PROGRESS } from '../graphql/supportOperations';

// "December: $54 of $90 covered" with a thin progress bar. Fed by Ko-fi
// webhooks (server/routes/kofi.js). Renders nothing until data arrives or if
// the query fails, so the banner never shows a broken meter.
const money = (n) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

export default function SupportMeter({ skip = false }) {
  const { data } = useQuery(GET_SUPPORT_PROGRESS, { skip, fetchPolicy: 'cache-first' });
  const p = data?.supportProgress;
  if (!p) return null;

  const monthName = new Date(`${p.month}-01T00:00:00Z`).toLocaleString('en-US', {
    month: 'long',
    timeZone: 'UTC',
  });
  const covered = p.percent >= 100;

  return (
    <Box w="100%" maxW="420px" mt={1}>
      <Flex justify="space-between" fontSize={['xs', 'sm']} mb={1} gap={3}>
        <Text color="whiteAlpha.800">
          {covered ? (
            <>{monthName}&apos;s server costs are covered. Thank you!! 💛</>
          ) : (
            <>
              <Text as="span" fontWeight="semibold" color="#f4d35e">
                {monthName}:
              </Text>{' '}
              {money(p.raised)} of {money(p.goal)} in server costs covered
            </>
          )}
        </Text>
        <Text color="whiteAlpha.600" flexShrink={0}>
          {p.percent}%
        </Text>
      </Flex>
      <Box
        h="6px"
        bg="whiteAlpha.200"
        borderRadius="full"
        overflow="hidden"
        role="progressbar"
        aria-valuenow={p.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${monthName} server costs covered`}
      >
        <Box
          h="100%"
          w={`${Math.max(p.percent, p.raised > 0 ? 3 : 0)}%`}
          bg="linear-gradient(to right, #f4d35e, #f6a45c, #e07a5f)"
          borderRadius="full"
          transition="width 0.6s ease"
        />
      </Box>
    </Box>
  );
}
