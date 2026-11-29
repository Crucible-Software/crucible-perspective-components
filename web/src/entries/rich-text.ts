import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import {
  RichTextEditorComponent,
  RichTextEditorMeta,
} from '@/components/rich-text/RichTextEditor'

export { RichTextEditorComponent, RichTextEditorMeta }
ComponentRegistry.register(new RichTextEditorMeta())
