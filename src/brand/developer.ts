export const developer = {
  name: 'Karina Sarkissova, Alfaponny',
  descriptor: 'a Swedish consultant in fullstack development',
  serviceEmail: 'karina@karinasarkissova.se',
  salesEmail: process.env.SALES_EMAIL ?? 'karina@karinasarkissova.se',
  defaultLocale: 'sv' as const,
} as const;
