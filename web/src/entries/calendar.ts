import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { CalendarComponent, CalendarMeta } from '@/components/calendar/Calendar'

export { CalendarComponent, CalendarMeta }
ComponentRegistry.register(new CalendarMeta())
