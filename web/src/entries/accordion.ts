import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { AccordionComponent, AccordionMeta } from '@/components/accordion/Accordion'

export { AccordionComponent, AccordionMeta }
ComponentRegistry.register(new AccordionMeta())
