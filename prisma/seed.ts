import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  await prisma.treasury.upsert({ where: { id: 1 }, update: { edu: 1000, usdc: 2000 }, create: { id: 1, edu: 1000, usdc: 2000 } });

  const passwordHash = await bcrypt.hash('password123', 10);
  const creator = await prisma.user.upsert({
    where: { email: 'creator@example.com' },
    update: {},
    create: {
      email: 'creator@example.com',
      passwordHash,
      displayName: 'Course Creator',
      tokenAccounts: { create: [{ symbol: 'LEARN', balance: 0 }, { symbol: 'EDU', balance: 100 }, { symbol: 'USDC', balance: 100 }] }
    }
  });

  const student = await prisma.user.upsert({
    where: { email: 'student@example.com' },
    update: {},
    create: {
      email: 'student@example.com',
      passwordHash,
      displayName: 'Student One',
      tokenAccounts: { create: [{ symbol: 'LEARN', balance: 0 }, { symbol: 'EDU', balance: 10 }, { symbol: 'USDC', balance: 50 }] }
    }
  });

  const course = await prisma.course.upsert({
    where: { id: 'seed-course' },
    update: {},
    create: {
      id: 'seed-course',
      title: 'Introducción a Web3',
      description: 'Conceptos básicos de blockchain, wallets y smart contracts.',
      priceValue: 10,
      priceSymbol: 'USDC',
      isPremium: false,
      creatorId: creator.id,
      modules: { create: [{ title: 'Lección 1', kind: 'lesson', content: 'Contenido de ejemplo', authorId: creator.id, approved: true, rewardLearn: 10 }] }
    }
  });

  console.log({ creator: creator.email, student: student.email, course: course.title });
}

main().finally(async () => {
  await prisma.$disconnect();
});


