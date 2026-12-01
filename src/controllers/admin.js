export const showDashboard = (req, res) => {
    return res.render('admin/dashboard', { title: 'Admin Dashboard' });
};