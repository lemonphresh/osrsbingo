import React, { useEffect, useState } from 'react';
import {
  Button,
  HStack,
  Image,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Text,
  VStack,
} from '@chakra-ui/react';
import Lemon from '../assets/lemon.png';

// Site-wide maintenance heads-up. Shown to everyone (logged in or not) since
// downtime affects all visitors. Bump the version to re-show with new copy.
const STORAGE_KEY = 'maintenanceModal_v1_dismissed';
// Stop showing after Jan 15, 2027 (end of day, viewer's local time).
const SHOW_UNTIL = new Date(2027, 0, 16);

const readDismissed = () => {
  try {
    return !!localStorage.getItem(STORAGE_KEY);
  } catch {
    return false;
  }
};

const MaintenanceModal = () => {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (new Date() >= SHOW_UNTIL || readDismissed()) return;
    // Small delay so it doesn't slam the user the instant a page loads.
    const t = setTimeout(() => setIsOpen(true), 900);
    return () => clearTimeout(t);
  }, []);

  const dismiss = () => {
    setIsOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY, Date.now().toString());
    } catch {
      // Storage blocked (private mode etc.); it'll just show again next visit.
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={dismiss} isCentered size="md">
      <ModalOverlay bg="blackAlpha.700" backdropFilter="blur(4px)" />
      <ModalContent
        bg="linear-gradient(145deg, #1b1533 0%, #2a1a4a 45%, #1f2a4c 100%)"
        border="1px solid"
        borderColor="rgba(244, 211, 94, 0.35)"
        color="white"
        boxShadow="0 12px 40px rgba(224, 122, 95, 0.25)"
      >
        <ModalHeader fontSize="xl" color="#f8ce35">
          <HStack bg={'whiteAlpha.400'} borderRadius="8px" spacing={3}>
            <Image src={Lemon} alt="" boxSize="60px" objectFit="contain" />
            <span>Heads up! </span>
          </HStack>
        </ModalHeader>
        <ModalCloseButton color="whiteAlpha.700" />
        <ModalBody>
          <VStack align="stretch" spacing={4} fontSize="sm" lineHeight="1.7">
            <Text>
              Lemon is doing some maintenance between December 17th and early January that involves
              changing domain providers (and a few other behind-the-scenes things), so the site may
              go down here and there.
            </Text>
            <Text>
              I really appreciate the patience. I'll get through it as quickly as I can with as few
              disruptions as possible!
            </Text>
          </VStack>
        </ModalBody>
        <ModalFooter>
          <Button
            bg="#f4d35e"
            color="gray.900"
            _hover={{ bg: '#f6d574' }}
            size="sm"
            onClick={dismiss}
          >
            Got it
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default MaintenanceModal;
