import React, { useEffect, useState } from 'react';
import { Box, Text, usePrefersReducedMotion } from '@chakra-ui/react';
import { useQuery } from '@apollo/client';
import { GET_RECENT_TIPS } from '../graphql/supportOperations';

// Rotating "Zezima tipped $5 ☕" line for the nav support banner. Only shows
// Ko-fi supporters who chose to be public (server filters), name + amount.
// Renders nothing when there are no recent public tips.

const ROTATE_MS = 5000;

export const formatTipAmount = (amount, currency) => {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
};

export const tipLine = (tip) =>
  tip.isSubscription
    ? `${tip.name} chipped in ${formatTipAmount(tip.amount, tip.currency)} (monthly)`
    : `${tip.name} tipped ${formatTipAmount(tip.amount, tip.currency)}`;

export default function RecentTipsTicker({ skip = false }) {
  const { data } = useQuery(GET_RECENT_TIPS, { skip, fetchPolicy: 'cache-first' });
  const tips = data?.recentTips || [];
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(true);
  const reduceMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (tips.length < 2) return undefined;
    let fadeTimer;
    const id = setInterval(() => {
      if (reduceMotion) {
        setIndex((i) => (i + 1) % tips.length);
        return;
      }
      // Fade out, swap, fade back in.
      setShown(false);
      fadeTimer = setTimeout(() => {
        setIndex((i) => (i + 1) % tips.length);
        setShown(true);
      }, 300);
    }, ROTATE_MS);
    return () => {
      clearInterval(id);
      clearTimeout(fadeTimer);
    };
  }, [tips.length, reduceMotion]);

  if (tips.length === 0) return null;
  const tip = tips[index % tips.length];

  return (
    <Box mt={1} minH="20px" aria-live="polite">
      <Text
        fontSize={['xs', 'sm']}
        color="whiteAlpha.700"
        opacity={shown ? 1 : 0}
        transition={reduceMotion ? undefined : 'opacity 0.3s ease'}
        noOfLines={1}
      >
        <Text as="span" color="#f4d35e">
          ☕
        </Text>{' '}
        {tipLine(tip)}. Thank you!
      </Text>
    </Box>
  );
}
