import type { SeasonPhase } from '../types';

const ITALIAN_MONTHS_SHORT = [
  'Gen',
  'Feb',
  'Mar',
  'Apr',
  'Mag',
  'Giu',
  'Lug',
  'Ago',
  'Set',
  'Ott',
  'Nov',
  'Dic',
];

const ITALIAN_MONTHS_FULL = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
];

const ITALIAN_DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

function parseIsoUtc(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function toIsoUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isWeekendDate(isoDate: string): boolean {
  const dow = parseIsoUtc(isoDate).getUTCDay();
  return dow === 0 || dow === 6;
}

export function snapToWeekend(isoDate: string): string {
  const dow = parseIsoUtc(isoDate).getUTCDay();
  if (dow === 0 || dow === 6) return isoDate;
  if (dow === 1) return addDays(isoDate, -1); // Lun -> Dom
  if (dow === 2) return addDays(isoDate, -2); // Mar -> Dom
  if (dow === 3) return addDays(isoDate, 3); // Mer -> Sab
  if (dow === 4) return addDays(isoDate, 2); // Gio -> Sab
  return addDays(isoDate, 1); // Ven -> Sab
}

export function snapToSunday(isoDate: string): string {
  const dow = parseIsoUtc(isoDate).getUTCDay();
  if (dow === 0) return isoDate;
  if (dow === 6) return addDays(isoDate, 1);
  return dow <= 3 ? addDays(isoDate, -dow) : addDays(isoDate, 7 - dow);
}

export function getHalfwayRoundForLeague(totalRounds: number): number {
  return Math.max(1, Math.floor(totalRounds / 2));
}

/**
 * Calcola la settimana di sosta per la Coppa Nazionale subito dopo la fine del girone di andata:
 * - Giornata di andata (`halfwayRound`) alla Domenica `halfwaySunday`
 * - Martedì: Quarti di Finale
 * - Giovedì: Semifinali
 * - Domenica: Finale
 * - Ritorno in campo in campionato dalla Domenica successiva (`secondHalfStart`)
 */
export function getNationalCupWeekDates(seasonYear: number, totalRounds = 30): {
  halfwayRound: number;
  halfwaySunday: string;
  cupWeekStart: string;
  quarterfinalsDate: string;
  semifinalsDate: string;
  finalDate: string;
  secondHalfStart: string;
} {
  const halfwayRound = getHalfwayRoundForLeague(totalRounds);
  const start = getSeasonStartDate(seasonYear);
  const regEnd = getRegularSeasonEndDate(seasonYear);
  const totalSpanDays = Math.max(28, daysBetween(start, regEnd));
  const rawMid = addDays(
    start,
    Math.round(((halfwayRound - 1) / Math.max(1, totalRounds - 1)) * (totalSpanDays - 14))
  );
  const halfwaySunday = snapToSunday(rawMid);
  return {
    halfwayRound,
    halfwaySunday,
    cupWeekStart: addDays(halfwaySunday, 1),
    quarterfinalsDate: addDays(halfwaySunday, 2),
    semifinalsDate: addDays(halfwaySunday, 4),
    finalDate: addDays(halfwaySunday, 7),
    secondHalfStart: addDays(halfwaySunday, 14),
  };
}

export function shiftDatePastCupWeek(
  isoDate: string,
  cupWeekStartMonday?: string
): string {
  if (!cupWeekStartMonday) return isoDate;
  return isoDate >= cupWeekStartMonday ? addDays(isoDate, 7) : isoDate;
}

export function getNextWeekendDate(isoDate: string): string {
  const dow = parseIsoUtc(isoDate).getUTCDay();
  if (dow === 0 || dow === 6) return isoDate;
  return addDays(isoDate, 6 - dow);
}

export function getOffseasonStartDate(seasonYear: number): string {
  // Apertura nuova stagione sportiva e mercato estivo: 1 luglio
  return `${seasonYear}-07-01`;
}

export function getSeasonStartDate(seasonYear: number): string {
  // Terza settimana di settembre (domenica tra il 15 e il 21 settembre)
  for (let day = 15; day <= 21; day++) {
    const iso = `${seasonYear}-09-${String(day).padStart(2, '0')}`;
    if (parseIsoUtc(iso).getUTCDay() === 0) return iso;
  }
  return `${seasonYear}-09-20`;
}

export function getRegularSeasonEndDate(seasonYear: number): string {
  // Fine aprile / inizio maggio dell'anno successivo (sempre weekend)
  return snapToWeekend(`${seasonYear + 1}-05-02`);
}

export function getPlayoffsStartDate(seasonYear: number): string {
  // Metà maggio (sempre weekend)
  return snapToWeekend(`${seasonYear + 1}-05-15`);
}

export function getPlayoffsEndDate(seasonYear: number): string {
  // Fine playoff: intorno al 20 giugno (sempre weekend)
  return snapToWeekend(`${seasonYear + 1}-06-20`);
}

export function getMarketOpenDate(seasonYear: number): string {
  // Inizio mercato estivo: 1 giugno
  return `${seasonYear + 1}-06-01`;
}

export function getRoundDate(seasonYear: number, round: number, totalRounds = 30): string {
  const start = getSeasonStartDate(seasonYear);
  const regEnd = getRegularSeasonEndDate(seasonYear);
  if (round <= totalRounds) {
    if (totalRounds <= 1) return start;
    if (totalRounds === 2) return round <= 1 ? start : regEnd;
    const cupWeek = getNationalCupWeekDates(seasonYear, totalRounds);
    if (round <= cupWeek.halfwayRound) {
      if (round === cupWeek.halfwayRound) return cupWeek.halfwaySunday;
      const firstHalfSpan = Math.max(7, daysBetween(start, cupWeek.halfwaySunday));
      const offsetDays = Math.round(
        ((Math.max(1, round) - 1) / Math.max(1, cupWeek.halfwayRound - 1)) * firstHalfSpan
      );
      const cand = snapToWeekend(addDays(start, offsetDays));
      return cand > cupWeek.halfwaySunday ? cupWeek.halfwaySunday : cand;
    }
    const secondHalfStart = cupWeek.secondHalfStart;
    const secondHalfSpan = Math.max(7, daysBetween(secondHalfStart, regEnd));
    const remRounds = Math.max(1, totalRounds - cupWeek.halfwayRound);
    const idx = round - (cupWeek.halfwayRound + 1);
    const offsetDays =
      remRounds <= 1 ? secondHalfSpan : Math.round((idx / (remRounds - 1)) * secondHalfSpan);
    const cand = snapToWeekend(addDays(secondHalfStart, offsetDays));
    const minReturnSat = addDays(cupWeek.finalDate, 6);
    if (cand < minReturnSat) return secondHalfStart;
    return cand > regEnd ? regEnd : cand;
  }
  // Playoff: da metà maggio fino a fine giugno (tutte le gare nel weekend)
  const poStart = getPlayoffsStartDate(seasonYear);
  const poEnd = getPlayoffsEndDate(seasonYear);
  const poSpan = Math.max(1, daysBetween(poStart, poEnd));
  const poRoundIdx = Math.max(0, round - totalRounds - 1);
  const poOffset = Math.min(poSpan, Math.round((poRoundIdx / 14) * poSpan));
  return snapToWeekend(addDays(poStart, poOffset));
}

export function addDays(isoDate: string, days: number): string {
  const dt = parseIsoUtc(isoDate);
  dt.setUTCDate(dt.getUTCDate() + days);
  return toIsoUtc(dt);
}

/**
 * Restituisce la data infrasettimanale (Martedì/Mercoledì/Giovedì) per una partita di EuroLega o EuroCup.
 * - EuroLega (38 giornate): ~30 settimane con 8 doppi turni (Mar + Gio) e 22 turni singoli (Mer/Gio).
 * - EuroCup (18 giornate): 18 settimane consecutive (Girone A Mercoledì, Girone B Giovedì).
 */
export function getEuroMatchDate(
  seasonYear: number,
  compId: 'EL' | 'EC',
  round: number,
  matchIndexInRound: number,
  group?: 'A' | 'B' | 'C' | 'D'
): string {
  const seasonStart = getSeasonStartDate(seasonYear); // Domenica 3ª settimana di settembre
  if (compId === 'EC') {
    const weekOffset = Math.max(0, round - 1);
    // Gironi A e B Mercoledì (+3), Gironi C e D Giovedì (+4), a partire dalla settimana 1 (dopo G1 campionato)
    const dayOfWeekOffset = group === 'C' || group === 'D' ? 4 : 3;
    return addDays(seasonStart, weekOffset * 7 + dayOfWeekOffset);
  }

  // EuroLega: mappa 38 giornate su 30 settimane (8 settimane con doppio turno Mar+Gio), a partire dalla settimana 1
  const doubleWeeks = new Set([2, 5, 8, 11, 15, 19, 23, 27]);
  let curRound = 1;
  for (let week = 0; week <= 31; week++) {
    if (doubleWeeks.has(week)) {
      if (curRound === round) {
        return addDays(seasonStart, week * 7 + 2); // Martedì (1ª gara doppio turno)
      }
      curRound += 1;
      if (curRound === round) {
        return addDays(seasonStart, week * 7 + 4); // Giovedì (2ª gara doppio turno)
      }
      curRound += 1;
    } else {
      if (curRound === round) {
        const dayOffset = matchIndexInRound % 2 === 0 ? 3 : 4; // Metà Mercoledì, metà Giovedì
        return addDays(seasonStart, week * 7 + dayOffset);
      }
      curRound += 1;
    }
  }
  return addDays(seasonStart, 30 * 7 + 3);
}

/**
 * Data infrasettimanale (Mercoledì/Giovedì) per gli step di Play-In / Playoff / Final Four europei.
 */
export function getEuroPostseasonDate(
  seasonYear: number,
  compId: 'EL' | 'EC',
  stepIndex: number
): string {
  const seasonStart = getSeasonStartDate(seasonYear);
  if (compId === 'EC') {
    // 14 giornate RS -> Ottavi (sett. 17 Mer), Quarti (sett. 19 Mer), Semifinali (sett. 21 Gio), Finale (sett. 23 Gio)
    const weeks = [17, 19, 21, 23];
    const w = weeks[Math.min(stepIndex, weeks.length - 1)];
    return addDays(seasonStart, w * 7 + (stepIndex >= 2 ? 4 : 3));
  }
  // EuroLega: Play-In (sett. 31 Mer), Quarti Bo5 (sett. 32 Gio), Final Four (sett. 34 Gio)
  const weeks = [31, 32, 34];
  const w = weeks[Math.min(stepIndex, weeks.length - 1)];
  return addDays(seasonStart, w * 7 + (stepIndex === 0 ? 3 : 4));
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = parseIsoUtc(fromIso).getTime();
  const b = parseIsoUtc(toIso).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function formatItalianDate(isoDate: string): string {
  const dt = parseIsoUtc(isoDate);
  const dow = ITALIAN_DAYS_SHORT[dt.getUTCDay()];
  const day = dt.getUTCDate();
  const mon = ITALIAN_MONTHS_SHORT[dt.getUTCMonth()];
  const year = dt.getUTCFullYear();
  return `${dow} ${day} ${mon} ${year}`;
}

export function formatItalianMonthYear(year: number, monthIndex0: number): string {
  return `${ITALIAN_MONTHS_FULL[monthIndex0]} ${year}`;
}

export function getIsoYearMonth(isoDate: string): { year: number; monthIndex0: number } {
  const dt = parseIsoUtc(isoDate);
  return { year: dt.getUTCFullYear(), monthIndex0: dt.getUTCMonth() };
}

export function getMonthCalendarCells(year: number, monthIndex0: number): (string | null)[] {
  const firstDay = new Date(Date.UTC(year, monthIndex0, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  // Lunedì = 0 ... Domenica = 6
  const startOffset = (firstDay.getUTCDay() + 6) % 7;

  const cells: (string | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(toIsoUtc(new Date(Date.UTC(year, monthIndex0, d))));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function getSeasonAgeReferenceDate(seasonYear: number): string {
  return `${seasonYear}-09-20`;
}

export function parseBirthDateToItalian(raw?: string): string | undefined {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed || trimmed.toLowerCase() === 'n/d') return undefined;

  let year: number;
  let month: number;
  let day: number;

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    const itMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
    if (!itMatch) return undefined;
    day = Number(itMatch[1]);
    month = Number(itMatch[2]);
    year = Number(itMatch[3]);
  }

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 1970 ||
    year > 2015 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return undefined;
  }

  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

export function computeAgeFromBirthDate(
  rawBirthDate: string,
  referenceIsoDate = getSeasonAgeReferenceDate(2026)
): number | undefined {
  const normalized = parseBirthDateToItalian(rawBirthDate);
  if (!normalized) return undefined;

  const [bDay, bMonth, bYear] = normalized.split('/').map(Number);
  const [refYear, refMonth, refDay] = referenceIsoDate.split('-').map(Number);
  if (!Number.isFinite(refYear) || !Number.isFinite(refMonth) || !Number.isFinite(refDay)) {
    return undefined;
  }

  let age = refYear - bYear;
  if (refMonth < bMonth || (refMonth === bMonth && refDay < bDay)) {
    age -= 1;
  }

  return age >= 14 && age <= 50 ? age : undefined;
}

/**
 * Trade Deadline (15 Febbraio) riservata esclusivamente a una futura lega NBA;
 * nei campionati europei non esiste chiusura del mercato stile Trade Deadline.
 */
export function leagueUsesTradeDeadline(leagueId?: string): boolean {
  return leagueId === 'USA_NBA';
}

export function getTradeDeadlineDate(seasonYear: number): string {
  return `${seasonYear + 1}-02-15`;
}

export function getDaysUntilTradeDeadline(
  currentDate: string | undefined,
  seasonYear: number
): number | null {
  if (!currentDate) return null;
  return daysBetween(currentDate, getTradeDeadlineDate(seasonYear));
}

export function isTradeWindowOpen(
  phase: SeasonPhase,
  currentDate: string | undefined,
  seasonYear: number,
  leagueId?: string
): boolean {
  if (!leagueUsesTradeDeadline(leagueId)) return true;
  if (phase === 'offseason') return true;
  if (phase !== 'regular') return false;
  if (!currentDate) return true;
  return currentDate <= getTradeDeadlineDate(seasonYear);
}
