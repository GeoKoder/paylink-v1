import { PrismaClient } from "@prisma/client";

// One shared client for every route and service.
export const prisma = new PrismaClient();
