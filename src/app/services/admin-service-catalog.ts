import { Prisma, ServiceCategory } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { AdminError } from "./admin-errors";

const serviceFields = {
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().min(2).max(20_000),
  category: z.nativeEnum(ServiceCategory),
  pointsCost: z.string().regex(/^(0|[1-9]\d{0,14})$/),
  isActive: z.boolean(),
};

const createServiceSchema = z.object(serviceFields);
const updateServiceSchema = z
  .object({
    name: serviceFields.name.optional(),
    slug: serviceFields.slug.optional(),
    description: serviceFields.description.optional(),
    category: serviceFields.category.optional(),
    pointsCost: serviceFields.pointsCost.optional(),
    isActive: serviceFields.isActive.optional(),
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: "Provide at least one service field to update.",
  });

type AdminActor = { id: string; ipAddress: string };

function serviceResponse(service: {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: ServiceCategory;
  pointsCost: bigint;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count?: { usages: number };
}) {
  return {
    id: service.id,
    name: service.name,
    slug: service.slug,
    description: service.description,
    category: service.category,
    pointsCost: service.pointsCost.toString(),
    isActive: service.isActive,
    createdAt: service.createdAt,
    updatedAt: service.updatedAt,
    usages: service._count?.usages ?? 0,
  };
}

export async function listAdminServices() {
  const services = await prisma.service.findMany({
    include: { _count: { select: { usages: true } } },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });
  return services.map(serviceResponse);
}

export async function saveAdminService(
  input: unknown,
  serviceId: string | undefined,
  actor: AdminActor,
) {
  return prisma.$transaction(async (tx) => {
    let service;
    if (serviceId) {
      const parsed = updateServiceSchema.safeParse(input);
      if (!parsed.success) {
        throw new AdminError(400, "Enter valid service details.", "BAD_REQUEST");
      }
      const data: Prisma.ServiceUpdateInput = {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.slug !== undefined ? { slug: parsed.data.slug } : {}),
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description }
          : {}),
        ...(parsed.data.category !== undefined
          ? { category: parsed.data.category }
          : {}),
        ...(parsed.data.pointsCost !== undefined
          ? { pointsCost: BigInt(parsed.data.pointsCost) }
          : {}),
        ...(parsed.data.isActive !== undefined
          ? { isActive: parsed.data.isActive }
          : {}),
      };
      service = await tx.service.update({ where: { id: serviceId }, data });
    } else {
      const parsed = createServiceSchema.safeParse(input);
      if (!parsed.success) {
        throw new AdminError(400, "Enter valid service details.", "BAD_REQUEST");
      }
      const data: Prisma.ServiceCreateInput = {
        name: parsed.data.name,
        slug: parsed.data.slug,
        description: parsed.data.description,
        category: parsed.data.category,
        pointsCost: BigInt(parsed.data.pointsCost),
        isActive: parsed.data.isActive,
      };
      service = await tx.service.create({ data });
    }
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: serviceId ? "SERVICE_UPDATED" : "SERVICE_CREATED",
        entityType: "Service",
        entityId: service.id,
        ipAddress: actor.ipAddress,
        details: {
          name: service.name,
          slug: service.slug,
          category: service.category,
          pointsCost: service.pointsCost.toString(),
          isActive: service.isActive,
        },
      },
    });
    return serviceResponse({ ...service, _count: undefined });
  });
}

export async function updateAdminService(
  serviceId: string,
  input: unknown,
  actor: AdminActor,
) {
  if (!z.string().uuid().safeParse(serviceId).success) {
    throw new AdminError(404, "Service not found.", "NOT_FOUND");
  }
  try {
    return await saveAdminService(input, serviceId, actor);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new AdminError(404, "Service not found.", "NOT_FOUND");
    }
    throw error;
  }
}
