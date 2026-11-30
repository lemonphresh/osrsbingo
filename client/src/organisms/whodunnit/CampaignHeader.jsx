import React from 'react';
import { Box, HStack, Text, Wrap, WrapItem, Avatar, Tooltip } from '@chakra-ui/react';
import { WD_COLORS, WD_FONTS } from './whodunnitTheme';
import { discordAvatarUrl, memberName } from '../../utils/whodunnit/discordAvatar';

// Header block shown on every page while inside a campaign. The team's
// "detective agency" name is the big serif heading, with the team's RSNs in
// handwriting underneath. Optional `progress` ({ completed, total, label })
// renders a chapter counter and a thin brass progress rule on the right.
// Optional `presentUserIds` (Set of user ids) marks who has the case open
// right now: present detectives get a lit teal dot, the rest are dimmed.
const CampaignHeader = ({ campaign, subtitle, progress, presentUserIds }) => {
  const members = (campaign?.members || []).filter((m) => m.user);
  const showPresence = Boolean(presentUserIds);
  const hereCount = showPresence
    ? members.filter((m) => presentUserIds.has(String(m.userId))).length
    : 0;
  const pct = progress?.total
    ? Math.min(100, Math.round((progress.completed / progress.total) * 100))
    : 0;

  return (
    <Box
      borderBottom="1px solid"
      borderColor="rgba(201, 160, 76, 0.25)"
      bg="linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.12) 100%)"
    >
      <Box maxW="1200px" mx="auto" px={5} pt={{ base: 5, md: 7 }} pb={{ base: 4, md: 5 }}>
        <HStack
          justify="space-between"
          align={{ base: 'stretch', md: 'flex-end' }}
          flexDirection={{ base: 'column', md: 'row' }}
          spacing={{ base: 4, md: 8 }}
        >
          <Box minW={0}>
            <Text
              fontFamily={WD_FONTS.typewriter}
              fontSize="10px"
              letterSpacing="0.4em"
              textTransform="uppercase"
              color={WD_COLORS.brassLight}
              mb={1}
            >
              Case file · A Gielinor Whodunnit
            </Text>
            <Text
              as="h1"
              fontFamily={WD_FONTS.heading}
              fontSize={{ base: '2xl', md: '4xl' }}
              color={WD_COLORS.paper}
              fontStyle="italic"
              lineHeight="1.05"
              noOfLines={2}
            >
              {campaign?.agencyName && campaign.agencyName !== 'Untitled Case'
                ? campaign.agencyName
                : 'An Unnamed Agency'}
            </Text>

            <Wrap spacing={3} pt={3} align="center">
              <WrapItem>
                <Text
                  fontFamily={WD_FONTS.typewriter}
                  fontSize="10px"
                  letterSpacing="0.2em"
                  textTransform="uppercase"
                  color={WD_COLORS.brass}
                >
                  {members.length > 1 ? 'Detectives' : 'Detective'}
                </Text>
              </WrapItem>
              {members.map((m) => {
                const name = memberName(m);
                const here = showPresence && presentUserIds.has(String(m.userId));
                const src = discordAvatarUrl(m.user);
                return (
                  <WrapItem key={m.id || m.userId}>
                    <Tooltip
                      label={showPresence ? (here ? `${name} is on the case` : `${name} is away`) : name}
                      hasArrow
                      openDelay={150}
                    >
                      <HStack spacing={1.5} opacity={!showPresence || here ? 1 : 0.5} transition="opacity 0.4s">
                        <Box position="relative">
                          <Avatar
                            src={src}
                            name={name}
                            boxSize="24px"
                            fontSize="9px"
                            bg={src ? WD_COLORS.desk : '#5865F2'}
                            color="white"
                            border="1.5px solid"
                            borderColor={here ? WD_COLORS.fountain : 'rgba(201, 160, 76, 0.5)'}
                          />
                          {here && (
                            <Box
                              position="absolute"
                              right="-2px"
                              bottom="-2px"
                              w="9px"
                              h="9px"
                              borderRadius="full"
                              bg="#4fd1a5"
                              border="2px solid"
                              borderColor={WD_COLORS.deskDeep}
                            />
                          )}
                        </Box>
                        <Text fontFamily={WD_FONTS.hand} fontSize="xl" color={WD_COLORS.paper} lineHeight="1">
                          {name}
                        </Text>
                      </HStack>
                    </Tooltip>
                  </WrapItem>
                );
              })}
              {showPresence && members.length > 1 && (
                <WrapItem>
                  <Text fontFamily={WD_FONTS.typewriter} fontSize="xs" color={WD_COLORS.brass}>
                    {hereCount === members.length ? 'everyone is here' : `${hereCount} of ${members.length} here`}
                  </Text>
                </WrapItem>
              )}
            </Wrap>
          </Box>

          {(progress || subtitle) && (
            <Box minW={{ md: '240px' }} flexShrink={0}>
              {progress && (
                <>
                  <Text
                    fontFamily={WD_FONTS.typewriter}
                    fontSize="xs"
                    letterSpacing="0.15em"
                    textTransform="uppercase"
                    color={WD_COLORS.brassLight}
                    mb={1.5}
                  >
                    {progress.label}
                  </Text>
                  <Box h="4px" bg="rgba(0,0,0,0.45)" borderRadius="full" overflow="hidden">
                    <Box
                      h="100%"
                      w={`${pct}%`}
                      bg={`linear-gradient(90deg, ${WD_COLORS.brassDeep}, ${WD_COLORS.brassLight})`}
                      borderRadius="full"
                      transition="width 0.6s ease"
                    />
                  </Box>
                </>
              )}
              {subtitle && (
                <Text
                  fontFamily={WD_FONTS.typewriter}
                  fontSize="xs"
                  color={WD_COLORS.brass}
                  mt={progress ? 2 : 0}
                  textAlign={{ md: 'right' }}
                >
                  {subtitle}
                </Text>
              )}
            </Box>
          )}
        </HStack>
      </Box>
    </Box>
  );
};

export default CampaignHeader;
