import {
  runStoreRequest,
  CAMERA_PARAMS_STORE,
  CAMERA_COVERS_STORE,
  CAMERA_TAGS_STORE
} from '../../src/utils/file-system/database'
import { runDatabaseTransaction } from '../../src/utils/file-system/transaction'
import type { ResonanceRecord } from '../../src/utils/resonance/resonanceTypes'

/** Seed an exact test snapshot; production writes use merge/import conflict checks. */
export async function seedResonanceRecords(records: ResonanceRecord[]): Promise<void> {
  await runStoreRequest('resonance-records', 'readwrite', (store) =>
    store.put(records, 'current-profile')
  )
}

/** Simulate unconfirmed storage loss or prepare an empty camera fixture. */
export async function resetCameraStorage(): Promise<void> {
  await runDatabaseTransaction(
    [CAMERA_PARAMS_STORE, CAMERA_COVERS_STORE, CAMERA_TAGS_STORE],
    'readwrite',
    async (tx) => {
      for (const name of [CAMERA_PARAMS_STORE, CAMERA_COVERS_STORE, CAMERA_TAGS_STORE])
        await tx.objectStore(name).clear()
    }
  )
}
