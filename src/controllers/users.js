import { getPaginatedUsers } from '../models/users.js';
import { parsePagination } from '../includes/pagination.js';

export async function getAllUsers(req, res) {
    try {
        const { page, limit, errors } = parsePagination(req.query);

        if (errors.length > 0) {
            return res.status(400).json({ errors });
        }

        const skip = (page - 1) * limit;

        const filter = req.user.role === 'admin'
            ? {}
            : { _id: req.user.id };

        const { users, totalItems } = await getPaginatedUsers({
            filter,
            skip,
            limit
        });

        const totalPages = Math.ceil(totalItems / limit);

        return res.status(200).json({
            users,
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