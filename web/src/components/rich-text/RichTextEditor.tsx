import React, { useEffect, useRef } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import Table from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import {
  Bold,
  CheckSquare,
  Code,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Redo2,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react'
import '@/shared/theme.css'
import './rich-text.css'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const RICH_TEXT_COMPONENT_TYPE = 'crucible.ui.rich-text-editor'

export interface RichTextEditorProps {
  content: string
  placeholder: string
  readOnly: boolean
  showToolbar: boolean
  maxLength: number | null
}

export function RichTextEditorComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<RichTextEditorProps>) {
  const lastEmittedHtml = useRef<string>(props.content ?? '')

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: props.placeholder || 'Enter operator notes...' }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: props.content || '',
    editable: !props.readOnly,
    onUpdate: ({ editor: ed }) => {
      const text = ed.getText()
      if (props.maxLength !== null && text.length > props.maxLength) {
        return
      }
      const html = ed.getHTML()
      lastEmittedHtml.current = html
      store?.props.write('content', html)
      componentEvents.fireComponentEvent('onChange', {
        html,
        text,
        characterCount: text.length,
      })
    },
    onBlur: ({ editor: ed }) => {
      const text = ed.getText()
      componentEvents.fireComponentEvent('onBlur', {
        html: ed.getHTML(),
        text,
        characterCount: text.length,
      })
    },
  })

  useEffect(() => {
    if (!editor) return
    editor.setEditable(!props.readOnly)
  }, [editor, props.readOnly])

  useEffect(() => {
    if (!editor) return
    if (props.content !== lastEmittedHtml.current && props.content !== editor.getHTML()) {
      lastEmittedHtml.current = props.content
      editor.commands.setContent(props.content || '', false)
    }
  }, [editor, props.content])

  useCrucibleBridge(store, () => ({
    editor,
    getHTML: () => editor?.getHTML() ?? '',
    getText: () => editor?.getText() ?? '',
    setContent: (a: { html?: string } = {}) => {
      editor?.commands.setContent(a.html ?? '', true)
    },
    clear: () => {
      editor?.commands.clearContent(true)
    },
  }))

  const charCount = editor?.getText().length ?? 0

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-rte'] })} data-testid="crucible-rte">
      {props.showToolbar && !props.readOnly && editor && (
        <div className="crucible-rte-toolbar" role="toolbar" aria-label="Formatting toolbar">
          <button
            type="button"
            className={`crucible-btn crucible-btn-icon crucible-rte-tool ${editor.isActive('bold') ? 'active' : ''}`}
            aria-label="Bold"
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            className={`crucible-btn crucible-btn-icon crucible-rte-tool ${editor.isActive('italic') ? 'active' : ''}`}
            aria-label="Italic"
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <Italic size={14} />
          </button>
          <button
            type="button"
            className={`crucible-btn crucible-btn-icon crucible-rte-tool ${editor.isActive('underline') ? 'active' : ''}`}
            aria-label="Underline"
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon size={14} />
          </button>
          <button
            type="button"
            className={`crucible-btn crucible-btn-icon crucible-rte-tool ${editor.isActive('heading', { level: 2 }) ? 'active' : ''}`}
            aria-label="Heading"
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          >
            <Heading2 size={14} />
          </button>
          <span className="crucible-rte-sep" />
          <button
            type="button"
            className={`crucible-btn crucible-btn-icon crucible-rte-tool ${editor.isActive('bulletList') ? 'active' : ''}`}
            aria-label="Bullet list"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <List size={14} />
          </button>
          <button
            type="button"
            className={`crucible-btn crucible-btn-icon crucible-rte-tool ${editor.isActive('orderedList') ? 'active' : ''}`}
            aria-label="Ordered list"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered size={14} />
          </button>
          <button
            type="button"
            className={`crucible-btn crucible-btn-icon crucible-rte-tool ${editor.isActive('taskList') ? 'active' : ''}`}
            aria-label="Task list"
            onClick={() => editor.chain().focus().toggleTaskList().run()}
          >
            <CheckSquare size={14} />
          </button>
          <button
            type="button"
            className={`crucible-btn crucible-btn-icon crucible-rte-tool ${editor.isActive('codeBlock') ? 'active' : ''}`}
            aria-label="Code block"
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          >
            <Code size={14} />
          </button>
          <button
            type="button"
            className="crucible-btn crucible-btn-icon crucible-rte-tool"
            aria-label="Insert table"
            onClick={() =>
              editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
            }
          >
            <TableIcon size={14} />
          </button>
          <span className="crucible-rte-sep" />
          <button
            type="button"
            className="crucible-btn crucible-btn-icon"
            aria-label="Undo"
            disabled={!editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            className="crucible-btn crucible-btn-icon"
            aria-label="Redo"
            disabled={!editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
          >
            <Redo2 size={14} />
          </button>
        </div>
      )}

      <div className="crucible-rte-content">
        <EditorContent editor={editor} />
      </div>

      {props.maxLength !== null && (
        <div className="crucible-rte-footer">
          {charCount} / {props.maxLength}
        </div>
      )}
    </div>
  )
}

export class RichTextEditorMeta implements ComponentMeta {
  getComponentType(): string {
    return RICH_TEXT_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return RichTextEditorComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 520, height: 260 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): RichTextEditorProps {
    const maxRaw = tree.read('maxLength', null)
    return {
      content: tree.readString('content', '<p></p>'),
      placeholder: tree.readString('placeholder', 'Enter operator notes...'),
      readOnly: tree.readBoolean('readOnly', false),
      showToolbar: tree.readBoolean('showToolbar', true),
      maxLength: typeof maxRaw === 'number' ? maxRaw : null,
    }
  }
}
