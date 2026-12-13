import { useSessie } from '../sessie'

/** Wie stafleden mag toevoegen: de clubadministratie of de beheerder (zoals in Administration Center → Gebruikers) */
export function useMagStafToevoegen() {
  const s = useSessie()
  return s.heeft('admin', 'W') || s.heeft('clubadministratie', 'W')
}
