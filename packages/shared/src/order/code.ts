/** `L2-` + 8 karakter dari 23456789ABCDEFGHJKMNPQRSTUVWXYZ (tanpa 0, O, 1, I, L). */
export const ORDER_CODE = /^L2-[2-9A-HJKMNP-Z]{8}$/;

export function isOrderCode(value: string): boolean {
  return ORDER_CODE.test(value);
}
