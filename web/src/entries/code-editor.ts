import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { CodeEditorComponent, CodeEditorMeta } from '@/components/code-editor/CodeEditor'

export { CodeEditorComponent, CodeEditorMeta }
ComponentRegistry.register(new CodeEditorMeta())
