Backstellar API (Marketplace de cursos descentralizados)

Requisitos
- Node.js 18+
- PNPM/NPM/Yarn

Configuración
1. Crea `.env` en la raíz:
   DATABASE_URL="file:./dev.db"
   JWT_SECRET="cambia_este_secret"
   PORT=4000
2. Instala dependencias: pnpm i
3. Genera Prisma y DB: pnpm prisma:generate && pnpm prisma:migrate
4. Seed: pnpm seed
5. Dev: pnpm dev

Endpoints clave
- GET /health
- Auth: POST /auth/register, POST /auth/login, GET /auth/me
- Tokens: GET /tokens/balances, POST /tokens/faucet
- Cursos: GET /courses, POST /courses, POST /courses/:courseId/purchase, POST /courses/:courseId/complete, POST /courses/:courseId/certificate/mint
- Módulos: GET /modules/:courseId, POST /modules/:courseId/submit, POST /modules/:moduleId/approve
- Bounties: GET /bounties, POST /bounties, POST /bounties/:id/claim, POST /bounties/:id/submit, POST /bounties/:id/approve, POST /bounties/:id/pay
- Soporte: GET /support/answers/:courseId, POST /support/answers/:courseId, POST /support/answers/:id/accept
- Staking/Tesorería: GET /staking/treasury, POST /staking/treasury/fund, POST /staking/stake, POST /staking/unstake/:id, POST /staking/rewards/distribute

Notas
- Guía completa y colección Postman: ver `docs/SETUP.md` y `docs/backstellar.postman_collection.json`.
- Pagos/NFTs simulados en BD para MVP.
- Cambiar a proveedores web3 reales conectando servicios según sea necesario.

