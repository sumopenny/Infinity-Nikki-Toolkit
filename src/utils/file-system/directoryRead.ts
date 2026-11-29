/** Only wrap reads: timing out a write does not cancel its side effects. */
export class DirectoryReadTimeout extends Error {
  constructor(public readonly stage: string) {
    super('Directory read timed out')
    this.name =
      stage === 'permission-query' ? 'DirectoryPermissionQueryTimeout' : 'DirectoryReadTimeout'
  }
}

export function directoryTimeout(error: unknown): DirectoryReadTimeout | undefined {
  for (let depth = 0; depth < 6 && error instanceof Error; depth++) {
    if (error instanceof DirectoryReadTimeout) return error
    error = error.cause
  }
}

export async function readDirectoryStep<T>(
  operation: PromiseLike<T>,
  stage: string,
  milliseconds = 10000
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new DirectoryReadTimeout(stage)), milliseconds)
      })
    ])
  } finally {
    clearTimeout(timer)
  }
}

/** Bound each next(), not total scan duration. Never await a stalled iterator's return(). */
export async function* readDirectoryEntries(directory: FileSystemDirectoryHandle) {
  const iterator = directory.entries()
  try {
    while (true) {
      const next = await readDirectoryStep(iterator.next(), 'directory-entries')
      if (next.done) return
      yield next.value
    }
  } finally {
    if (iterator.return) void Promise.resolve(iterator.return()).catch(() => undefined)
  }
}
