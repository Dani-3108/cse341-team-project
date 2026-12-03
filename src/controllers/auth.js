import {
    createUser,
    findUserByEmail,
    verifyPassword
} from '../models/users.js';


export const showRegisterPage = (req, res) => {
    return res.render('auth/register', { title: 'Register' });
};

export const showLoginPage = (req, res) => {
    return res.render('auth/login', { title: 'Login' });
};

export const register = async (req, res) => {
    const { displayName, username, email, password } = req.body;

    if (!displayName || !username || !email || !password || password.length < 8) {
        return res.status(400).render('auth/register', { title: 'Register', error: 'All fields are required, and the password must be at least 8 characters.' });
    }

    try {
        await createUser({ displayName, username, email, password });
        return res.redirect('/login');
    }
    catch (error) {
        if (error.code === 11000) {
            return res.status(409).render('auth/register', { title: 'Register', error: 'That email or username is already registered.' });
        }

        console.error(error);
        return res.status(500).render('auth/register', { title: 'Register', error: 'Something went wrong. Please try again later.' });
    }
};

export const login = async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).render('auth/login', { title: 'Login', error: 'Missing email or password.' });
    }

    try {
        const user = await findUserByEmail(email);
        if (!user || !(await verifyPassword(password, user.passwordHash))) {
            return res.status(401).render('auth/login', { title: 'Login', error: 'Invalid email or password' });
        }

        req.session.user = {
            id: user._id.toString(),
            displayName: user.displayName,
            email: user.email,
            role: user.role.name
        };
        if (user.role.name === 'admin') {
            return res.redirect('/admin/dashboard');
        }
        return res.redirect('/dashboard');
        
    } catch (error) {
        console.error(error);
        return res.status(500).render('auth/login', { title: 'Login', error: 'Something went wrong. Please try again later.' });
    }
};

export const logout = (req, res) => { 
    req.session.destroy((error) => {
        if (error) {
            console.error(error);
            return res.status(500).render('auth/login', { title: 'Login', error: 'We could not log you out. Please try again.' });
        }
        res.clearCookie('connect.sid');
        return res.redirect('/login');
    });
};