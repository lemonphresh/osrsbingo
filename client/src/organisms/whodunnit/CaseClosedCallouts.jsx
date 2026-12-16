import React from 'react';
import { VStack } from '@chakra-ui/react';
import EgRaffleCallout from './EgRaffleCallout';
import WhodunnitSupportNote from './WhodunnitSupportNote';

// Everything under the Casebook Report on the case-closed page: the Eternal
// Gems raffle note, then the developer's "P.S." support card. Kept outside
// the report so neither is baked into shared images. Shared with the admin
// playground (`preview`) so the mockup can't drift from the real page.
const CaseClosedCallouts = ({ preview = false }) => (
  <VStack align="stretch" spacing={4}>
    <EgRaffleCallout />
    <WhodunnitSupportNote preview={preview} />
  </VStack>
);

export default CaseClosedCallouts;
