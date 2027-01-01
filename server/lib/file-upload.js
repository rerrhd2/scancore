import { inspectUpload, MAX_FILE_BYTES } from '../../public/scripts/file-types.js';

function uploadError(status, message) {
  return Object.assign(new Error(message), { status });
}

export async function readUploadForm(request) {
  const contentType = request.headers.get('Content-Type') || '';
  const limit = MAX_FILE_BYTES + 1024 * 1024;
  if (!/^multipart\/form-data\s*;.*boundary=/i.test(contentType) || !request.body) throw uploadError(400, 'Ожидается файл в FormData.');
  if (Number(request.headers.get('Content-Length')) > limit) throw uploadError(413, 'Файл больше 32 МБ.');
  let received = 0;
  const limited = request.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      received += chunk.byteLength;
      if (received > limit) throw uploadError(413, 'Файл больше 32 МБ.');
      controller.enqueue(chunk);
    }
  }));
  let form;
  try {
    form = await new Response(limited, { headers: { 'Content-Type': contentType } }).formData();
  } catch {
    throw uploadError(received > limit ? 413 : 400, received > limit ? 'Файл больше 32 МБ.' : 'Не удалось прочитать загруженный файл.');
  }
  const entries = [...form.entries()];
  if (entries.length !== 1 || entries[0][0] !== 'file') throw uploadError(400, 'Отправьте один файл в поле file.');
  const inspection = await inspectUpload(entries[0][1]);
  if (inspection.error) throw uploadError(inspection.status, inspection.error);
  return form;
}
