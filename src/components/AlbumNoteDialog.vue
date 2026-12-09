<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import NoteDialog from './NoteDialog.vue'
import { useModuleOperation } from '../composables/useOperationCoordinator'
import type { StatusState } from '../composables/useOperationNotice'
import type { LocaleMessages } from '../i18n'
import type { PhotoDisplayItem, PhotoItem } from '../utils/photoGrouping'
import { reportError } from '../utils/errorReporting/errorReporter'
import {
  inspectAlbumNotes,
  readAlbumMetadata,
  savePhotoNote,
  PhotoMetadataError,
  type AlbumNoteSnapshot
} from '../utils/file-system/photoMetadata'

const props = defineProps<{
  directory: FileSystemDirectoryHandle | null
  blocked: boolean
  disabled: boolean
  locale: LocaleMessages
  createErrorStatus: (error: unknown, fallback: StatusState) => StatusState
}>()
const emit = defineEmits<{
  status: [status: StatusState]
  notesChange: [state: AlbumNoteSnapshot]
}>()
const run = useModuleOperation('photo-note')
const visible = ref(false)
const photo = shallowRef<PhotoItem | null>(null)
let baseline = ''
let generation = 0
function reset() {
  generation++
  visible.value = false
  photo.value = null
}
function report(error: unknown) {
  if (error instanceof PhotoMetadataError) {
    reportError(error, { module: 'album', action: 'photo-note', stage: 'metadata' })
    emit('status', {
      type: 'custom',
      message: props.locale.grid.noteSaveErrors[error.code],
      tone: 'error'
    })
  } else emit('status', props.createErrorStatus(error, { type: 'readFailed' }))
}
async function open(item: PhotoDisplayItem | null) {
  if (item?.saveMeowNote && !props.disabled) {
    photo.value = item as PhotoItem
    baseline = item.note ?? ''
    visible.value = true
    return
  }
  const directory = props.directory
  if (props.blocked || !directory || !item || !('fileHandle' in item) || props.disabled) return
  const request = ++generation
  try {
    const metadata = await readAlbumMetadata(directory)
    if (directory !== props.directory || request !== generation) return
    item.note = metadata.photos[item.name]?.note ?? ''
    // 保留独立编辑基线；外部刷新不能覆盖跨窗口写入冲突校验。
    baseline = item.note
    photo.value = item as PhotoItem
    visible.value = true
  } catch (error) {
    if (request === generation) report(error)
  }
}
function close() {
  if (!props.disabled) reset()
}
async function save(value: string) {
  const directory = props.directory
  const item = photo.value
  if (item?.saveMeowNote && !props.disabled) {
    return run(async () => {
      try {
        await item.saveMeowNote!(value, baseline)
        item.note = value
        reset()
        emit('status', { type: 'custom', message: props.locale.grid.noteSaved, tone: 'success' })
      } catch (error) {
        report(error)
      }
    })
  }
  if (!directory || !item || props.disabled) return
  const request = generation
  return run(async () => {
    try {
      item.note = await savePhotoNote(directory, item.name, value, baseline)
      if (request === generation && directory === props.directory) reset()
      emit('status', { type: 'custom', message: props.locale.grid.noteSaved, tone: 'success' })
    } catch (error) {
      report(error)
    } finally {
      const state = await inspectAlbumNotes(directory)
      if (directory === props.directory) emit('notesChange', state)
    }
  })
}
watch(() => props.directory, reset)
onBeforeUnmount(reset)
defineExpose({ open, reset, visible })
</script>

<template>
  <NoteDialog
    :visible="visible"
    :title="locale.grid.noteTitle"
    :label="locale.grid.noteLabel"
    :placeholder="locale.grid.notePlaceholder"
    :initial-value="photo?.note ?? ''"
    :save-label="locale.grid.noteSave"
    :cancel-label="locale.grid.noteCancel"
    :close-label="locale.grid.noteClose"
    :max-length="15"
    :busy="disabled"
    @save="save"
    @cancel="close"
  />
</template>
