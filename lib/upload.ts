import { apiFetch, uploadImage } from './api';
import type { Attachment } from './types';

/**
 * One step for the person, two for us: push the image to ImageKit, then save the record.
 * If the second step fails, the image stays in the media library and nothing points at it.
 */
export async function addAttachmentAndUpload(
  itemId: string,
  file: File,
  folder: 'attachments' | 'portal' = 'attachments',
): Promise<Attachment> {
  const uploaded = await uploadImage(file, { folder });

  const result = await apiFetch<{ attachment: Attachment }>(`/api/items/${itemId}/attachments`, {
    method: 'POST',
    body: {
      url: uploaded.url,
      fileId: uploaded.fileId,
      thumbnailUrl: uploaded.thumbnailUrl,
      name: uploaded.name,
      mime: uploaded.mime,
      size: uploaded.size,
    },
  });

  return result.attachment;
}

/** For avatars and logos: returns the image link only. */
export async function uploadImageOnly(file: File, folder: string): Promise<string> {
  const uploaded = await uploadImage(file, { folder });
  return uploaded.url;
}
