import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../app.js';
import User from '../src/models/schemas/users.js';
import Role from '../src/models/schemas/roles.js';

let adminAgent;
let customerAgent;

beforeEach(async () => {
    const adminRole = await Role.findOne({ name: 'admin' });
    const customerRole = await Role.findOne({ name: 'customer' });

    const passwordHash = await bcrypt.hash('TestPassword123!', 4);

    await User.create({
        displayName: 'Test Admin',
        username: 'admin',
        email: 'admin@example.com',
        passwordHash,
        role: adminRole._id
    });

    const customers = Array.from({ length: 20 }, (_, index) => {
        const number = String(index + 1).padStart(2, '0');

        return {
            displayName: `Customer ${number}`,
            username: `customer${number}`,
            email: `customer${number}@example.com`,
            passwordHash,
            role: customerRole._id
        };
    });

    await User.insertMany(customers);

    adminAgent = request.agent(app);
    customerAgent = request.agent(app);

    const adminLogin = await adminAgent
        .post('/login')
        .type('form')
        .send({
            email: 'admin@example.com',
            password: 'TestPassword123!'
        });

    expect(adminLogin.status).toBe(302);
    expect(adminLogin.headers.location).toBe('/admin/dashboard');

    const customerLogin = await customerAgent
        .post('/login')
        .type('form')
        .send({
            email: 'customer01@example.com',
            password: 'TestPassword123!'
        });

    expect(customerLogin.status).toBe(302);
    expect(customerLogin.headers.location).toBe('/dashboard');
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('GET /api/users', () => {
    test('returns users with default pagination', async () => {
        const response = await adminAgent.get('/api/users');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(10);

        expect(response.body.pagination).toEqual({
            page: 1,
            limit: 10,
            totalItems: 21,
            totalPages: 3,
            hasNextPage: true,
            hasPreviousPage: false
        });
    });

    test('sorts users by username', async () => {
        const response = await adminAgent.get('/api/users');

        expect(response.status).toBe(200);

        const usernames = response.body.users.map(
            (user) => user.username
        );

        expect(usernames).toEqual([...usernames].sort());
        expect(usernames[0]).toBe('admin');
    });

    test('does not expose password hashes', async () => {
        const response = await adminAgent.get('/api/users');

        expect(response.status).toBe(200);

        response.body.users.forEach((user) => {
            expect(user).not.toHaveProperty('passwordHash');
        });
    });

    test('returns 500 when the database fails', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => { });

        vi.spyOn(User, 'countDocuments').mockRejectedValue(
            new Error('database is down')
        );

        const response = await adminAgent.get('/api/users');

        expect(response.status).toBe(500);

        expect(response.body).toEqual({
            message: 'Failed to fetch users'
        });
    });
});

describe('GET /api/users pagination', () => {
    test('page 2 returns different users than page 1', async () => {
        const firstPage = await adminAgent.get('/api/users?page=1');
        const secondPage = await adminAgent.get('/api/users?page=2');

        expect(firstPage.status).toBe(200);
        expect(secondPage.status).toBe(200);

        const firstIds = firstPage.body.users.map((user) => user._id);
        const secondIds = secondPage.body.users.map((user) => user._id);

        expect(firstIds).toHaveLength(10);
        expect(secondIds).toHaveLength(10);

        expect(
            secondIds.filter((id) => firstIds.includes(id))
        ).toEqual([]);

        expect(secondPage.body.pagination.hasPreviousPage).toBe(true);
        expect(secondPage.body.pagination.hasNextPage).toBe(true);
    });

    test('returns all users without duplicates across pages', async () => {
        const allUsers = [];

        for (let page = 1; page <= 3; page++) {
            const response = await adminAgent.get(`/api/users?page=${page}&limit=10`);
            expect(response.status).toBe(200);
            allUsers.push(...response.body.users);
        }

        const ids = allUsers.map((user) => user._id);
        const expectedUsers = await User.find({}).select('_id').lean();
        const expectedIds = expectedUsers.map((user) => user._id.toString());

        expect(ids).toHaveLength(21);
        expect(new Set(ids).size).toBe(21);
        expect([...ids].sort()).toEqual(expectedIds.sort());
    });

    test('returns correct metadata for an empty result set', async () => {
        vi.spyOn(User, 'find').mockReturnValue({
            select: vi.fn().mockReturnThis(),
            populate: vi.fn().mockReturnThis(),
            sort: vi.fn().mockReturnThis(),
            skip: vi.fn().mockReturnThis(),
            limit: vi.fn().mockReturnThis(),
            lean: vi.fn().mockResolvedValue([])
        });
        vi.spyOn(User, 'countDocuments').mockResolvedValue(0);

        const response = await adminAgent.get('/api/users?page=1&limit=10');

        expect(response.status).toBe(200);
        expect(response.body.users).toEqual([]);
        expect(response.body.pagination).toEqual({
            page: 1,
            limit: 10,
            totalItems: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPreviousPage: false
        });
    });

    test('returns the remaining user on the last page', async () => {
        const response = await adminAgent.get('/api/users?page=3');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(1);
        expect(response.body.pagination.hasNextPage).toBe(false);
        expect(response.body.pagination.hasPreviousPage).toBe(true);
    });

    test('supports a custom limit', async () => {
        const response = await adminAgent.get('/api/users?limit=5');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(5);
        expect(response.body.pagination.totalPages).toBe(5);
    });

    test('accepts the maximum limit of 50', async () => {
        const response = await adminAgent.get('/api/users?limit=50');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(21);
        expect(response.body.pagination.totalPages).toBe(1);
    });

    test.each([
        ['page=0', 'page'],
        ['page=-1', 'page'],
        ['page=abc', 'page'],
        ['page=1.5', 'page'],
        ['page=', 'page'],
        ['page=1000001', 'page'],
        ['page=1&page=2', 'page'],
        ['limit=0', 'limit'],
        ['limit=51', 'limit'],
        ['limit=abc', 'limit'],
        ['limit=1.5', 'limit'],
        ['limit=', 'limit'],
        ['limit=5&limit=10', 'limit']
    ])('returns 400 for ?%s', async (queryString, field) => {
        const response = await adminAgent.get(
            `/api/users?${queryString}`
        );

        expect(response.status).toBe(400);
        expect(response.body.errors[0].field).toBe(field);
    });

    test('reports multiple invalid parameters together', async () => {
        const response = await adminAgent.get(
            '/api/users?page=0&limit=51'
        );

        expect(response.status).toBe(400);

        const fields = response.body.errors.map(
            (error) => error.field
        );

        expect(fields).toEqual(['page', 'limit']);
    });

    test('invalid pagination does not query the user model', async () => {
        const findSpy = vi.spyOn(User, 'find');

        const response = await adminAgent.get('/api/users?page=0');

        expect(response.status).toBe(400);
        expect(findSpy).not.toHaveBeenCalled();
    });

    test('a page past the end returns an empty list', async () => {
        const response = await adminAgent.get('/api/users?page=999');

        expect(response.status).toBe(200);
        expect(response.body.users).toEqual([]);
        expect(response.body.pagination.totalItems).toBe(21);
        expect(response.body.pagination.hasNextPage).toBe(false);
        expect(response.body.pagination.hasPreviousPage).toBe(true);
    });
});

describe('GET /api/users authorization', () => {
    test('returns 401 when the user is not logged in', async () => {
        const response = await request(app).get('/api/users');

        expect(response.status).toBe(401);
    });

    test('an administrator can access all users', async () => {
        const response = await adminAgent.get('/api/users?limit=50');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(21);
        expect(response.body.pagination.totalItems).toBe(21);
    });

    test('a customer can only access their own account', async () => {
        const response = await customerAgent.get('/api/users');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(1);
        expect(response.body.users[0].username).toBe('customer01');

        expect(response.body.pagination).toEqual({
            page: 1,
            limit: 10,
            totalItems: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false
        });
    });

    test('a customer cannot access other users on page 2', async () => {
        const response = await customerAgent.get('/api/users?page=2');

        expect(response.status).toBe(200);
        expect(response.body.users).toEqual([]);
        expect(response.body.pagination.totalItems).toBe(1);
    });
});