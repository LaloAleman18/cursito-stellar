import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authMiddleware } from '../lib/auth.js';
import { z } from 'zod';

export const router = Router();

router.get('/balances', authMiddleware, async (req: any, res) => {
  const accounts = await prisma.tokenAccount.findMany({ where: { userId: req.user.userId } });
  res.json(accounts);
});

// Admin faucet for local testing
const faucetSchema = z.object({ symbol: z.enum(['LEARN', 'EDU', 'USDC']), amount: z.number().positive() });
router.post('/faucet', authMiddleware, async (req: any, res) => {
  const parsed = faucetSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { symbol, amount } = parsed.data;
  const account = await prisma.tokenAccount.findUnique({ where: { userId_symbol: { userId: req.user.userId, symbol } } });
  if (!account) return res.status(404).json({ error: 'Account not found' });
  const updated = await prisma.tokenAccount.update({ where: { id: account.id }, data: { balance: account.balance.plus(amount) } });
  res.json(updated);
});


