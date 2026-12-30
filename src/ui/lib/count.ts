export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

export const count = (amount: number, one: string, many: string): string => `${amount} ${amount === 1 ? one : many}`
