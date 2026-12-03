// src/routes/ejs-routes.js
import { Router } from 'express';
import { listTripsPage, tripDetailsPage } from '../controllers/trips.js';
import { bookingsAdminPage } from '../controllers/bookings.js';
import { showDashboard } from '../controllers/dashboard.js';
import { requirePageLogin } from '../middleware/auth.js';

const router = Router();

router.get('/trips', listTripsPage);
router.get('/trips/:tripId', tripDetailsPage);
router.get('/bookings-admin', requirePageLogin, bookingsAdminPage);
router.get('/dashboard', requirePageLogin, showDashboard);

export default router;
