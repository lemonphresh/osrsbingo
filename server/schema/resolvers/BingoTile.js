const { ApolloError, AuthenticationError } = require('apollo-server-express');
const { BingoTile, BingoBoard, User } = require('../../db/models');
const sequelize = require('../../db/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const logger = require('../../utils/logger');
const { findReplacementIcon } = require('../../utils/repairWikiIcon');

let popularTilesCache = { data: null, fetchedAt: null };
const POPULAR_TILES_TTL = 10 * 60 * 1000;

module.exports = {
  Query: {
    getPopularTiles: async () => {
      const now = Date.now();
      if (popularTilesCache.data && now - popularTilesCache.fetchedAt < POPULAR_TILES_TTL) {
        return popularTilesCache.data.sort(() => Math.random() - 0.5).slice(0, 100);
      }

      try {
        const { QueryTypes } = require('sequelize');
        const results = await sequelize.query(
          `
        SELECT DISTINCT ON (name) name, icon, COUNT(*) OVER (PARTITION BY name) as "usageCount"
        FROM (
          SELECT name, icon, COUNT(*) as usage_count
          FROM "BingoTiles"
          WHERE name IS NOT NULL AND icon IS NOT NULL
          GROUP BY name, icon
        ) sub
        ORDER BY name, "usageCount" DESC
        LIMIT 1000
      `,
          { type: QueryTypes.SELECT }
        );

        popularTilesCache = { data: results, fetchedAt: now };
        return results.sort(() => Math.random() - 0.5).slice(0, 100);
      } catch (e) {
        logger.error('[getPopularTiles] error:', e.message);
        return [];
      }
    },
  },
  Mutation: {
    editBingoTile: async (_, { id, input }, context) => {
      try {
        const tile = await BingoTile.findByPk(id);
        if (!tile) {
          throw new ApolloError('Tile not found', 'NOT_FOUND');
        }

        const board = await BingoBoard.findByPk(tile.board, {
          include: [{ model: User, as: 'editors' }],
        });
        const isEditor = board?.editors?.some((editor) => editor.id === context.user?.id);
        const isAdmin = context.user?.admin;

        if (!isAdmin && !isEditor) {
          throw new AuthenticationError('Not authorized to edit this tile');
        }

        tile.set({ ...input });
        await tile.save();
        const updatedTile = tile.reload();
        return updatedTile;
      } catch (error) {
        logger.error('Error editing BingoTile:', error);
        throw error;
      }
    },

    // No auth check on purpose: any viewer's browser can report a broken
    // icon. findReplacementIcon only acts on wiki URLs that really 404, and
    // only swaps in the wiki's current URL for that image, so there's nothing
    // to abuse. Every tile site-wide sharing the dead URL is fixed at once.
    repairBingoTileIcon: async (_, { id }) => {
      const tile = await BingoTile.findByPk(id);
      if (!tile) throw new ApolloError('Tile not found', 'NOT_FOUND');

      const oldUrl = tile.icon;
      const newUrl = await findReplacementIcon(oldUrl, tile.name);
      if (!newUrl) return tile;

      try {
        await BingoTile.update({ icon: newUrl }, { where: { icon: oldUrl } });
      } catch (error) {
        logger.error('Error repairing BingoTile icon:', error);
        return tile;
      }
      return tile.reload();
    },
  },
};
