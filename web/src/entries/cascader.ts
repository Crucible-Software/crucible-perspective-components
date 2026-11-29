import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { CascaderComponent, CascaderMeta } from '@/components/cascader/Cascader'

export { CascaderComponent, CascaderMeta }
ComponentRegistry.register(new CascaderMeta())
