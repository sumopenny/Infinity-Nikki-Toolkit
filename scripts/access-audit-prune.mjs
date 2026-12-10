/** Remote maintenance only; bounded batches retain the last seven days. */
import { spawnSync } from 'node:child_process'

const cutoff = Date.now() - 7 * 86400000
for (let batch = 0; batch < 100; batch++) {
  const result = spawnSync(
    process.execPath,
    [
      'node_modules/wrangler/bin/wrangler.js',
      'd1',
      'execute',
      'wxnn-access-audit',
      '--remote',
      '--json',
      '--command',
      `DELETE FROM api_access_logs WHERE id IN (SELECT id FROM api_access_logs WHERE created_at<${cutoff} ORDER BY created_at LIMIT 1000) RETURNING id`
    ],
    { encoding: 'utf8', shell: false }
  )
  if (result.error || result.status !== 0)
    throw new Error('Access audit cleanup failed', { cause: result.error })
  const results = JSON.parse(result.stdout)
  if (results.some((entry) => entry.success === false))
    throw new Error('Access audit cleanup failed')
  if (results[0].results.length < 1000) break
  if (batch === 99) throw new Error('Access audit cleanup batch limit reached; run again')
}
