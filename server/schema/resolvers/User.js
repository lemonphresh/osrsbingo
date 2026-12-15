// server/graphql/resolvers/User.js
const { ApolloError, AuthenticationError, UserInputError } = require('apollo-server-express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { UniqueConstraintError, ValidationError } = require('sequelize');
const { BingoBoard, BingoTile, User } = require('../../db/models');
const { Op } = require('sequelize');
const logger = require('../../utils/logger');

module.exports = {
  Mutation: {
    createUser: async (_, { displayName, username, password, rsn, permissions }) => {
      try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const jwtSecret = process.env.JWTSECRETKEY;

        const newUser = await User.create({
          displayName,
          username,
          password: hashedPassword,
          rsn,
          permissions,
          lastLoginAt: new Date(),
        });

        const token = jwt.sign(
          { userId: newUser.id, admin: newUser.admin, username: newUser.username },
          jwtSecret,
          { expiresIn: '14d' }
        );

        return {
          id: newUser.id,
          displayName: newUser.displayName,
          username: newUser.username,
          token,
        };
      } catch (error) {
        if (error instanceof UniqueConstraintError) {
          const field = error.errors?.[0]?.path ?? 'field';
          logger.warn({ username }, `Signup rejected: duplicate ${field}`);
          throw new UserInputError(`That ${field} is already taken.`);
        }
        if (error instanceof ValidationError) {
          logger.warn({ username, message: error.message }, 'Signup rejected: validation error');
          throw new UserInputError(error.message);
        }
        logger.error({ err: error }, 'Error creating user');
        throw new ApolloError(`Failed to create user: ${error.message}`);
      }
    },

    linkDiscordAccount: async (_, { userId, discordUserId }, context) => {
      if (!context.user) {
        throw new AuthenticationError('Not authenticated');
      }

      const isOwnAccount = context.user.id === parseInt(userId);
      const isAdmin = context.user.admin;

      if (!isOwnAccount && !isAdmin) {
        throw new AuthenticationError('Not authorized to link this account');
      }

      try {
        const user = await User.findByPk(userId);
        if (!user) {
          throw new ApolloError('User not found', 'NOT_FOUND');
        }

        const existingLink = await User.findOne({ where: { discordUserId } });
        if (existingLink && existingLink.id !== parseInt(userId)) {
          throw new ApolloError(
            'This Discord account is already linked to another user',
            'ALREADY_LINKED'
          );
        }

        user.discordUserId = discordUserId;
        await user.save();

        const token = jwt.sign(
          { userId: user.id, admin: user.admin, discordUserId: user.discordUserId ?? null },
          context.jwtSecret,
          { expiresIn: '14d' }
        );

        return { user, token };
      } catch (error) {
        logger.error('Error linking Discord account:', error);
        throw error;
      }
    },

    unlinkDiscordAccount: async (_, { userId }, context) => {
      if (!context.user) {
        throw new AuthenticationError('Not authenticated');
      }

      const isOwnAccount = context.user.id === parseInt(userId);
      const isAdmin = context.user.admin;

      if (!isOwnAccount && !isAdmin) {
        throw new AuthenticationError('Not authorized to unlink this account');
      }

      try {
        const user = await User.findByPk(userId);
        if (!user) {
          throw new ApolloError('User not found', 'NOT_FOUND');
        }

        user.discordUserId = null;
        await user.save();

        return user;
      } catch (error) {
        logger.error('Error unlinking Discord account:', error);
        throw error;
      }
    },

    loginUser: async (_, { username, password }, context) => {
      try {
        // ✅ SIMPLIFIED: Just fetch user, field resolvers handle editorBoards
        const user = await User.findOne({ where: { username } });

        if (!user) {
          throw new ApolloError('User not found', 'NOT_FOUND');
        }

        const valid = await bcrypt.compare(password, user.password);
        if (!valid) {
          throw new ApolloError('Incorrect password', 'UNAUTHORIZED');
        }

        const token = jwt.sign(
          { userId: user.id, admin: user.admin, discordUserId: user.discordUserId ?? null },
          context.jwtSecret,
          { expiresIn: '14d' }
        );

        await user.update({ lastLoginAt: new Date() }).catch((err) =>
          logger.warn({ err: err.message }, 'failed to record lastLoginAt')
        );

        return { user, token };
      } catch (error) {
        logger.error('Error during login:', error);
        throw new ApolloError('Failed to log in user');
      }
    },

    updateUser: async (_, { id, input }, context) => {
      try {
        if (!context.user) {
          throw new AuthenticationError('Not authenticated');
        }

        const isOwnAccount = context.user.id === parseInt(id);
        const isAdmin = context.user.admin;

        if (!isOwnAccount && !isAdmin) {
          throw new AuthenticationError('Not authorized to update this account');
        }

        // ✅ SIMPLIFIED: Just fetch user, field resolvers handle editorBoards
        const user = await User.findByPk(id);

        if (!user) {
          throw new ApolloError('User not found', 'NOT_FOUND');
        }

        // Only admins can set the admin field
        const allowedFields = isAdmin
          ? ['displayName', 'admin', 'username', 'email', 'rsn', 'team']
          : ['displayName', 'username', 'email', 'rsn', 'team'];
        const validFields = Object.keys(input).reduce((acc, key) => {
          if (allowedFields.includes(key)) {
            acc[key] = input[key];
          }
          return acc;
        }, {});

        user.set(validFields);
        await user.save();
        await user.reload();

        return user.toJSON();
      } catch (error) {
        logger.error('Error updating user:', error);
        throw new ApolloError('Failed to update user');
      }
    },

    deleteUser: async (_, { id }, context) => {
      try {
        if (!context.user || !context.user.admin || context.user.id === id) {
          throw new ApolloError('Unauthorized to delete user', 'UNAUTHORIZED');
        }

        const user = await User.findByPk(id, {
          include: [
            { model: BingoBoard, as: 'bingoBoards', include: { model: BingoTile, as: 'tiles' } },
            { model: BingoBoard, as: 'editorBoards' },
          ],
        });

        if (!user) {
          throw new ApolloError('User not found', 'NOT_FOUND');
        }

        if (user.bingoBoards && user.bingoBoards.length > 0) {
          for (const board of user.bingoBoards) {
            await BingoTile.destroy({ where: { board: board.id } });
            await board.destroy();
          }
        }

        await user.destroy();

        return {
          success: true,
          message: `User with ID ${id} and their associated bingo boards were deleted successfully.`,
        };
      } catch (error) {
        logger.error('Error deleting user:', error);
        throw new ApolloError('Failed to delete user');
      }
    },
  },

  Query: {
    // ✅ SIMPLIFIED: Just fetch user, field resolvers handle editorBoards
    getUser: async (_, { id }) => {
      try {
        const user = await User.findByPk(id);

        if (!user) {
          throw new ApolloError('User not found', 'NOT_FOUND');
        }

        return user;
      } catch (error) {
        logger.error('Error fetching user:', error);
        throw new ApolloError('Failed to fetch user');
      }
    },
    getUserByDiscordId: async (_, { discordUserId }) => {
      try {
        const user = await User.findOne({
          where: { discordUserId },
          attributes: [
            'id',
            'displayName',
            'username',
            'rsn',
            'discordUserId',
            'discordAvatar',
            'discordUsername',
          ],
        });
        return user;
      } catch (error) {
        logger.error('Error fetching user by Discord ID:', error);
        throw new ApolloError('Failed to fetch user by Discord ID');
      }
    },

    // ✅ SIMPLIFIED: Just fetch users, field resolvers handle editorBoards
    getUsers: async (_, __, context) => {
      if (!context.user?.admin) {
        throw new AuthenticationError('Admin access required');
      }
      try {
        return await User.findAll({ order: [['createdAt', 'DESC']] });
      } catch (error) {
        logger.error('Error fetching users:', error);
        throw new ApolloError('Failed to fetch users');
      }
    },

    // Paginated + server-side searched/filtered users. Backs the admin/users
    // page so the whole table isn't shipped over the wire on every visit.
    getUsersPaged: async (_, { limit = 50, offset = 0, search, filter = 'ALL' }, context) => {
      if (!context.user?.admin) {
        throw new AuthenticationError('Admin access required');
      }
      const cappedLimit = Math.max(1, Math.min(limit, 200));
      const filters = [];
      if (filter === 'DISCORD_LINKED') filters.push({ discordUserId: { [Op.ne]: null } });
      else if (filter === 'NOT_LINKED') filters.push({ discordUserId: null });
      else if (filter === 'ADMINS') filters.push({ admin: true });

      const trimmed = search?.trim();
      if (trimmed) {
        const like = `%${trimmed}%`;
        const orClauses = [
          { username: { [Op.iLike]: like } },
          { displayName: { [Op.iLike]: like } },
          { rsn: { [Op.iLike]: like } },
          { discordUsername: { [Op.iLike]: like } },
        ];
        // Numeric IDs — allow exact match on primary key or discord snowflake.
        if (/^\d+$/.test(trimmed)) {
          orClauses.push({ id: trimmed });
          orClauses.push({ discordUserId: trimmed });
        }
        filters.push({ [Op.or]: orClauses });
      }
      const where = filters.length ? { [Op.and]: filters } : undefined;
      try {
        const { rows, count } = await User.findAndCountAll({
          where,
          order: [['createdAt', 'DESC']],
          limit: cappedLimit,
          offset: Math.max(0, offset),
        });
        return { users: rows, total: count };
      } catch (error) {
        logger.error('Error fetching paged users:', error);
        throw new ApolloError('Failed to fetch users');
      }
    },

    // Bulk lookup by Discord ID. Any ID that doesn't match a user is simply
    // absent from the returned array — callers diff against their input list
    // to figure out which IDs were unknown.
    getUsersByDiscordIds: async (_, { discordUserIds }, context) => {
      if (!context.user?.admin) {
        throw new AuthenticationError('Admin access required');
      }
      const cleaned = Array.from(
        new Set((discordUserIds ?? []).map((id) => String(id).trim()).filter(Boolean))
      );
      if (!cleaned.length) return [];
      try {
        return await User.findAll({
          where: { discordUserId: { [Op.in]: cleaned } },
          order: [['createdAt', 'DESC']],
        });
      } catch (error) {
        logger.error('Error fetching users by discord ids:', error);
        throw new ApolloError('Failed to fetch users by discord ids');
      }
    },

    searchUsers: async (_, { search }, context) => {
      if (!context.user) {
        throw new AuthenticationError('You must be logged in to perform this action.');
      }

      if (!search || search.trim().length < 2) {
        throw new UserInputError('Search term must be at least 2 characters long.');
      }

      try {
        const users = await User.findAll({
          where: {
            [Op.or]: [
              { displayName: { [Op.iLike]: `%${search}%` } },
              { rsn: { [Op.iLike]: `%${search}%` } },
            ],
          },
          limit: 10,
          attributes: ['id', 'displayName', 'username', 'rsn'],
        });

        return users;
      } catch (error) {
        logger.error('Error searching users:', error);
        throw new ApolloError('An error occurred while searching for users.');
      }
    },
    searchUsersByDiscord: async (_, { query, limit = 10 }) => {
      const users = await User.findAll({
        where: {
          discordUserId: { [Op.ne]: null },
          [Op.or]: [
            { username: { [Op.iLike]: `%${query}%` } },
            { displayName: { [Op.iLike]: `%${query}%` } },
            { rsn: { [Op.iLike]: `%${query}%` } },
            { discordUsername: { [Op.iLike]: `%${query}%` } },
            ...(query.match(/^\d{17,19}$/) ? [{ discordUserId: query }] : []),
          ],
        },
        limit,
        order: [['displayName', 'ASC']],
      });

      return users;
    },

    searchUsersByIds: async (_, { ids }) => {
      if (!ids || ids.length === 0) {
        throw new ApolloError('No IDs provided', 'INVALID_INPUT');
      }

      try {
        return await User.findAll({
          where: { id: { [Op.in]: ids } },
        });
      } catch (error) {
        logger.error('Error fetching users by IDs:', error);
        throw new ApolloError('Failed to fetch users by IDs');
      }
    },
  },
};
