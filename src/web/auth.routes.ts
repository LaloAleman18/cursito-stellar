import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { signToken, authMiddleware } from '../lib/auth.js';

export const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  displayName: z.string().min(2)
});

router.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { email, password, displayName } = parsed.data;
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return res.status(409).json({ error: 'Email already in use' });
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({ data: { email, passwordHash, displayName, tokenAccounts: {
    create: [
      { symbol: 'LEARN', balance: 0 },
      { symbol: 'EDU', balance: 0 },
      { symbol: 'USDC', balance: 0 }
    ]
  } } });
  const token = signToken({ userId: user.id });
  res.json({ token, user: { id: user.id, email: user.email, displayName: user.displayName } });
});

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(6) });

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
  const token = signToken({ userId: user.id });
  res.json({ token, user: { id: user.id, email: user.email, displayName: user.displayName } });
});

router.get('/me', authMiddleware, async (req: any, res) => {
  const me = await prisma.user.findUnique({ where: { id: req.user.userId } });
  if (!me) return res.status(404).json({ error: 'Not found' });
  res.json({ id: me.id, email: me.email, displayName: me.displayName });
});


