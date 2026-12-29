import { prisma } from '../lib/prisma';

export async function findUserInOrg(userId: string, orgId?: string): Promise<boolean> {
    try {
        const result = await prisma.organizationMember.findFirst({
            where: {
                userId,
                ...(orgId ? { orgId } : {}),
            },
            select: {
                userId: true,
            },
        });

        return Boolean(result);
    } catch (error) {
        console.error('ERROR in findUserInOrg:', error);
        return false;
    }
}
