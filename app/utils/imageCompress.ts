// Shrinks big photos before they're sent in chat. Drawing a photo on a canvas also leaves its EXIF data behind,
// location included, so a phone picture doesn't reveal where it was taken.

const MAX_SIDE = 2560
const QUALITY = 0.85
// Smaller photos are sent as they are, unless they're bigger than MAX_SIDE
const WORTH_IT_BYTES = 1.5 * 1024 * 1024
const COMPRESSIBLE = ['image/jpeg', 'image/png', 'image/webp']

/**
 * A smaller WebP copy of a big photo (at most 2560px on its longest side), or the file itself when it's small
 * already, isn't a photo, or the copy wouldn't be smaller (or the browser can't make WebP).
 */
export async function compressImage(file: File): Promise<File> {
  if (!COMPRESSIBLE.includes(file.type) || typeof createImageBitmap === 'undefined') return file
  let bitmap: ImageBitmap
  try {
    // Turned the way the camera meant it, from the photo's orientation data
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
  } catch {
    return file
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  if (scale === 1 && file.size <= WORTH_IT_BYTES) {
    bitmap.close()
    return file
  }
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) {
    bitmap.close()
    return file
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', QUALITY))
  // Browsers that can't write WebP hand back a PNG instead: keep the original then
  if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file
  const name = `${file.name.replace(/\.[^.]+$/, '') || 'photo'}.webp`
  return new File([blob], name, { type: 'image/webp', lastModified: file.lastModified })
}
