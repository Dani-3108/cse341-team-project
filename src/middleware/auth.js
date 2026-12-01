export const loadSessionUser = (req, res, next) => {
    req.user = req.session.user;

    res.locals.user = req.session.user;

    next();
};

export const requirePageLogin = (req, res, next) => {
    if (!req.user) {
        return res.redirect('/login');
    }

    return next();
};

export const requireApiLogin = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ message:'Log in first'});
    }
    return next();
};

export const requireApiRole = (requiredRole) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'You must be logged in.' });
        }
        if (req.user.role !== requiredRole) {
            return res.status(403).json({ message: 'You do not have permission.' });
        }
        return next();
    };
};

export const requirePageRole = (requiredRole) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.redirect('/login');
        }
        if (req.user.role !== requiredRole) {
            return res.status(403).render('errors/403', { title: 'Forbidden' });
        }
        return next();
    };
};