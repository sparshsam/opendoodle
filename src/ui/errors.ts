export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof Error && error.message) {
    // Storage/format errors already carry user-friendly copy; generic browser errors get the fallback.
    const name = error.name;
    if (name === 'DoodleFormatError' || name === 'ArchiveError' || name === 'StorageError' || name === 'ZipError') {
      return error.message;
    }
    return error.message.length < 160 ? error.message : fallback;
  }
  return fallback;
}
