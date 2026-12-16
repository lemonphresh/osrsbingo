import React, { useState } from 'react';
import { Flex, IconButton, Text } from '@chakra-ui/react';
import { CloseIcon } from '@chakra-ui/icons';
import { Link } from 'react-router-dom';
import {
  dismissSupportNudges,
  shouldShowSupportNudge,
  trackSupportLink,
} from '../utils/supportTracking';

// One quiet line asking for support right after the site did something
// useful (a finished draft, balanced teams). Never a modal, never on a
// first visit, and dismissing it quiets every callout for 30 days. See the
// frequency rules in utils/supportTracking.js.
//
// `placement` is the funnel slug shown on the admin Monitoring page.
// Colors default to the site's dark theme; themed pages pass their own.
// `preview` (admin playgrounds) always shows it and skips the frequency
// rules, dismiss persistence, and click tracking.
export default function SupportNudge({
  placement,
  message = 'Was that handy? This site is run by one person, ad-free.',
  linkText = 'Support it ☕',
  accent = '#f4d35e',
  textColor = 'gray.400',
  borderColor = 'whiteAlpha.200',
  bg = 'whiteAlpha.50',
  fontFamily,
  preview = false,
  ...rest
}) {
  // Decided once per mount so the line doesn't flicker or vanish mid-read.
  const [visible, setVisible] = useState(() => preview || shouldShowSupportNudge());
  if (!visible) return null;

  const dismiss = () => {
    if (!preview) dismissSupportNudges();
    setVisible(false);
  };

  return (
    <Flex
      align="center"
      gap={3}
      px={4}
      py={2.5}
      border="1px solid"
      borderColor={borderColor}
      borderRadius="6px"
      bg={bg}
      fontFamily={fontFamily}
      {...rest}
    >
      <Text fontSize="sm" color={textColor} flex={1}>
        {message}{' '}
        <Link
          to="/support"
          onClick={() => {
            if (!preview) trackSupportLink(placement);
          }}
          style={{ color: accent, fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: '3px' }}
        >
          {linkText}
        </Link>
      </Text>
      <IconButton
        aria-label="Hide support message"
        icon={<CloseIcon boxSize={2} />}
        size="xs"
        variant="ghost"
        color={textColor}
        _hover={{ color: accent, bg: 'transparent' }}
        onClick={dismiss}
      />
    </Flex>
  );
}
