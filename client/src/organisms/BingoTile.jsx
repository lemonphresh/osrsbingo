import React, { useEffect, useState } from 'react';
import { Box, Flex, Image, Text, useDisclosure, Tooltip } from '@chakra-ui/react';
import { CheckCircleIcon, CheckIcon, EditIcon } from '@chakra-ui/icons';
import BingoTileDetails from './BingoTileDetails';
import useBingoTileTheme from '../hooks/useBingoTileTheme';
import { MdLaunch } from 'react-icons/md';
import { useMutation } from '@apollo/client';
import { REPAIR_TILE_ICON } from '../graphql/mutations';

const PLACEHOLDER_ICON =
  'https://oldschool.runescape.wiki/images/thumb/Achievement_Diaries.png/1200px-Achievement_Diaries.png?f3803';

// "tileId|url" pairs we've already asked the server to repair this session,
// so a still-broken icon doesn't retry on every re-render.
const repairAttempted = new Set();

const isWikiImage = (url) => {
  try {
    const u = new URL(url);
    return u.hostname === 'oldschool.runescape.wiki' && u.pathname.startsWith('/images/');
  } catch {
    return false;
  }
};

const BingoTile = ({ completedPatterns, cursor, isEditor, tile, themeName, tileNumber }) => {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const size = ['48px', '64px', '96px', '120px'];
  const { icon, isComplete, name, value, progress, progressMax } = tile;
  const hasProgress = (progressMax || 0) > 0;
  const progressPct = hasProgress ? Math.min(100, Math.round(((progress || 0) / progressMax) * 100)) : 0;
  const [updatedCompletedPatterns, setUpdatedCompletedPatterns] = useState(completedPatterns);
  const [isPartOfCompletedGroup, setIsPartOfCompletedGroup] = useState(
    completedPatterns.some((group) => group.tiles.includes(tile.id))
  );
  const [isHovered, setIsHovered] = useState(false);
  const [iconBroken, setIconBroken] = useState(false);
  const [repairIcon] = useMutation(REPAIR_TILE_ICON);

  // A new icon URL (edit, reset, or a successful repair) gets a fresh chance.
  useEffect(() => {
    setIconBroken(false);
  }, [icon]);

  // When a wiki icon fails to load, ask the server to find where the image
  // lives now. On success Apollo updates tile.icon from the response, which
  // re-renders with the new URL. Otherwise we fall back to the placeholder.
  const handleIconError = () => {
    setIconBroken(true);
    const key = `${tile.id}|${icon}`;
    if (!isWikiImage(icon) || repairAttempted.has(key)) return;
    repairAttempted.add(key);
    repairIcon({ variables: { id: tile.id } }).catch(() => {});
  };

  const {
    hoverBackgroundColor,
    backgroundColor,
    completeBackgroundColor,
    completeHoverBackgroundColor,
    textColor,
    completeTextColor,
  } = useBingoTileTheme(themeName);

  useEffect(() => {
    setUpdatedCompletedPatterns(completedPatterns);
  }, [completedPatterns, tile]);

  useEffect(() => {
    setIsPartOfCompletedGroup(
      updatedCompletedPatterns.some((group) => group.tiles.some((item) => item.id === tile.id))
    );
  }, [tile.id, updatedCompletedPatterns]);

  return (
    <>
      <Flex
        _hover={{
          backgroundColor: isComplete ? completeHoverBackgroundColor : hoverBackgroundColor,
          '#icon': {
            opacity: 1,
          },
        }}
        alignItems="center"
        backgroundColor={isComplete ? completeBackgroundColor : backgroundColor}
        borderRadius={['8px', '12px']}
        boxShadow={
          isPartOfCompletedGroup
            ? `0 0 4px rgba(255, 182, 193, 0.8), 
            0 0 8px rgba(255, 160, 170, 0.6), 
            0 0 12px rgba(255, 140, 160, 0.5), 
            0 0 16px rgba(255, 120, 140, 0.4)`
            : 'none'
        }
        color={isComplete ? completeTextColor : textColor}
        cursor={cursor}
        flexDirection="column"
        height={size}
        justifyContent="center"
        key={tile}
        margin={['2px', '2px', '4px']}
        onClick={onOpen}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        overflow="hidden"
        padding={['4px', '8px']}
        position="relative"
        transition="all ease 0.2s"
        width={size}
        tabIndex={0}
      >
        <>
          {icon && !iconBroken ? (
            <Image
              aria-hidden
              maxHeight="30px"
              maxWidth="30px"
              src={icon}
              loading="lazy"
              onError={handleIconError}
            />
          ) : isComplete ? (
            <CheckCircleIcon boxSize="30px" color="rgba(0,0,0,0.3)" />
          ) : (
            <Image height="32px" src={PLACEHOLDER_ICON} width="32px" />
          )}
          <Text
            display={['none', 'none', '-webkit-box']}
            fontSize={['14px', '14px', '14px', '16px']}
            marginTop={['2px', '2px', '2px', '4px']}
            overflow="hidden"
            textOverflow="ellipsis"
            maxWidth="100%"
            textAlign="center"
            whiteSpace="normal"
            sx={{
              '-webkit-box-orient': 'vertical',
              '-webkit-line-clamp': ['1', '1', '1', '2'],
            }}
          >
            {name || 'N/A'}
          </Text>
          {value > 0 ? (
            <Text
              display={['none', 'none', '-webkit-box']}
              marginTop={['0px', '0px', '0px', '8px']}
              overflow="hidden"
              textOverflow="ellipsis"
              maxWidth="100%"
              textAlign="center"
              fontSize="12px"
              whiteSpace="normal"
              css={`
                -webkit-box-orient: vertical;
                -webkit-line-clamp: 2;
              `}
            >
              ({value} pts)
            </Text>
          ) : null}
        </>
        <Box position="absolute" right={isEditor ? '4px' : '6px'} top={isEditor ? '0px' : '6px'}>
          {isEditor ? (
            <EditIcon color="rgba(0,0,0,0.6)" />
          ) : (
            <MdLaunch color="rgba(0,0,0,0.6)" id="icon" opacity="0" />
          )}
        </Box>

        {/* Progress bar */}
        {hasProgress && (
          <Tooltip
            label={`${progress || 0} / ${progressMax} (${progressPct}%)`}
            placement="top"
            hasArrow
            openDelay={300}
          >
            <Box
              position="absolute"
              bottom={0}
              left={0}
              right={0}
              height={['3px', '4px']}
              bg="whiteAlpha.200"
              overflow="hidden"
            >
              <Box
                height="100%"
                width={`${progressPct}%`}
                bg={progressPct >= 100 ? 'green.400' : 'purple.400'}
                transition="width 0.3s ease"
              />
            </Box>
          </Tooltip>
        )}

        {/* Completed checkmark overlay - fades on hover */}
        {isComplete && (
          <Box
            position="absolute"
            top={0}
            left={0}
            right={0}
            bottom={0}
            display="flex"
            alignItems="center"
            justifyContent="center"
            pointerEvents="none"
            opacity={isHovered ? 0 : 1}
            transition="opacity 0.2s ease"
            borderRadius={['8px', '12px']}
            bg="rgba(0, 0, 0, 0.15)"
          >
            <CheckIcon
              boxSize={['20px', '28px', '36px', '44px']}
              color="green.100"
              filter="drop-shadow(0px 1px 2px rgba(0,0,0,0.6))"
            />
          </Box>
        )}
      </Flex>
      <BingoTileDetails
        isEditor={isEditor}
        isOpen={isOpen}
        onClose={onClose}
        tile={tile}
        tileNumber={tileNumber}
      />
    </>
  );
};

export default BingoTile;
