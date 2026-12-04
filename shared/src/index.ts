// Single source of truth for the API contract (PROJECT_DOC pending #1, resolved).
export { LIMITS } from './limits.js';
export { SET_TYPES, isSetType, type SetType } from './set-types.js';
export { isBetterSet, type BestSet } from './best-set.js';
/** The only weight unit of the app (Fase 21): every weight is stored and shown in kg. */
export const WEIGHT_UNIT = 'kg';
export {
  EQUIPMENT,
  MUSCLE_GROUPS,
  catalogMatchRank,
  searchCatalog,
  isEquipment,
  isMuscleGroup,
  normalizeSearch,
  type Equipment,
  type MuscleGroup,
} from './catalog.js';

export * from './schemas/common.schema.js';
export * from './schemas/routine.schema.js';
export * from './schemas/workout-day.schema.js';
export * from './schemas/day-exercise.schema.js';
export * from './schemas/session.schema.js';
export * from './schemas/catalog.schema.js';
export * from './schemas/auth.schema.js';
export * from './schemas/profile.schema.js';
export * from './schemas/progress.schema.js';
export * from './schemas/admin.schema.js';
export { COUNTRIES, COUNTRY_CODES, countryName, isCountryCode, type CountryCode } from './countries.js';

export type * from './types/domain.types.js';
export type * from './types/api.types.js';
