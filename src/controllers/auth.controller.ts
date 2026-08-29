import type { NextFunction, Request, Response } from "express";
import * as authService from "../services/auth.service.js";
import { AppError } from "../utils/AppError.js";
import { env } from "../config/env.js";

const REFRESH_COOKIE = "refreshToken";

const isProduction = env.NODE_ENV === "production";

const refreshCookieOptions = {
  httpOnly: true,
  // Frontend and backend live on different domains in production (Vercel +
  // the backend host), so the cookie must be SameSite=None to be sent on
  // cross-site requests. Browsers require Secure whenever SameSite=None.
  // Locally both run on localhost, where Lax + non-secure works over http.
  secure: isProduction,
  sameSite: (isProduction ? "none" : "lax") as "none" | "lax",
  maxAge: env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
};

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { user, accessToken, refreshToken } = await authService.register(req.body);
    res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions);
    res.status(201).json({ user, accessToken });
  } catch (err) {
    next(err);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { user, accessToken, refreshToken } = await authService.login(req.body);
    res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions);
    res.status(200).json({ user, accessToken });
  } catch (err) {
    next(err);
  }
};

export const refresh = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.cookies[REFRESH_COOKIE];
    if (!token) {
      throw new AppError("No refresh token provided", 401);
    }
    const { accessToken } = await authService.refresh(token);
    res.status(200).json({ accessToken });
  } catch (err) {
    next(err);
  }
};

export const logout = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.cookies[REFRESH_COOKIE];
    if (token) {
      await authService.logout(token);
    }
    res.clearCookie(REFRESH_COOKIE, refreshCookieOptions);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};

export const me = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await authService.getMe(req.user!.id);
    res.status(200).json(user);
  } catch (err) {
    next(err);
  }
};
