import { useSessie } from '../../sessie'
import { STANDAARD_SJABLOON, type IopSjabloon } from '../../data/iop'

/** Wie templates maakt, wijzigt en verwijdert */
export function useSjabloonRecht() {
  const s = useSessie()
  const maken = s.heeftErgens('iop', 'A') || s.heeftErgens('iop', 'W')
  return {
    maken,
    beheren: (x: Pick<IopSjabloon, 'id' | 'door'>) => x.id !== STANDAARD_SJABLOON.id && ((maken && x.door === s.email) || s.heeftErgens('iop', 'V')),
  }
}
