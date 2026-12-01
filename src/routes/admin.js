import express from 'express';
import { showDashboard } from '../controllers/admin.js';
import { requirePageRole } from '../middleware/auth.js';

const adminRouter = express.Router();

adminRouter.get('/admin/dashboard', requirePageRole('admin'), showDashboard);

export default adminRouter;