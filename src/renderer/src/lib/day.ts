// Today's date in your time zone, as YYYY-MM-DD.
import { dayOf } from '@shared/character'

export const today = (): string => dayOf(new Date())
