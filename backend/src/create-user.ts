import 'dotenv/config';
import { db } from './db';
import { hashPassword } from './security';
import { z } from 'zod';
// Read password from an environment variable instead of command arguments or source code.
try {
    const [role, email, name, outlet] = process.argv.slice(2);
    const valid = z.object({ role: z.enum(['ADMIN', 'CLERK']), email: z.string().email(), name: z.string().min(1).max(120), password: z.string().min(8).max(128) }).parse({ role, email, name, password: process.env.NEW_USER_PASSWORD });
    const location = valid.role === 'CLERK' ? z.coerce.number().int().min(1).max(2).parse(outlet) : null;
    await db.user.create({ data: { role: valid.role, email: valid.email.toLowerCase(), name: valid.name, outlet: location, passwordHash: hashPassword(valid.password) } });
    console.log('User created:', valid.email);
}
catch (e) {
    console.error('Could not create user:', e instanceof Error ? e.message : e);
    process.exitCode = 1;
}
finally {
    await db.$disconnect();
}
