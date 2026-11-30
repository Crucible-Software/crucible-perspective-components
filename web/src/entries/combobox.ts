import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { ComboboxComponent, ComboboxMeta } from '@/components/combobox/Combobox'

export { ComboboxComponent, ComboboxMeta }
ComponentRegistry.register(new ComboboxMeta())
