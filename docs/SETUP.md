Backstellar API - Guía de instalación, uso y pruebas

1) Requisitos
- Node.js 18 o superior
- Windows PowerShell (o terminal similar)

2) Variables de entorno
En la raíz del proyecto crea un archivo `.env` con:
```
DATABASE_URL="file:./dev.db"
JWT_SECRET="cambia_este_secret"
PORT=4000
```

3) Instalación y base de datos
En la carpeta del proyecto:
```
npm install
npx prisma generate
npx prisma migrate dev --name init
npx tsx prisma/seed.ts
```
Esto instala dependencias, genera el cliente de Prisma, crea/migra la base de datos SQLite y carga datos de ejemplo:
- Tesorería con fondos
- Usuario creador: creator@example.com / password123
- Usuario estudiante: student@example.com / password123
- Curso de ejemplo: id "seed-course"

4) Levantar el servidor
```
npm run dev
```
El servidor quedará disponible en `http://localhost:4000`.

5) Probar rápidamente con PowerShell (curl)
- Login estudiante (capturar token):
```
$login = curl -Method POST -Uri http://localhost:4000/auth/login -ContentType "application/json" -Body '{"email":"student@example.com","password":"password123"}'
$token = ($login.Content | ConvertFrom-Json).token
```
- Listar cursos:
```
curl http://localhost:4000/courses
```
- Comprar curso de ejemplo:
```
curl -Method POST -Headers @{Authorization="Bearer $token"} http://localhost:4000/courses/seed-course/purchase
```
- Completar curso (recibe LEARN):
```
curl -Method POST -Headers @{Authorization="Bearer $token"} http://localhost:4000/courses/seed-course/complete
```
- Mintear certificado (gasta LEARN):
```
curl -Method POST -Headers @{Authorization="Bearer $token"} http://localhost:4000/courses/seed-course/certificate/mint
```
- Faucet (añadir tokens demo si falta saldo):
```
curl -Method POST -Headers @{Authorization="Bearer $token"} -ContentType "application/json" -Body '{"symbol":"USDC","amount":20}' http://localhost:4000/tokens/faucet
```

6) Postman/Insomnia (recomendado)
Incluimos una colección lista para importar:
- Archivo: `docs/backstellar.postman_collection.json`

Pasos:
1. Abrir Postman -> Import -> File -> seleccionar `docs/backstellar.postman_collection.json`.
2. En la carpeta Auth -> "Login (student)", ejecutar y copiar el token del response.
3. En la carpeta "Env Helpers" -> request "Set Bearer (student)", pegar el token en el header Authorization como `Bearer <token>` y guardar como variable si lo deseas. O bien edita manualmente el header en cada request.
4. Ejecutar las requests en orden sugerido:
   - Auth: register/login, me
   - Tokens: balances, faucet
   - Courses: list, purchase, complete, mint certificate
   - Modules: submit (student), approve (creator)
   - Bounties: create (creator), claim/submit (student), approve/pay (creator)
   - Staking/Treasury: fund, stake, rewards

Credenciales de ejemplo:
- Creador: creator@example.com / password123
- Estudiante: student@example.com / password123

7) Flujos recomendados de prueba
- Learn-to-Earn: completar curso -> ver incremento de LEARN -> mintear certificado (consume LEARN)
- Create-to-Earn: estudiante envía módulo -> creador aprueba -> recibe pago en EDU desde tesorería (si hay fondos)
- Work-to-Earn: creador crea bounty -> estudiante reclama y envía -> creador aprueba y paga (usar Treasury fund si faltan fondos)
- Support-to-Earn: estudiante responde -> creador acepta -> recompensa en EDU desde tesorería (si hay fondos)

8) Endpoints principales (resumen)
- Salud: GET `/health`
- Auth: POST `/auth/register`, POST `/auth/login`, GET `/auth/me`
- Tokens: GET `/tokens/balances`, POST `/tokens/faucet`
- Courses: GET `/courses`, POST `/courses`, POST `/courses/:courseId/purchase`, POST `/courses/:courseId/complete`, POST `/courses/:courseId/certificate/mint`
- Modules: GET `/modules/:courseId`, POST `/modules/:courseId/submit`, POST `/modules/:moduleId/approve`
- Bounties: GET `/bounties`, POST `/bounties`, POST `/bounties/:id/claim`, POST `/bounties/:id/submit`, POST `/bounties/:id/approve`, POST `/bounties/:id/pay`
- Support: GET `/support/answers/:courseId`, POST `/support/answers/:courseId`, POST `/support/answers/:id/accept`
- Staking/Treasury: GET `/staking/treasury`, POST `/staking/treasury/fund`, POST `/staking/stake`, POST `/staking/unstake/:id`, POST `/staking/rewards/distribute`

9) Problemas comunes y soluciones
- No reconoce `tx` en transacciones: genera cliente Prisma (`npx prisma generate`), reinicia el TS Server/IDE; o usa transacción por array para evitar callback.
- Errores con Decimal en saldos: el código convierte a número antes de operar. Si cambias a otro motor, mantén este patrón o usa `Prisma.Decimal` consistentemente.
- Migraciones fallan: borra `dev.db` y la carpeta `prisma/migrations` solo en desarrollo, luego corre migrate de nuevo.
- 401 en endpoints: asegúrate de enviar `Authorization: Bearer <token>` válido del login.


