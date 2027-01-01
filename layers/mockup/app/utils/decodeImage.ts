export const decodeImage = async (screenshot: Blob) => {
  try {
    return await createImageBitmap(screenshot);
  } catch {
    return undefined;
  }
};
