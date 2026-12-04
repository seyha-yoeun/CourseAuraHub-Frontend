import type { FilePurpose, FileUploadTicket, StoredFile } from '~/types'
import { toApiError } from '~/utils/apiError'

/** uploading: the bytes are going to storage; checking: the server checks the file (type, size, virus scan). */
export type UploadStage = 'uploading' | 'checking'

// fetch can't report upload progress, which matters for long videos
function putFile(ticket: FileUploadTicket, file: File, onProgress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('PUT', ticket.uploadUrl)
    request.setRequestHeader('Content-Type', ticket.contentType)
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onload = () => (request.status < 300 ? resolve() : reject(new Error('The file could not be uploaded')))
    request.onerror = () => reject(new Error('The file could not be uploaded'))
    request.send(file)
  })
}

/** Marks an error as coming from the server's check of the file, so it can be told apart from other failures. */
function fromChecking(error: unknown) {
  if (error && typeof error === 'object') (error as { uploadStage?: UploadStage }).uploadStage = 'checking'
  return error
}

/**
 * A title and message for a failed upload. While the server checks the file, 422 means the virus check blocked it
 * and 503 that files can't be checked right now; the message is always the server's own.
 */
export function describeUploadError(error: unknown, t: (key: string) => string, fallback?: string) {
  const apiError = toApiError(error, fallback ?? t('The file could not be uploaded'))
  const checking = (error as { uploadStage?: UploadStage } | null)?.uploadStage === 'checking'
  if (checking && apiError.status === 422) return { kind: 'blocked' as const, title: t('File blocked'), message: apiError.message }
  if (checking && apiError.status === 503) return { kind: 'unavailable' as const, title: t('Can\'t check files right now'), message: apiError.message }
  return { kind: 'failed' as const, title: t('Upload failed'), message: apiError.message }
}

export function useFileUpload() {
  /**
   * Uploads straight to storage, then asks the server to check and keep the file. onStage says when the upload is
   * done and the (possibly slower) check starts.
   */
  async function upload(file: File, purpose: FilePurpose, onProgress: (percent: number) => void = () => {},
    onStage: (stage: UploadStage) => void = () => {}) {
    onStage('uploading')
    const ticket = await $fetch<FileUploadTicket>('/api/me/files', {
      method: 'POST',
      body: { purpose, fileName: file.name, contentType: file.type, size: file.size },
    })
    await putFile(ticket, file, onProgress)
    onStage('checking')
    try {
      return await $fetch<StoredFile>(`/api/me/files/${ticket.id}/complete`, { method: 'POST' })
    } catch (error) {
      throw fromChecking(error)
    }
  }

  return { upload }
}
