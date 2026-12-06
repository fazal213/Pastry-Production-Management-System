import type { Express, Request } from "express";
import { z } from "zod";
import type { Prisma } from "../generated/prisma/client";
import { db } from "./db";
import type { OrderStatus } from "./order-status";

type Viewer = { id: number; role: string; outlet: number | null };

// Use the same transaction as the order and its audit entry. A failed order
// or rejected transition never leaves a successful notification behind.
export async function notifyOrder(
    tx: Prisma.TransactionClient,
    event: { id: number; outlet: number; status: OrderStatus }
) {
    const recipients = await tx.user.findMany({
        where: event.status === "PENDING"
            ? { isActive: true, role: "ADMIN" }
            : { isActive: true, role: "CLERK", outlet: event.outlet },
        select: { id: true }
    });
    if (!recipients.length) return;
    await tx.notification.createMany({
        data: recipients.map(recipient => ({
            recipientId: recipient.id, orderId: event.id,
            outlet: event.outlet, status: event.status
        }))
    });
}

// Check both the recipient identity and current role/outlet. Reassigned clerks
// cannot read notifications for their former outlet, even using a guessed ID.
function scope(viewer: Viewer): Prisma.NotificationWhereInput {
    if (viewer.role === "ADMIN") return { recipientId: viewer.id, status: "PENDING" };
    if (viewer.role === "CLERK" && (viewer.outlet === 1 || viewer.outlet === 2)) {
        return { recipientId: viewer.id, outlet: viewer.outlet, status: { not: "PENDING" } };
    }
    return { recipientId: -1 };
}

// Register only AFTER the existing authenticated /api middleware.
export function registerNotificationRoutes(app: Express, getUser: (req: Request) => Viewer) {
    app.get("/api/notifications", async (req, res) => {
        const viewer = getUser(req);
        const { before } = z.object({
            before: z.coerce.number().int().positive().optional()
        }).parse(req.query);
        const where = scope(viewer);
        const [rows, unread] = await db.$transaction([
            db.notification.findMany({
                where: { ...where, ...(before ? { id: { lt: before } } : {}) },
                orderBy: { id: "desc" }, take: 31
            }),
            db.notification.count({ where: { ...where, readAt: null } })
        ]);
        const page = rows.slice(0, 30);
        res.set("Cache-Control", "no-store").json({
            rows: page.map(n => ({
                id: n.id, orderId: n.orderId, status: n.status,
                createdAt: n.createdAt, readAt: n.readAt,
                label: n.status === "PENDING"
                    ? `Received an order from Outlet ${n.outlet} (#${n.orderId})`
                    : `Order #${n.orderId} has been ${n.status.toLowerCase()}`,
                path: viewer.role === "ADMIN" ? "/admin/orders" : "/clerk/orders"
            })),
            unread, next: rows.length > 30 ? page[29].id : null
        });
    });

    app.post("/api/notifications/read", async (req, res) => {
        const { ids } = z.object({
            ids: z.array(z.number().int().positive()).min(1).max(30)
        }).parse(req.body);
        const where = scope(getUser(req));
        // No arbitrary recipient can be supplied; inaccessible IDs do nothing.
        await db.notification.updateMany({
            where: { ...where, id: { in: ids }, readAt: null },
            data: { readAt: new Date() }
        });
        res.set("Cache-Control", "no-store").json({ ok: true });
    });
}
