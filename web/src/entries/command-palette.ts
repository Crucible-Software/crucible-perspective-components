import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import {
  CommandPaletteComponent,
  CommandPaletteMeta,
} from '@/components/command-palette/CommandPalette'

export { CommandPaletteComponent, CommandPaletteMeta }
ComponentRegistry.register(new CommandPaletteMeta())
