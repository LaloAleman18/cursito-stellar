import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authMiddleware } from '../lib/auth.js';
import { z } from 'zod';

export const router = Router();

router.get('/treasury', async (_req, res) => {
  const t = await prisma.treasury.upsert({ where: { id: 1 }, update: {}, create: { id: 1, edu: 0, usdc: 0 } });
  res.json(t);
});

const fundSchema = z.object({ symbol: z.enum(['EDU', 'USDC']), amount: z.number().positive() });
router.post('/treasury/fund', authMiddleware, async (req: any, res) => {
  // Simple funding endpoint for local demo
  const parsed = fundSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const t0 = await prisma.treasury.upsert({ where: { id: 1 }, update: {}, create: { id: 1, edu: 0, usdc: 0 } });
  const { symbol, amount } = parsed.data;
  const updated = await prisma.treasury.update({ where: { id: 1 }, data: symbol === 'EDU' ? { edu: t0.edu.plus(amount) } : { usdc: t0.usdc.plus(amount) } });
  res.json(updated);
});

const stakeSchema = z.object({ amount: z.number().positive() });
router.post('/stake', authMiddleware, async (req: any, res) => {
  const parsed = stakeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const account = await prisma.tokenAccount.findUnique({ where: { userId_symbol: { userId: req.user.userId, symbol: 'EDU' } } });
  if (!account || account.balance < parsed.data.amount) return res.status(400).json({ error: 'Insufficient EDU' });
  const stake = await prisma.$transaction(async (tx) => {
    await tx.tokenAccount.update({ where: { id: account.id }, data: { balance: account.balance.minus(parsed.data.amount) } });
    return tx.stake.create({ data: { userId: req.user.userId, amount: parsed.data.amount } });
  });
  res.json(stake);
});

router.post('/unstake/:id', authMiddleware, async (req: any, res) => {
  const stake = await prisma.stake.findUnique({ where: { id: req.params.id } });
  if (!stake || !stake.active || stake.userId !== req.user.userId) return res.status(400).json({ error: 'Invalid stake' });
  const account = await prisma.tokenAccount.findUnique({ where: { userId_symbol: { userId: req.user.userId, symbol: 'EDU' } } });
  if (!account) return res.status(400).json({ error: 'Account not found' });
  await prisma.$transaction(async (tx) => {
    await tx.stake.update({ where: { id: stake.id }, data: { active: false } });
    await tx.tokenAccount.update({ where: { id: account.id }, data: { balance: account.balance.plus(stake.amount) } });
  });
  res.json({ ok: true });
});

router.post('/rewards/distribute', authMiddleware, async (_req: any, res) => {
  // Simple pro-rata distribution of 1% of Treasury EDU to active stakers
  const t = await prisma.treasury.upsert({ where: { id: 1 }, update: {}, create: { id: 1, edu: 0, usdc: 0 } });
  const activeStakes = await prisma.stake.findMany({ where: { active: true } });
  if (activeStakes.length === 0) return res.json({ ok: true, distributed: 0 });
  const total = activeStakes.reduce((s, i) => s + Number(i.amount), 0);
  const pool = Number(t.edu) * 0.01;
  if (pool <= 0) return res.json({ ok: true, distributed: 0 });
  await prisma.$transaction(async (tx) => {
    for (const s of activeStakes) {
      const share = (Number(s.amount) / total) * pool;
      const acc = await tx.tokenAccount.findUnique({ where: { userId_symbol: { userId: s.userId, symbol: 'EDU' } } });
      if (acc) await tx.tokenAccount.update({ where: { id: acc.id }, data: { balance: acc.balance.plus(share) } });
    }
    await tx.treasury.update({ where: { id: 1 }, data: { edu: t.edu.minus(pool) } });
  });
  res.json({ ok: true, distributed: pool });
});


