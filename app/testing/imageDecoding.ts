import { expect, vi } from 'vitest';

export const imagesDecode = () => {
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({ close: vi.fn() }))
  );
};

const undecodable = () =>
  new DOMException(
    'The source image could not be decoded',
    'InvalidStateError'
  );

export const imagesFailToDecode = () => {
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(() => Promise.reject(undecodable()))
  );
};

export const imagesFailToDecodeLater = () => {
  let fail = () => {};
  const failed = new Promise<never>((_resolve, reject) => {
    fail = () => reject(undecodable());
  });
  const decode = vi.fn(() => failed);
  vi.stubGlobal('createImageBitmap', decode);

  return {
    started: () => vi.waitFor(() => expect(decode).toHaveBeenCalledOnce()),
    fail: () => fail()
  };
};
