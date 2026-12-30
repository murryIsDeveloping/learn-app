/** The real season where the learner is. */
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
export type Hemisphere = 'north' | 'south'

/** By month, as weather services count: winter starts in December, or in June in the south. */
const NORTH: readonly Season[] = [
  'winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter',
]

/** `day` is "YYYY-MM-DD". */
export function seasonFor(day: string, hemisphere: Hemisphere): Season {
  const month = Number(day.slice(5, 7)) - 1
  return NORTH[(month + (hemisphere === 'south' ? 6 : 0)) % 12] ?? 'summer'
}

/** Zones whose people mostly live south of the equator. Every other zone counts as north. */
const SOUTHERN_AREAS = ['Australia/', 'Antarctica/', 'America/Argentina/']
const SOUTHERN_ZONES = new Set([
  'Africa/Blantyre', 'Africa/Bujumbura', 'Africa/Dar_es_Salaam', 'Africa/Gaborone', 'Africa/Harare', 'Africa/Johannesburg',
  'Africa/Kigali', 'Africa/Kinshasa', 'Africa/Luanda', 'Africa/Lubumbashi', 'Africa/Lusaka', 'Africa/Maputo', 'Africa/Maseru',
  'Africa/Mbabane', 'Africa/Nairobi', 'Africa/Windhoek',
  'America/Araguaina', 'America/Asuncion', 'America/Bahia', 'America/Belem', 'America/Buenos_Aires', 'America/Campo_Grande',
  'America/Cuiaba', 'America/Eirunepe', 'America/Fortaleza', 'America/Guayaquil', 'America/La_Paz', 'America/Lima', 'America/Maceio',
  'America/Manaus', 'America/Montevideo', 'America/Noronha', 'America/Porto_Velho', 'America/Punta_Arenas', 'America/Recife',
  'America/Rio_Branco', 'America/Santarem', 'America/Santiago', 'America/Sao_Paulo', 'America/Coyhaique',
  'Asia/Dili', 'Asia/Jakarta', 'Asia/Jayapura', 'Asia/Makassar', 'Atlantic/St_Helena', 'Atlantic/Stanley', 'Atlantic/South_Georgia',
  'Indian/Antananarivo', 'Indian/Chagos', 'Indian/Christmas', 'Indian/Cocos', 'Indian/Comoro', 'Indian/Kerguelen', 'Indian/Mahe', 'Indian/Mauritius',
  'Indian/Mayotte', 'Indian/Reunion',
  'Pacific/Apia', 'Pacific/Auckland', 'Pacific/Bougainville', 'Pacific/Chatham', 'Pacific/Easter', 'Pacific/Efate', 'Pacific/Fakaofo',
  'Pacific/Fiji', 'Pacific/Funafuti', 'Pacific/Galapagos', 'Pacific/Gambier', 'Pacific/Guadalcanal', 'Pacific/Marquesas', 'Pacific/Niue', 'Pacific/Norfolk',
  'Pacific/Noumea', 'Pacific/Pago_Pago', 'Pacific/Pitcairn', 'Pacific/Port_Moresby', 'Pacific/Rarotonga', 'Pacific/Tahiti',
  'Pacific/Tongatapu', 'Pacific/Wallis',
])

/** A first guess, which the learner can change. */
export function hemisphereFor(timeZone: string): Hemisphere {
  const isSouth = SOUTHERN_ZONES.has(timeZone) || SOUTHERN_AREAS.some((area) => timeZone.startsWith(area))
  return isSouth ? 'south' : 'north'
}
