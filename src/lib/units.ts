import type { UnitSystem } from '../types';

const LB = 2.20462;
/** Weights are always stored in kg; convert only for display/input. */
export const weightUnit = (u: UnitSystem | undefined) => (u === 'imperial' ? 'lb' : 'kg');
export function toDisplayWeight(kg: number, u: UnitSystem | undefined): number {
  return u === 'imperial' ? Math.round(kg * LB * 10) / 10 : Math.round(kg * 10) / 10;
}
export function fromDisplayWeight(v: number, u: UnitSystem | undefined): number {
  return u === 'imperial' ? Math.round((v / LB) * 100) / 100 : v;
}
export function formatWeight(kg: number, u: UnitSystem | undefined): string {
  return `${toDisplayWeight(kg, u).toLocaleString()} ${weightUnit(u)}`;
}
export function formatHeight(cm: number, u: UnitSystem | undefined): string {
  if (u !== 'imperial') return `${Math.round(cm)} cm`;
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}′${inches % 12}″`;
}
export const cmFromFtIn = (ft: number, inch: number) => Math.round((ft * 12 + inch) * 2.54);
export const ftInFromCm = (cm: number) => { const i = Math.round(cm / 2.54); return { ft: Math.floor(i / 12), inch: i % 12 }; };
