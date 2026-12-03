export const showDashboard = (req, res) => {
    return res.render('dashboard', {
        title: 'User Dashboard'
    });
};