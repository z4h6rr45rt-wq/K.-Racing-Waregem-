import { useSessie } from '../../sessie'
import { isAppSjabloon, type IopSjabloon } from '../../data/iop'

/** Wie templates maakt, wijzigt en verwijdert */
export function useSjabloonRecht() {
  const s = useSessie()
  const maken = s.heeftErgens('iop', 'A') || s.heeftErgens('iop', 'W')
  return {
    maken,
    beheren: (x: Pick<IopSjabloon, 'id' | 'door'>) => !isAppSjabloon(x.id) && ((maken && x.door === s.email) || s.heeftErgens('iop', 'V')),
  }
}
