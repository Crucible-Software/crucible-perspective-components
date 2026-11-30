import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { DataGridComponent, DataGridMeta } from '@/components/data-grid/DataGrid'

export { DataGridComponent, DataGridMeta }
ComponentRegistry.register(new DataGridMeta())
