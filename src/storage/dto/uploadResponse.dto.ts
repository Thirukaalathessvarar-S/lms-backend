import type { StoredFile } from '../storedFile.js';

export class UploadResponseDto {
  // Send this back unchanged once the upload is done
  file: StoredFile;
  // The browser sends the file here with PUT and the content type below
  uploadUrl: string;
  contentType: string;
}
