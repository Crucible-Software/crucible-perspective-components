import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import { EditorState, Extension } from '@codemirror/state'
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers as cmLineNumbers,
  placeholder as cmPlaceholder,
} from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import {
  bracketMatching,
  defaultHighlightStyle,
  foldGutter,
  syntaxHighlighting,
} from '@codemirror/language'
import { json as cmJson } from '@codemirror/lang-json'
import { python as cmPython } from '@codemirror/lang-python'
import { sql as cmSql } from '@codemirror/lang-sql'
import { javascript as cmJavascript } from '@codemirror/lang-javascript'
import { oneDark } from '@codemirror/theme-one-dark'
import { Check, Copy, Sparkles } from 'lucide-react'
import '@/shared/theme.css'
import './code-editor.css'
import { usePerspectiveThemeMode } from '@/shared/perspectiveTheme'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const CODE_EDITOR_COMPONENT_TYPE = 'crucible.ui.code-editor'

export type CodeLanguage = 'json' | 'python' | 'sql' | 'javascript' | 'text'

export interface CodeEditorProps {
  value: string
  language: CodeLanguage
  theme: 'auto' | 'light' | 'dark'
  readOnly: boolean
  lineNumbers: boolean
  lineWrapping: boolean
  showToolbar: boolean
  placeholder: string
}

function validateValue(language: CodeLanguage, value: string): { valid: boolean; error: string } {
  if (language !== 'json') return { valid: true, error: '' }
  const trimmed = value.trim()
  if (!trimmed) return { valid: true, error: '' }
  try {
    JSON.parse(trimmed)
    return { valid: true, error: '' }
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Invalid JSON',
    }
  }
}

function languageExtension(language: CodeLanguage): Extension[] {
  switch (language) {
    case 'json':
      return [cmJson()]
    case 'python':
      return [cmPython()]
    case 'sql':
      return [cmSql()]
    case 'javascript':
      return [cmJavascript()]
    default:
      return []
  }
}

export function CodeEditorComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<CodeEditorProps>) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const hostRef = useRef<HTMLDivElement | null>(null)
  const viewRef = useRef<EditorView | null>(null)
  const latestValueRef = useRef<string>(props.value ?? '')
  const [value, setValue] = useState<string>(props.value ?? '')
  const [copied, setCopied] = useState(false)

  const language: CodeLanguage = (props.language || 'json') as CodeLanguage
  const resolvedTheme = usePerspectiveThemeMode(props.theme || 'auto', rootRef)
  const isDark = resolvedTheme === 'dark'

  const validation = useMemo(() => validateValue(language, value), [language, value])

  const commitChange = useCallback(
    (nextValue: string, writeStore = true) => {
      latestValueRef.current = nextValue
      setValue(nextValue)
      const check = validateValue(language, nextValue)
      if (writeStore) {
        store?.props.write('value', nextValue)
      }
      componentEvents.fireComponentEvent('onChange', {
        value: nextValue,
        valid: check.valid,
        error: check.error,
      })
    },
    [componentEvents, language, store],
  )

  const applyValueToView = useCallback((nextValue: string) => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (current === nextValue) return
    view.dispatch({
      changes: { from: 0, to: current.length, insert: nextValue },
    })
  }, [])

  const formatCode = useCallback((): string => {
    const current = viewRef.current?.state.doc.toString() ?? latestValueRef.current
    if (language !== 'json') return current
    try {
      const formatted = JSON.stringify(JSON.parse(current), null, 2)
      applyValueToView(formatted)
      commitChange(formatted, true)
      return formatted
    } catch {
      return current
    }
  }, [applyValueToView, commitChange, language])

  const copyCode = useCallback(() => {
    const current = viewRef.current?.state.doc.toString() ?? latestValueRef.current
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(current).catch(() => {})
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }, [])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const extensions: Extension[] = [
      history(),
      bracketMatching(),
      syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
      highlightActiveLine(),
      keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
      ...languageExtension(language),
      EditorView.editable.of(!props.readOnly),
      EditorState.readOnly.of(Boolean(props.readOnly)),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          const next = update.state.doc.toString()
          if (next !== latestValueRef.current) {
            commitChange(next, true)
          }
        }
      }),
      EditorView.domEventHandlers({
        blur: (_event, view) => {
          const current = view.state.doc.toString()
          const check = validateValue(language, current)
          componentEvents.fireComponentEvent('onBlur', {
            value: current,
            valid: check.valid,
          })
          return false
        },
      }),
    ]

    if (props.lineNumbers !== false) {
      extensions.push(cmLineNumbers(), highlightActiveLineGutter(), foldGutter())
    }
    if (props.lineWrapping) {
      extensions.push(EditorView.lineWrapping)
    }
    if (props.placeholder) {
      extensions.push(cmPlaceholder(props.placeholder))
    }
    if (isDark) {
      extensions.push(oneDark)
    }

    const state = EditorState.create({
      doc: latestValueRef.current,
      extensions,
    })

    const view = new EditorView({
      state,
      parent: host,
    })
    viewRef.current = view

    return () => {
      view.destroy()
      viewRef.current = null
    }
  }, [
    componentEvents,
    commitChange,
    isDark,
    language,
    props.lineNumbers,
    props.lineWrapping,
    props.placeholder,
    props.readOnly,
  ])

  useEffect(() => {
    const incoming = props.value ?? ''
    if (incoming !== latestValueRef.current) {
      latestValueRef.current = incoming
      setValue(incoming)
      applyValueToView(incoming)
    }
  }, [applyValueToView, props.value])

  useCrucibleBridge(store, () => ({
    getValue: () => viewRef.current?.state.doc.toString() ?? latestValueRef.current,
    setValue: (args: Record<string, unknown>) => {
      const next = String(args.value ?? '')
      applyValueToView(next)
      commitChange(next, true)
      return next
    },
    format: () => formatCode(),
  }))

  return (
    <div
      ref={rootRef}
      {...emit({ classes: ['crucible-root', 'crucible-code-editor'] })}
      data-testid="crucible-code-editor"
      data-language={language}
    >
      {props.showToolbar !== false && (
        <div className="crucible-code-toolbar">
          <div className="crucible-code-meta">
            <span className="crucible-code-lang">{language}</span>
            {language === 'json' && (
              <span
                className={`crucible-code-status ${
                  validation.valid ? 'crucible-code-status-valid' : 'crucible-code-status-invalid'
                }`}
                data-testid="crucible-code-json-status"
              >
                {validation.valid ? 'Valid JSON' : 'Invalid JSON'}
              </span>
            )}
          </div>
          <div className="crucible-code-actions">
            {language === 'json' && !props.readOnly && (
              <button
                type="button"
                className="crucible-btn"
                onClick={formatCode}
                disabled={!validation.valid}
                data-testid="crucible-code-format-btn"
              >
                <Sparkles size={13} />
                Format
              </button>
            )}
            <button
              type="button"
              className="crucible-btn"
              onClick={copyCode}
              data-testid="crucible-code-copy-btn"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}

      <div ref={hostRef} className="crucible-code-host" />

      {!validation.valid && validation.error && (
        <div className="crucible-code-error-bar" role="alert">
          {validation.error}
        </div>
      )}
    </div>
  )
}

export class CodeEditorMeta implements ComponentMeta {
  getComponentType(): string {
    return CODE_EDITOR_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return CodeEditorComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 520, height: 280 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): CodeEditorProps {
    return {
      value: tree.readString('value', '{\n  "batchSize": 1200,\n  "targetTempF": 150.0\n}'),
      language: (tree.readString('language', 'json') as CodeLanguage) ?? 'json',
      theme: (tree.readString('theme', 'auto') as 'auto' | 'light' | 'dark') ?? 'auto',
      readOnly: tree.readBoolean('readOnly', false),
      lineNumbers: tree.readBoolean('lineNumbers', true),
      lineWrapping: tree.readBoolean('lineWrapping', false),
      showToolbar: tree.readBoolean('showToolbar', true),
      placeholder: tree.readString('placeholder', 'Enter code or JSON...'),
    }
  }
}
