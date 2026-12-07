# 02 | Architecture and database design

## Architecture
![System architecture](diagrams/01-architecture.svg)

Vite forwards `/api` to Express on localhost:5000 in development. The browser uses same-origin requests, not a separate cross-origin token store. Express parses JSON (256 KB), checks mutation Origin, validates sessions and authorization, validates inputs with Zod, and uses Prisma with the MariaDB adapter against MySQL. SMTP and Google OAuth are optional configured integrations. The frontend renders reports and downloads CSV locally; browser print produces PDFs.

## Locked dependency versions in supplied archive
| Component | Version |
|---|---|
| React / React Router | 19.3.1 / 8.5.1 |
| Vite / Tailwind | 8.3.6 / 4.3.4 |
| Frontend TypeScript / ESLint | 6.0.3 / 10.16.0 |
| Express / Prisma | 5.3.0 / 7.10.1 |
| Backend TypeScript / tsx | 7.0.2 / 4.23.15 |
| Zod / Nodemailer | 4.6.7 / 10.6.3 |

## Database
![ER diagram](diagrams/02-erd.svg)

12 application tables plus Prisma's `_prisma_migrations` bookkeeping table. `Outlet` is not a separate entity: integer values 1 and 2 are enforced by application validation. IDs are auto-incrementing integers. Optional fields use `?` in the diagram. Arrows indicate parent-to-child 1:N relations; audit actor/entity and archived production actor are logical identifiers, not declared foreign keys. Snapshot materialId is intentionally independent of the live material table. Invitation email has no FK to User.

## Data dictionary (exact Prisma model fields)
### User

```prisma
model User {
  id Int @id @default(autoincrement())
  name String @db.VarChar(120)
  email String @unique @db.VarChar(190)
  passwordHash String
  googleSub String? @unique @db.VarChar(190)
  role Role
  outlet Int?
  tokenVersion Int @default(0)
  isActive Boolean @default(true)
  lastLoginAt DateTime?
  deactivatedAt DateTime?
  createdAt DateTime @default(now())
  resets PasswordReset[]
  orders Order[]
  notifications Notification[]
}
```

### PasswordReset

```prisma
model PasswordReset {
  id Int @id @default(autoincrement())
  tokenHash String @unique @db.Char(64)
  userId Int
  expiresAt DateTime
  usedAt DateTime?
  user User @relation(fields:[userId],references:[id],onDelete:Cascade)
}
```

### Material

```prisma
model Material {
  id Int @id @default(autoincrement())
  name String @unique @db.VarChar(120)
  price Decimal @db.Decimal(12,2)
  unit MaterialUnit
  ingredients Ingredient[]
}
```

### Recipe

```prisma
model Recipe {
  id Int @id @default(autoincrement())
  name String @unique @db.VarChar(120)
  ingredients Ingredient[]
  orderItems OrderItem[]
  production Production[]
}
```

### Ingredient

```prisma
model Ingredient {
  id Int @id @default(autoincrement())
  recipeId Int
  materialId Int
  quantity Decimal @db.Decimal(14,4)
  unit IngredientUnit
  recipe Recipe @relation(fields:[recipeId],references:[id],onDelete:Cascade)
  material Material @relation(fields:[materialId],references:[id],onDelete:Restrict)
  @@unique([recipeId,materialId])
}
```

### Order

```prisma
model Order {
  id Int @id @default(autoincrement())
  outlet Int
  date DateTime @db.Date
  status OrderStatus @default(PENDING)
  userId Int
  user User @relation(fields:[userId],references:[id])
  items OrderItem[]
  notifications Notification[]
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  @@unique([outlet,date])
}
```

### OrderItem

```prisma
model OrderItem {
  id Int @id @default(autoincrement())
  orderId Int
  recipeId Int
  quantity Int
  snapshotName String @db.VarChar(120)
  snapshotCapturedAt DateTime
  snapshotSource RecipeSnapshotSource
  ingredientSnapshots OrderIngredientSnapshot[]
  order Order @relation(fields:[orderId],references:[id],onDelete:Cascade)
  recipe Recipe @relation(fields:[recipeId],references:[id],onDelete:Restrict)
  @@unique([orderId,recipeId])
}
```

### OrderIngredientSnapshot

```prisma
model OrderIngredientSnapshot {
  id Int @id @default(autoincrement())
  orderItemId Int
  materialId Int
  materialName String @db.VarChar(120)
  quantityPerUnit Decimal @db.Decimal(14,4)
  ingredientUnit IngredientUnit
  materialUnit MaterialUnit
  materialPrice Decimal @db.Decimal(12,2)
  orderItem OrderItem @relation(fields:[orderItemId],references:[id],onDelete:Cascade)
  @@unique([orderItemId,materialId])
}
```

### Production

```prisma
model Production {
  id Int @id @default(autoincrement())
  recipeId Int
  date DateTime @db.Date
  outlet Int
  produced Int
  wasted Int
  reason String? @db.VarChar(120)
  unitCost Decimal @db.Decimal(12,2)
  recipe Recipe @relation(fields:[recipeId],references:[id],onDelete:Restrict)
  // A nullable uniqueness slot allows archived rows and one active row per product/date/outlet.
  activeSlot Int? @default(1)
  deletedAt DateTime?
  deletedBy Int?
  deletionReason String? @db.VarChar(240)
  @@unique([recipeId,date,outlet,activeSlot])
  @@index([date])
}
```

### Invitation

```prisma
model Invitation {
  id Int @id @default(autoincrement())
  email String @unique @db.VarChar(190)
  outlet Int
  tokenHash String @unique @db.Char(64)
  createdAt DateTime @default(now())
  expiresAt DateTime
  usedAt DateTime?
  revokedAt DateTime?
}
```

### AuditLog

```prisma
model AuditLog {
  id Int @id @default(autoincrement())
  actorId Int
  actorName String @db.VarChar(120)
  action String @db.VarChar(40)
  entity String @db.VarChar(40)
  entityId Int
  details Json
  createdAt DateTime @default(now())
  @@index([entity, entityId])
  @@index([createdAt])
}
```

### Notification

```prisma
model Notification {
  id Int @id @default(autoincrement())
  recipientId Int
  orderId Int
  outlet Int
  status OrderStatus
  createdAt DateTime @default(now())
  readAt DateTime?
  recipient User @relation(fields: [recipientId], references: [id], onDelete: Restrict)
  order Order @relation(fields: [orderId], references: [id], onDelete: Restrict)
  @@unique([recipientId, orderId, status])
  @@index([recipientId, readAt])
}
```

## Migration history
1. `20261205000000_initial`: original eight models.
2. `20261206000000_user_management`: account fields and invitations.
3. `20261206010000_audit_soft_delete`: AuditLog and active-slot archive scheme.
4. `20261206020000_order_recipe_snapshots`: immutable order ingredient records, legacy backfill.
5. `20261206030000_persistent_notifications`: per-recipient history.

## Diagram guide
- [Use cases](diagrams/03-use-cases.svg): administrator and clerk responsibilities.
- [Domain class view](diagrams/04-domain-classes.svg): conceptual UML-style responsibilities; asterisks indicate service behavior, not methods declared on Prisma models.
- [Order activity](diagrams/05-order-activity.svg), [production activity](diagrams/06-production-activity.svg): validation and transitions.
- [Authentication sequence](diagrams/07-authentication-sequence.svg), [order/notification sequence](diagrams/08-order-notification-sequence.svg), [production sequence](diagrams/09-production-sequence.svg): principal success paths; error alternatives are covered by API and requirements documents.

Editable diagram sources are `.dot` (Graphviz) or `.mmd` (Mermaid). The ERD includes declared relational links, not inferred foreign keys. No database data is reproduced.
