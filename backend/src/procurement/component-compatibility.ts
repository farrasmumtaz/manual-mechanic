import type { Prisma } from '../generated/prisma/client';

type ComponentIdentity = {
  id: string;
  installed_part_number: string | null;
  identity_status: string;
  pump: { is_demo: boolean };
};

export function eligibleCompatibility(component: ComponentIdentity): Prisma.ComponentPartCompatibilityWhereInput {
  const scope = { component_id: component.id };
  if (component.pump.is_demo && component.identity_status === 'simulated') {
    return { ...scope, verification_status: 'simulated' };
  }
  if (!component.installed_part_number?.trim() || component.identity_status !== 'verified') {
    return { ...scope, id: { in: [] } };
  }
  return {
    ...scope, installed_part_number: component.installed_part_number,
    approved: true, verification_status: 'verified',
    reviewed_by: { not: null }, reviewed_at: { not: null },
  };
}
