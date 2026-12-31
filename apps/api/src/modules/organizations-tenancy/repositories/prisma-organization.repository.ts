import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  MembershipStatusDto,
  OrganizationVerificationStatusDto,
  OrgRoleDto,
} from '@sentinel/contracts';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import {
  DuplicateSlugError,
  LastOwnerAdminError,
  OrganizationMembershipRecord,
  OrganizationRecord,
  OrganizationRepository,
} from './organization.repository';

@Injectable()
export class PrismaOrganizationRepository implements OrganizationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createOrganizationWithOwner(input: {
    name: string;
    slug: string;
    domain: string;
    ownerUserId: string;
  }): Promise<{ organization: OrganizationRecord; membership: OrganizationMembershipRecord }> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const organization = await tx.organization.create({
          data: {
            name: input.name,
            slug: input.slug,
            domain: input.domain,
            verificationStatus: 'PENDING_VERIFICATION',
          },
        });
        const membership = await tx.organizationMembership.create({
          data: {
            organizationId: organization.id,
            userId: input.ownerUserId,
            role: 'owner_admin',
            status: 'ACTIVE',
          },
        });
        return { organization, membership };
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new DuplicateSlugError();
      }
      throw error;
    }
  }

  async listOrganizationsForUser(
    userId: string,
  ): Promise<Array<{ organization: OrganizationRecord; membership: OrganizationMembershipRecord }>> {
    const memberships = await this.prisma.organizationMembership.findMany({
      where: { userId, status: 'ACTIVE' },
      include: { organization: true },
      orderBy: { createdAt: 'asc' },
    });
    return memberships.map(({ organization, ...membership }) => ({
      organization,
      membership,
    }));
  }

  findOrganizationById(organizationId: string): Promise<OrganizationRecord | null> {
    return this.prisma.organization.findUnique({ where: { id: organizationId } });
  }

  async updateOrganization(input: {
    organizationId: string;
    name?: string;
    domain?: string;
    now: Date;
  }): Promise<OrganizationRecord | null> {
    try {
      return await this.prisma.organization.update({
        where: { id: input.organizationId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.domain !== undefined ? { domain: input.domain } : {}),
          updatedAt: input.now,
        },
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return null;
      }
      throw error;
    }
  }

  async submitVerificationProof(input: {
    organizationId: string;
    verificationContactEmail: string;
    verificationProofNote: string;
    now: Date;
  }): Promise<OrganizationRecord | null> {
    try {
      return await this.prisma.organization.update({
        where: { id: input.organizationId },
        data: {
          verificationContactEmail: input.verificationContactEmail,
          verificationProofNote: input.verificationProofNote,
          updatedAt: input.now,
        },
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return null;
      }
      throw error;
    }
  }

  listOrganizationsByStatus(
    status?: OrganizationVerificationStatusDto,
    limit = 50,
  ): Promise<OrganizationRecord[]> {
    return this.prisma.organization.findMany({
      where: status ? { verificationStatus: status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  applyVerificationDecision(input: {
    organizationId: string;
    status: OrganizationVerificationStatusDto;
    reviewerUserId: string;
    reason: string;
    now: Date;
  }): Promise<{
    previousStatus: OrganizationVerificationStatusDto;
    organization: OrganizationRecord;
  } | null> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.organization.findUnique({
        where: { id: input.organizationId },
      });
      if (!existing) {
        return null;
      }
      try {
        const organization = await tx.organization.update({
          where: { id: input.organizationId },
          data: {
            verificationStatus: input.status,
            verifiedAt: input.status === 'VERIFIED' ? input.now : null,
            verifiedByUserId: input.reviewerUserId,
            verificationDecisionReason: input.reason,
            updatedAt: input.now,
          },
        });
        return {
          previousStatus: existing.verificationStatus,
          organization,
        };
      } catch (error: unknown) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
          return null;
        }
        throw error;
      }
    });
  }

  findMembership(
    organizationId: string,
    userId: string,
  ): Promise<OrganizationMembershipRecord | null> {
    return this.prisma.organizationMembership.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
  }

  async findMembershipWithOrganization(
    organizationId: string,
    userId: string,
  ): Promise<{ organization: OrganizationRecord; membership: OrganizationMembershipRecord } | null> {
    const row = await this.prisma.organizationMembership.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
      include: { organization: true },
    });
    if (!row) {
      return null;
    }
    const { organization, ...membership } = row;
    return { organization, membership };
  }

  findMembershipByIdInOrg(
    organizationId: string,
    membershipId: string,
  ): Promise<OrganizationMembershipRecord | null> {
    return this.prisma.organizationMembership.findFirst({
      where: { id: membershipId, organizationId },
    });
  }

  listMemberships(organizationId: string): Promise<OrganizationMembershipRecord[]> {
    return this.prisma.organizationMembership.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'asc' },
    });
  }

  upsertMembership(input: {
    organizationId: string;
    userId: string;
    role: OrgRoleDto;
    now: Date;
  }): Promise<OrganizationMembershipRecord> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.organizationMembership.findUnique({
        where: {
          organizationId_userId: {
            organizationId: input.organizationId,
            userId: input.userId,
          },
        },
      });

      if (existing) {
        if (
          existing.status === 'ACTIVE' &&
          existing.role === 'owner_admin' &&
          input.role !== 'owner_admin'
        ) {
          const otherOwners = await tx.organizationMembership.count({
            where: {
              organizationId: input.organizationId,
              role: 'owner_admin',
              status: 'ACTIVE',
              id: { not: existing.id },
            },
          });
          if (otherOwners < 1) {
            throw new LastOwnerAdminError();
          }
        }

        return tx.organizationMembership.update({
          where: { id: existing.id },
          data: {
            role: input.role,
            status: 'ACTIVE',
            updatedAt: input.now,
          },
        });
      }

      return tx.organizationMembership.create({
        data: {
          organizationId: input.organizationId,
          userId: input.userId,
          role: input.role,
          status: 'ACTIVE',
        },
      });
    });
  }

  updateMembershipSafely(input: {
    organizationId: string;
    membershipId: string;
    role?: OrgRoleDto;
    status?: MembershipStatusDto;
    now: Date;
  }): Promise<OrganizationMembershipRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.organizationMembership.findFirst({
        where: { id: input.membershipId, organizationId: input.organizationId },
      });
      if (!target) {
        return null;
      }

      const nextRole = input.role ?? target.role;
      const nextStatus = input.status ?? target.status;

      const removesOwnerAdmin =
        target.status === 'ACTIVE' &&
        target.role === 'owner_admin' &&
        (nextRole !== 'owner_admin' || nextStatus !== 'ACTIVE');

      if (removesOwnerAdmin) {
        const otherOwners = await tx.organizationMembership.count({
          where: {
            organizationId: input.organizationId,
            role: 'owner_admin',
            status: 'ACTIVE',
            id: { not: target.id },
          },
        });
        if (otherOwners < 1) {
          throw new LastOwnerAdminError();
        }
      }

      return tx.organizationMembership.update({
        where: { id: target.id },
        data: {
          role: nextRole,
          status: nextStatus,
          updatedAt: input.now,
        },
      });
    });
  }
}
