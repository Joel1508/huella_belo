/** URL pública de verificación de un Paquete de Origen (la que codifica el QR). */
export function verifyUrl(code: string): string {
  return `${window.location.origin}/verificar/${code}`
}
