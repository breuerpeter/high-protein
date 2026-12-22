export function validGTIN(code: string): boolean {
  if (typeof code !== 'string' || !/^(?:\d{8}|\d{12,14})$/.test(code) || /^0+$/.test(code)) return false
  let sum = 0
  for (let i = 0; i < code.length; i++) {
    sum += Number(code[code.length - 1 - i]) * (i % 2 ? 3 : 1)
  }
  return sum % 10 === 0
}

export function canonical(code: string): string {
  return validGTIN(code) ? code.padStart(14, '0') : ''
}

// OFF stores a normalized representation. Never replace the shopper's code with this.
export function providerCode(code: string): string {
  const digits = canonical(code).replace(/^0+/, '')
  return digits ? digits.padStart(digits.length <= 8 ? 8 : 13, '0') : ''
}
