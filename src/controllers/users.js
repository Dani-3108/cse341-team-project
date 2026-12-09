import {
    getPaginatedUsers,
    findRoleByName
} from '../models/users.js';

import { parsePagination } from '../includes/pagination.js';

import {
    parseUserFilters,
    buildUserFilter
} from '../includes/user-filters.js';

export async function getAllUsers(req, res) {
    try {
        const {
            page,
            limit,
            errors: paginationErrors
        } = parsePagination(req.query);

        const {
            filters,
            errors: filterErrors
        } = parseUserFilters(req.query);

        const errors = [...paginationErrors, ...filterErrors];

        if (errors.length > 0) {
            return res.status(400).json({ errors });
        }

        const skip = (page - 1) * limit;

        const filter = buildUserFilter(filters);

        if (req.user.role !== 'admin') {
            filter._id = req.user.id;
        }

        if (filters.role !== null) {
            const role = await findRoleByName(filters.role);

            filter.role = role ? role._id : { $in: [] };
        }

        const { users, totalItems } = await getPaginatedUsers({
            filter,
            skip,
            limit
        });

        const totalPages = Math.ceil(totalItems / limit);

        return res.status(200).json({
            users,
            filters,
            pagination: {
                page,
                limit,
                totalItems,
                totalPages,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1
            }
        });
    } catch (error) {
        console.error('Error fetching users:', error);

        return res.status(500).json({
            message: 'Failed to fetch users'
        });
    }
}

export const listUsersPage = (req, res) => {
    return res.render('users', { title: 'User Admin' });
};