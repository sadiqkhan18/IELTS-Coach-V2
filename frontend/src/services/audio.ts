export const MAX_CLIENT_AUDIO_BYTES = 25 * 1024 * 1024

export function validateAudioFile(file: File | null): string | null {
  if (!file) return 'Choose an audio recording first.'
  if (!file.size) return 'The recording is empty. Please record again or choose another file.'
  if (file.size > MAX_CLIENT_AUDIO_BYTES) return 'This audio file is larger than the 25 MB limit.'
  if (file.type && !file.type.startsWith('audio/')) return 'Choose a supported audio file.'
  return null
}

export function fileFromRecording(blob: Blob, filename: string): File | null {
  if (!blob.size) return null
  return new File([blob], filename, { type: blob.type || 'audio/webm' })
}
