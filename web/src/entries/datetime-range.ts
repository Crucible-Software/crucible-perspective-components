import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import {
  DateTimeRangePickerComponent,
  DateTimeRangePickerMeta,
} from '@/components/datetime-range/DateTimeRangePicker'

export { DateTimeRangePickerComponent, DateTimeRangePickerMeta }
ComponentRegistry.register(new DateTimeRangePickerMeta())
