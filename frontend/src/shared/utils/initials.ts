export function getInitials(fullName: string, fallback = '?'): string {
  const words = fullName
    .replace(/\[[^\]]*\]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  const picked = words.length > 2 ? words.slice(-2) : words
  const letters = picked.map((word) => Array.from(word)[0] ?? '').join('')
  return (letters || fallback).toLocaleUpperCase('vi-VN')
}
