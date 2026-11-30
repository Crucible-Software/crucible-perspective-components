import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import { FileText, Trash2, UploadCloud, X } from 'lucide-react'
import '@/shared/theme.css'
import './file-dropzone.css'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const FILE_DROPZONE_COMPONENT_TYPE = 'crucible.ui.file-dropzone'

export type FileReadMode = 'base64' | 'text' | 'metadata'

export interface FileDropzoneProps {
  accept: string
  multiple: boolean
  maxFiles: number
  maxFileSizeMb: number
  readAs: FileReadMode
  disabled: boolean
  title: string
  subtitle: string
}

export interface DropzoneFileEntry {
  id: string
  name: string
  size: number
  type: string
  lastModified: number
  content?: string
  previewUrl?: string
}

export interface RejectedFileEntry {
  name: string
  reason: string
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function matchesAccept(file: File, accept: string): boolean {
  const tokens = accept
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
  if (tokens.length === 0) return true
  const fileName = file.name.toLowerCase()
  const mimeType = (file.type || '').toLowerCase()
  return tokens.some((token) => {
    if (token.startsWith('.')) return fileName.endsWith(token)
    if (token.endsWith('/*')) return mimeType.startsWith(token.slice(0, -1))
    return mimeType === token
  })
}

function readFileContent(file: File, mode: FileReadMode): Promise<string | undefined> {
  if (mode === 'metadata') return Promise.resolve(undefined)
  return new Promise((resolve) => {
    if (typeof FileReader === 'undefined') {
      resolve(undefined)
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      if (mode === 'base64') {
        const commaIdx = result.indexOf(',')
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result)
      } else {
        resolve(result)
      }
    }
    reader.onerror = () => resolve(undefined)
    if (mode === 'text') {
      reader.readAsText(file)
    } else {
      reader.readAsDataURL(file)
    }
  })
}

function toPayload(entries: DropzoneFileEntry[]) {
  return entries.map(({ id, name, size, type, lastModified, content }) => ({
    id,
    name,
    size,
    type,
    lastModified,
    ...(content !== undefined ? { content } : {}),
  }))
}

export function FileDropzoneComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<FileDropzoneProps>) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [files, setFiles] = useState<DropzoneFileEntry[]>([])
  const [rejected, setRejected] = useState<RejectedFileEntry[]>([])
  const [dragging, setDragging] = useState(false)
  const filesRef = useRef<DropzoneFileEntry[]>(files)
  filesRef.current = files

  const revokePreviews = useCallback((entries: DropzoneFileEntry[]) => {
    if (typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') return
    entries.forEach((entry) => {
      if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl)
    })
  }, [])

  useEffect(() => {
    return () => {
      revokePreviews(filesRef.current)
    }
  }, [revokePreviews])

  const processFileList = useCallback(
    async (fileList: FileList | File[]) => {
      if (props.disabled) return
      const incoming = Array.from(fileList)
      if (incoming.length === 0) return

      const maxBytes = Math.max(0.1, Number(props.maxFileSizeMb) || 10) * 1024 * 1024
      const maxFiles = Math.max(1, Number(props.maxFiles) || 10)
      const currentCount = props.multiple ? filesRef.current.length : 0
      const acceptedFiles: File[] = []
      const nextRejected: RejectedFileEntry[] = []

      for (const file of incoming) {
        if (!matchesAccept(file, props.accept || '')) {
          nextRejected.push({ name: file.name, reason: 'Unsupported file type' })
          continue
        }
        if (file.size > maxBytes) {
          nextRejected.push({
            name: file.name,
            reason: `Exceeds ${props.maxFileSizeMb || 10} MB limit`,
          })
          continue
        }
        if (currentCount + acceptedFiles.length >= maxFiles) {
          nextRejected.push({ name: file.name, reason: `Maximum ${maxFiles} files allowed` })
          continue
        }
        acceptedFiles.push(file)
        if (!props.multiple) break
      }

      const readMode: FileReadMode = (props.readAs || 'base64') as FileReadMode
      const built: DropzoneFileEntry[] = await Promise.all(
        acceptedFiles.map(async (file, index) => {
          const content = await readFileContent(file, readMode)
          const previewUrl =
            file.type.startsWith('image/') &&
            typeof URL !== 'undefined' &&
            typeof URL.createObjectURL === 'function'
              ? URL.createObjectURL(file)
              : undefined
          return {
            id: `${file.name}-${file.size}-${file.lastModified}-${Date.now()}-${index}`,
            name: file.name,
            size: file.size,
            type: file.type || 'application/octet-stream',
            lastModified: file.lastModified || Date.now(),
            content,
            previewUrl,
          }
        }),
      )

      const merged = props.multiple ? [...filesRef.current, ...built] : built
      if (!props.multiple) {
        revokePreviews(filesRef.current)
      }
      setFiles(merged)
      setRejected(nextRejected)

      componentEvents.fireComponentEvent('onFilesSelected', {
        files: toPayload(built),
        rejected: nextRejected,
      })
    },
    [
      componentEvents,
      props.accept,
      props.disabled,
      props.maxFileSizeMb,
      props.maxFiles,
      props.multiple,
      props.readAs,
      revokePreviews,
    ],
  )

  const handleClear = useCallback(() => {
    revokePreviews(filesRef.current)
    setFiles([])
    setRejected([])
    if (inputRef.current) inputRef.current.value = ''
  }, [revokePreviews])

  const handleRemove = useCallback(
    (entry: DropzoneFileEntry) => {
      if (entry.previewUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(entry.previewUrl)
      }
      setFiles((prev) => prev.filter((item) => item.id !== entry.id))
      componentEvents.fireComponentEvent('onFileRemove', {
        id: entry.id,
        name: entry.name,
      })
    },
    [componentEvents],
  )

  const handleUpload = useCallback(() => {
    if (filesRef.current.length === 0) return
    componentEvents.fireComponentEvent('onUpload', {
      files: toPayload(filesRef.current),
    })
  }, [componentEvents])

  useCrucibleBridge(store, () => ({
    clear: () => {
      handleClear()
      return true
    },
    getFiles: () => toPayload(filesRef.current),
  }))

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-dropzone'] })} data-testid="crucible-file-dropzone">
      <div
        role="button"
        tabIndex={props.disabled ? -1 : 0}
        className={`crucible-dropzone-target ${dragging ? 'is-dragging' : ''} ${
          props.disabled ? 'is-disabled' : ''
        }`}
        onClick={() => !props.disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!props.disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
        onDragOver={(e) => {
          e.preventDefault()
          if (!props.disabled) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (e.dataTransfer?.files) {
            void processFileList(e.dataTransfer.files)
          }
        }}
        data-testid="crucible-dropzone-target"
      >
        <UploadCloud size={24} className="crucible-dropzone-icon" />
        <div className="crucible-dropzone-title">
          {props.title || 'Drop files here or click to browse'}
        </div>
        <div className="crucible-dropzone-subtitle">
          {props.subtitle ||
            `Supports ${props.accept || 'all files'} up to ${props.maxFileSizeMb || 10} MB`}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={props.accept || undefined}
          multiple={Boolean(props.multiple)}
          disabled={Boolean(props.disabled)}
          style={{ display: 'none' }}
          data-testid="crucible-dropzone-input"
          onChange={(e) => {
            if (e.target.files) {
              void processFileList(e.target.files)
            }
          }}
        />
      </div>

      {rejected.length > 0 && (
        <div className="crucible-dropzone-errors" role="alert">
          {rejected.map((item, idx) => (
            <div key={`${item.name}-${idx}`}>
              <strong>{item.name}</strong>: {item.reason}
            </div>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <div className="crucible-dropzone-list" data-testid="crucible-dropzone-list">
          {files.map((entry) => (
            <div key={entry.id} className="crucible-dropzone-item">
              {entry.previewUrl ? (
                <img src={entry.previewUrl} alt={entry.name} className="crucible-dropzone-thumb" />
              ) : (
                <div className="crucible-dropzone-file-icon">
                  <FileText size={16} />
                </div>
              )}
              <div className="crucible-dropzone-item-meta">
                <div className="crucible-dropzone-item-name" title={entry.name}>
                  {entry.name}
                </div>
                <div className="crucible-dropzone-item-info">
                  {formatBytes(entry.size)} &middot; {entry.type}
                </div>
              </div>
              <button
                type="button"
                className="crucible-dropzone-remove"
                aria-label={`Remove ${entry.name}`}
                onClick={() => handleRemove(entry)}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <div className="crucible-dropzone-footer">
          <span className="crucible-dropzone-count">
            {files.length} {files.length === 1 ? 'file' : 'files'} queued
          </span>
          <div className="crucible-dropzone-footer-actions">
            <button
              type="button"
              className="crucible-btn"
              onClick={handleClear}
              data-testid="crucible-dropzone-clear-btn"
            >
              <Trash2 size={13} />
              Clear
            </button>
            <button
              type="button"
              className="crucible-btn crucible-btn-primary"
              onClick={handleUpload}
              data-testid="crucible-dropzone-upload-btn"
            >
              Upload
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export class FileDropzoneMeta implements ComponentMeta {
  getComponentType(): string {
    return FILE_DROPZONE_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return FileDropzoneComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 420, height: 220 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): FileDropzoneProps {
    return {
      accept: tree.readString('accept', '.csv,.json,.png,.jpg,.pdf'),
      multiple: tree.readBoolean('multiple', true),
      maxFiles: tree.readNumber('maxFiles', 10),
      maxFileSizeMb: tree.readNumber('maxFileSizeMb', 10),
      readAs: (tree.readString('readAs', 'base64') as FileReadMode) ?? 'base64',
      disabled: tree.readBoolean('disabled', false),
      title: tree.readString('title', 'Drop files here or click to browse'),
      subtitle: tree.readString('subtitle', 'Supports CSV, JSON, PNG, JPG, PDF up to 10 MB'),
    }
  }
}
