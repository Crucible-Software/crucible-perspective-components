import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { FileDropzoneComponent, FileDropzoneMeta } from '@/components/file-dropzone/FileDropzone'

export { FileDropzoneComponent, FileDropzoneMeta }
ComponentRegistry.register(new FileDropzoneMeta())
