import imageCompression from 'browser-image-compression';

async function processCompression(
  file: File,
  maxSizeMB: number,
  maxWidthOrHeight: number,
  prefix: string,
  initialQuality = 0.8
): Promise<File> {
  const compressedBlob = await imageCompression(file, {
    maxSizeMB,
    maxWidthOrHeight,
    useWebWorker: true,
    fileType: 'image/webp',
    initialQuality,
  });
  const safeName = `${Date.now()}-${prefix}.webp`;
  return new File([compressedBlob], safeName, { type: 'image/webp' });
}

export const compressHero = (file: File) => processCompression(file, 0.35, 1280, 'hero', 0.8);
export const compressService = (file: File) => processCompression(file, 0.12, 640, 'service', 0.8);
export const compressLogo = (file: File) => processCompression(file, 0.06, 320, 'logo', 0.85);
