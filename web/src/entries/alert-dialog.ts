import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { AlertDialogComponent, AlertDialogMeta } from '@/components/alert-dialog/AlertDialog'

export { AlertDialogComponent, AlertDialogMeta }
ComponentRegistry.register(new AlertDialogMeta())
