import { Router } from "express";
import {
    showLoginPage
    , showRegisterPage,
    register,
    login,
    logout
} from "../controllers/auth.js";

const authRouter = Router();

authRouter.get('/register', showRegisterPage);
authRouter.get('/login', showLoginPage);
authRouter.post('/register', register);
authRouter.post('/login', login);
authRouter.post('/logout', logout);

export default authRouter;