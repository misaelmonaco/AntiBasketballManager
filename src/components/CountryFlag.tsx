import React from 'react';
import { ABA_LEAGUE_ID } from '../data/abaLeague';
import {
  getLocalCodeLabelForLeague,
  isPlayerForeignForLeague,
  isPlayerLocalForLeague,
} from '../engine/ratings';
import { useGameStore } from '../store/gameStore';

export const COUNTRY_NAMES: Record<string, string> = {
  ITA: 'Italia',
  USA: 'Stati Uniti',
  SRB: 'Serbia',
  ESP: 'Spagna',
  LTU: 'Lituania',
  FRA: 'Francia',
  GER: 'Germania',
  ARG: 'Argentina',
  GRE: 'Grecia',
  SLO: 'Slovenia',
  CRO: 'Croazia',
  LAT: 'Lettonia',
  BRA: 'Brasile',
  MNE: 'Montenegro',
  CAN: 'Canada',
  AUS: 'Australia',
  NGA: 'Nigeria',
  ANG: 'Angola',
  BUL: 'Bulgaria',
  CYP: 'Cipro',
  MKD: 'Macedonia del Nord',
  SEN: 'Senegal',
  TUR: 'Turchia',
  BIH: 'Bosnia-Erzegovina',
  POL: 'Polonia',
  CZE: 'Repubblica Ceca',
  FIN: 'Finlandia',
  BEL: 'Belgio',
  NED: 'Paesi Bassi',
  GBR: 'Regno Unito',
  GEO: 'Georgia',
  ISR: 'Israele',
  EST: 'Estonia',
  HUN: 'Ungheria',
  ROU: 'Romania',
  SWE: 'Svezia',
  DEN: 'Danimarca',
  UKR: 'Ucraina',
  CMR: 'Camerun',
  CIV: "Costa d'Avorio",
  SSD: 'Sud Sudan',
  DOM: 'Rep. Dominicana',
  PUR: 'Porto Rico',
  NZL: 'Nuova Zelanda',
  ARM: 'Armenia',
  AZE: 'Azerbaigian',
  BAH: 'Bahamas',
  BAR: 'Barbados',
  CGO: 'Rep. del Congo',
  COD: 'RD del Congo',
  CPV: 'Capo Verde',
  CUB: 'Cuba',
  GAB: 'Gabon',
  GHA: 'Ghana',
  GUI: 'Guinea',
  IRI: 'Iran',
  IRL: 'Irlanda',
  ISL: 'Islanda',
  JAM: 'Giamaica',
  LBN: 'Libano',
  MAD: 'Madagascar',
  MEX: 'Messico',
  MLI: 'Mali',
  NOR: 'Norvegia',
  RSA: 'Sudafrica',
  SVK: 'Slovacchia',
  TOG: 'Togo',
  URU: 'Uruguay',
  ALG: 'Algeria',
  AUT: 'Austria',
  BEN: 'Benin',
  CAF: 'Rep. Centrafricana',
  CHN: 'Cina',
  COL: 'Colombia',
  EGY: 'Egitto',
  GAM: 'Gambia',
  GRN: 'Grenada',
  JPN: 'Giappone',
  LCA: 'Santa Lucia',
  IRN: 'Iran',
  BRB: 'Barbados',
  CHI: 'Cile',
  SUI: 'Svizzera',
  MAR: 'Marocco',
  BLR: 'Bielorussia',
  HAI: 'Haiti',
  POR: 'Portogallo',
  ISV: 'Isole Vergini Americane',
  RUS: 'Russia',
  PAN: 'Panama',
  ADR: 'Lega Adriatica',
};

interface CountryFlagProps {
  nationality: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const CountryFlag: React.FC<CountryFlagProps> = ({
  nationality,
  size = 'sm',
  className = '',
}) => {
  const code = nationality.toUpperCase();
  const label = COUNTRY_NAMES[code] ?? code;
  const dims =
    size === 'lg'
      ? { w: 32, h: 22 }
      : size === 'md'
      ? { w: 24, h: 17 }
      : { w: 20, h: 14 };

  const renderFlagContent = () => {
    switch (code) {
      case 'ITA':
        return (
          <>
            <rect width="10" height="21" x="0" y="0" fill="#009246" />
            <rect width="10" height="21" x="10" y="0" fill="#FFFFFF" />
            <rect width="10" height="21" x="20" y="0" fill="#CE2B37" />
          </>
        );
      case 'FRA':
        return (
          <>
            <rect width="10" height="21" x="0" y="0" fill="#0055A4" />
            <rect width="10" height="21" x="10" y="0" fill="#FFFFFF" />
            <rect width="10" height="21" x="20" y="0" fill="#EF4135" />
          </>
        );
      case 'GER':
        return (
          <>
            <rect width="30" height="7" x="0" y="0" fill="#111111" />
            <rect width="30" height="7" x="0" y="7" fill="#DD0000" />
            <rect width="30" height="7" x="0" y="14" fill="#FFCE00" />
          </>
        );
      case 'LTU':
        return (
          <>
            <rect width="30" height="7" x="0" y="0" fill="#FDB913" />
            <rect width="30" height="7" x="0" y="7" fill="#006A44" />
            <rect width="30" height="7" x="0" y="14" fill="#C1272D" />
          </>
        );
      case 'ESP':
        return (
          <>
            <rect width="30" height="5.5" x="0" y="0" fill="#AA151B" />
            <rect width="30" height="10" x="0" y="5.5" fill="#F1BF00" />
            <rect width="30" height="5.5" x="0" y="15.5" fill="#AA151B" />
            <rect width="3.5" height="5" x="6.5" y="8" rx="0.8" fill="#AA151B" />
          </>
        );
      case 'ARG':
        return (
          <>
            <rect width="30" height="7" x="0" y="0" fill="#74ACDF" />
            <rect width="30" height="7" x="0" y="7" fill="#FFFFFF" />
            <rect width="30" height="7" x="0" y="14" fill="#74ACDF" />
            <circle cx="15" cy="10.5" r="2.2" fill="#F6B40E" />
          </>
        );
      case 'LAT':
        return (
          <>
            <rect width="30" height="8.5" x="0" y="0" fill="#9E3039" />
            <rect width="30" height="4" x="0" y="8.5" fill="#FFFFFF" />
            <rect width="30" height="8.5" x="0" y="12.5" fill="#9E3039" />
          </>
        );
      case 'SRB':
        return (
          <>
            <rect width="30" height="7" x="0" y="0" fill="#C6363C" />
            <rect width="30" height="7" x="0" y="7" fill="#0C4076" />
            <rect width="30" height="7" x="0" y="14" fill="#FFFFFF" />
            <rect width="4" height="7" x="7" y="6.5" rx="1" fill="#F5C542" />
          </>
        );
      case 'CRO':
        return (
          <>
            <rect width="30" height="7" x="0" y="0" fill="#FF0000" />
            <rect width="30" height="7" x="0" y="7" fill="#FFFFFF" />
            <rect width="30" height="7" x="0" y="14" fill="#171796" />
            <rect width="5" height="6" x="12.5" y="7" rx="0.8" fill="#FF0000" />
            <rect width="2.5" height="3" x="12.5" y="7" fill="#FFFFFF" />
            <rect width="2.5" height="3" x="15" y="10" fill="#FFFFFF" />
          </>
        );
      case 'ADR':
        return (
          <>
            <rect width="30" height="21" fill="#0B3C6F" />
            <path d="M0 14 Q5 10.5 10 14 T20 14 T30 14 V21 H0 Z" fill="#38BDF8" />
            <circle cx="15" cy="7.5" r="4" fill="#F97316" />
            <path d="M11 7.5 H19 M15 3.5 V11.5" stroke="#0B3C6F" strokeWidth="0.7" />
          </>
        );
      case 'SLO':
        return (
          <>
            <rect width="30" height="7" x="0" y="0" fill="#FFFFFF" />
            <rect width="30" height="7" x="0" y="7" fill="#005DA4" />
            <rect width="30" height="7" x="0" y="14" fill="#ED1C24" />
            <rect width="4.5" height="5.5" x="6" y="4.5" rx="1" fill="#005DA4" stroke="#FFFFFF" strokeWidth="0.6" />
          </>
        );
      case 'GRE':
        return (
          <>
            <rect width="30" height="21" fill="#0D5EAF" />
            <rect width="30" height="2.4" y="2.4" fill="#FFFFFF" />
            <rect width="30" height="2.4" y="7.2" fill="#FFFFFF" />
            <rect width="30" height="2.4" y="12" fill="#FFFFFF" />
            <rect width="30" height="2.4" y="16.8" fill="#FFFFFF" />
            <rect width="12" height="11.5" x="0" y="0" fill="#0D5EAF" />
            <rect width="12" height="2.4" x="0" y="4.5" fill="#FFFFFF" />
            <rect width="2.4" height="11.5" x="4.8" y="0" fill="#FFFFFF" />
          </>
        );
      case 'USA':
        return (
          <>
            <rect width="30" height="21" fill="#B22234" />
            <rect width="30" height="2.2" y="2.2" fill="#FFFFFF" />
            <rect width="30" height="2.2" y="6.6" fill="#FFFFFF" />
            <rect width="30" height="2.2" y="11" fill="#FFFFFF" />
            <rect width="30" height="2.2" y="15.4" fill="#FFFFFF" />
            <rect width="13.5" height="11.5" x="0" y="0" fill="#3C3B6E" />
            <circle cx="3.5" cy="3" r="0.8" fill="#FFFFFF" />
            <circle cx="7" cy="3" r="0.8" fill="#FFFFFF" />
            <circle cx="10.5" cy="3" r="0.8" fill="#FFFFFF" />
            <circle cx="5.2" cy="6" r="0.8" fill="#FFFFFF" />
            <circle cx="8.8" cy="6" r="0.8" fill="#FFFFFF" />
            <circle cx="3.5" cy="9" r="0.8" fill="#FFFFFF" />
            <circle cx="7" cy="9" r="0.8" fill="#FFFFFF" />
            <circle cx="10.5" cy="9" r="0.8" fill="#FFFFFF" />
          </>
        );
      case 'BRA':
        return (
          <>
            <rect width="30" height="21" fill="#009B3A" />
            <polygon points="15,2.5 27,10.5 15,18.5 3,10.5" fill="#FEDF00" />
            <circle cx="15" cy="10.5" r="4" fill="#002776" />
          </>
        );
      case 'MNE':
        return (
          <>
            <rect width="30" height="21" fill="#C40308" stroke="#D4AF37" strokeWidth="2.2" />
            <circle cx="15" cy="10.5" r="4" fill="#D4AF37" />
          </>
        );
      case 'CAN':
        return (
          <>
            <rect width="7.5" height="21" x="0" y="0" fill="#FF0000" />
            <rect width="15" height="21" x="7.5" y="0" fill="#FFFFFF" />
            <rect width="7.5" height="21" x="22.5" y="0" fill="#FF0000" />
            <polygon points="15,5 16.5,9 19.5,9 17,11.5 18,15 15,13 12,15 13,11.5 10.5,9 13.5,9" fill="#FF0000" />
          </>
        );
      case 'AUS':
        return (
          <>
            <rect width="30" height="21" fill="#00008B" />
            <rect width="13" height="10" x="0" y="0" fill="#012169" />
            <rect width="13" height="2" x="0" y="4" fill="#FFFFFF" />
            <rect width="2" height="10" x="5.5" y="0" fill="#FFFFFF" />
            <circle cx="22" cy="6" r="1.3" fill="#FFFFFF" />
            <circle cx="25" cy="11" r="1.3" fill="#FFFFFF" />
            <circle cx="20" cy="15" r="1.3" fill="#FFFFFF" />
            <circle cx="6.5" cy="15" r="1.8" fill="#FFFFFF" />
          </>
        );
      case 'NGA':
        return (
          <>
            <rect width="10" height="21" x="0" y="0" fill="#008751" />
            <rect width="10" height="21" x="10" y="0" fill="#FFFFFF" />
            <rect width="10" height="21" x="20" y="0" fill="#008751" />
          </>
        );
      case 'BUL':
        return (
          <>
            <rect width="30" height="7" x="0" y="0" fill="#FFFFFF" />
            <rect width="30" height="7" x="0" y="7" fill="#00966E" />
            <rect width="30" height="7" x="0" y="14" fill="#D62612" />
          </>
        );
      case 'CYP':
        return (
          <>
            <rect width="30" height="21" fill="#FFFFFF" />
            <ellipse cx="15" cy="10" rx="6.5" ry="4" fill="#D57800" />
            <rect width="10" height="1.5" x="10" y="15.5" rx="0.7" fill="#4E5B31" />
          </>
        );
      case 'SEN':
        return (
          <>
            <rect width="10" height="21" x="0" y="0" fill="#00853F" />
            <rect width="10" height="21" x="10" y="0" fill="#FDEF42" />
            <rect width="10" height="21" x="20" y="0" fill="#E31B23" />
            <circle cx="15" cy="10.5" r="2.2" fill="#00853F" />
          </>
        );
      case 'TUR':
        return (
          <>
            <rect width="30" height="21" fill="#E30A17" />
            <circle cx="12.5" cy="10.5" r="4.8" fill="#FFFFFF" />
            <circle cx="13.8" cy="10.5" r="3.8" fill="#E30A17" />
            <circle cx="18.2" cy="10.5" r="1.4" fill="#FFFFFF" />
          </>
        );
      case 'MKD':
        return (
          <>
            <rect width="30" height="21" fill="#D20000" />
            <line x1="0" y1="0" x2="30" y2="21" stroke="#FFE600" strokeWidth="2.5" />
            <line x1="30" y1="0" x2="0" y2="21" stroke="#FFE600" strokeWidth="2.5" />
            <line x1="15" y1="0" x2="15" y2="21" stroke="#FFE600" strokeWidth="2" />
            <line x1="0" y1="10.5" x2="30" y2="10.5" stroke="#FFE600" strokeWidth="2" />
            <circle cx="15" cy="10.5" r="3.6" fill="#FFE600" stroke="#D20000" strokeWidth="0.9" />
          </>
        );
      case 'ANG':
        return (
          <>
            <rect width="30" height="10.5" x="0" y="0" fill="#CC092F" />
            <rect width="30" height="10.5" x="0" y="10.5" fill="#111111" />
            <circle cx="15" cy="10.5" r="3.4" fill="none" stroke="#FFCB00" strokeWidth="1.4" />
          </>
        );
      case 'POL':
        return (
          <>
            <rect width="30" height="10.5" x="0" y="0" fill="#FFFFFF" />
            <rect width="30" height="10.5" x="0" y="10.5" fill="#DC143C" />
          </>
        );
      case 'UKR':
        return (
          <>
            <rect width="30" height="10.5" x="0" y="0" fill="#005BBB" />
            <rect width="30" height="10.5" x="0" y="10.5" fill="#FFD500" />
          </>
        );
      case 'BEL':
        return (
          <>
            <rect width="10" height="21" x="0" y="0" fill="#111111" />
            <rect width="10" height="21" x="10" y="0" fill="#FDDA24" />
            <rect width="10" height="21" x="20" y="0" fill="#EF3340" />
          </>
        );
      case 'NED':
        return (
          <>
            <rect width="30" height="7" x="0" y="0" fill="#AE1C28" />
            <rect width="30" height="7" x="0" y="7" fill="#FFFFFF" />
            <rect width="30" height="7" x="0" y="14" fill="#21468B" />
          </>
        );
      case 'HUN':
        return (
          <>
            <rect width="30" height="7" x="0" y="0" fill="#CD2A3E" />
            <rect width="30" height="7" x="0" y="7" fill="#FFFFFF" />
            <rect width="30" height="7" x="0" y="14" fill="#436F4D" />
          </>
        );
      case 'EST':
        return (
          <>
            <rect width="30" height="7" x="0" y="0" fill="#0072CE" />
            <rect width="30" height="7" x="0" y="7" fill="#111111" />
            <rect width="30" height="7" x="0" y="14" fill="#FFFFFF" />
          </>
        );
      case 'ROU':
        return (
          <>
            <rect width="10" height="21" x="0" y="0" fill="#002B7F" />
            <rect width="10" height="21" x="10" y="0" fill="#FCD116" />
            <rect width="10" height="21" x="20" y="0" fill="#CE1126" />
          </>
        );
      case 'FIN':
        return (
          <>
            <rect width="30" height="21" fill="#FFFFFF" />
            <rect width="4.5" height="21" x="8" y="0" fill="#003580" />
            <rect width="30" height="4.5" x="0" y="8.25" fill="#003580" />
          </>
        );
      case 'SWE':
        return (
          <>
            <rect width="30" height="21" fill="#006AA7" />
            <rect width="4" height="21" x="8" y="0" fill="#FECC00" />
            <rect width="30" height="4" x="0" y="8.5" fill="#FECC00" />
          </>
        );
      case 'DEN':
        return (
          <>
            <rect width="30" height="21" fill="#C60C30" />
            <rect width="3.5" height="21" x="8.5" y="0" fill="#FFFFFF" />
            <rect width="30" height="3.5" x="0" y="8.75" fill="#FFFFFF" />
          </>
        );
      case 'ISR':
        return (
          <>
            <rect width="30" height="21" fill="#FFFFFF" />
            <rect width="30" height="2.6" x="0" y="2.2" fill="#0038B8" />
            <rect width="30" height="2.6" x="0" y="16.2" fill="#0038B8" />
            <polygon points="15,6.8 18.2,12.5 11.8,12.5" fill="none" stroke="#0038B8" strokeWidth="1" />
            <polygon points="15,14.2 18.2,8.5 11.8,8.5" fill="none" stroke="#0038B8" strokeWidth="1" />
          </>
        );
      case 'CZE':
        return (
          <>
            <rect width="30" height="10.5" x="0" y="0" fill="#FFFFFF" />
            <rect width="30" height="10.5" x="0" y="10.5" fill="#D7141A" />
            <polygon points="0,0 13,10.5 0,21" fill="#11457E" />
          </>
        );
      case 'BIH':
        return (
          <>
            <rect width="30" height="21" fill="#002395" />
            <polygon points="9,0 23,0 23,21" fill="#FECB00" />
          </>
        );
      case 'GEO':
        return (
          <>
            <rect width="30" height="21" fill="#FFFFFF" />
            <rect width="4" height="21" x="13" y="0" fill="#FF0000" />
            <rect width="30" height="4" x="0" y="8.5" fill="#FF0000" />
          </>
        );
      case 'CMR':
        return (
          <>
            <rect width="10" height="21" x="0" y="0" fill="#007A5E" />
            <rect width="10" height="21" x="10" y="0" fill="#CE1126" />
            <rect width="10" height="21" x="20" y="0" fill="#FCD116" />
            <circle cx="15" cy="10.5" r="2" fill="#FCD116" />
          </>
        );
      case 'CIV':
        return (
          <>
            <rect width="10" height="21" x="0" y="0" fill="#F77F00" />
            <rect width="10" height="21" x="10" y="0" fill="#FFFFFF" />
            <rect width="10" height="21" x="20" y="0" fill="#009E60" />
          </>
        );
      case 'GBR':
        return (
          <>
            <rect width="30" height="21" fill="#012169" />
            <line x1="0" y1="0" x2="30" y2="21" stroke="#FFFFFF" strokeWidth="3.5" />
            <line x1="30" y1="0" x2="0" y2="21" stroke="#FFFFFF" strokeWidth="3.5" />
            <line x1="0" y1="0" x2="30" y2="21" stroke="#C8102E" strokeWidth="1.5" />
            <line x1="30" y1="0" x2="0" y2="21" stroke="#C8102E" strokeWidth="1.5" />
            <rect width="6" height="21" x="12" y="0" fill="#FFFFFF" />
            <rect width="30" height="6" x="0" y="7.5" fill="#FFFFFF" />
            <rect width="3.5" height="21" x="13.25" y="0" fill="#C8102E" />
            <rect width="30" height="3.5" x="0" y="8.75" fill="#C8102E" />
          </>
        );
      default:
        return (
          <>
            <rect width="30" height="21" fill="#334155" />
            <text
              x="15"
              y="13.5"
              textAnchor="middle"
              fontSize="8"
              fontWeight="bold"
              fill="#F8FAFC"
            >
              {code.slice(0, 3)}
            </text>
          </>
        );
    }
  };

  return (
    <span
      title={label}
      className={`inline-flex items-center justify-center shrink-0 rounded-[3px] overflow-hidden ring-1 ring-white/15 shadow-xs ${className}`}
      style={{ width: dims.w, height: dims.h }}
    >
      <svg
        viewBox="0 0 30 21"
        width={dims.w}
        height={dims.h}
        aria-label={label}
        className="block"
      >
        {renderFlagContent()}
      </svg>
    </span>
  );
};

interface FormationBadgeProps {
  isItalianFormation: boolean;
  formationCountry?: string;
  nationality?: string;
  naturalizedNationality?: string;
  className?: string;
}

export const FormationBadge: React.FC<FormationBadgeProps> = ({
  isItalianFormation,
  formationCountry,
  nationality,
  naturalizedNationality,
  className = '',
}) => {
  const userLeagueId = useGameStore(
    (s) => s.career?.teams.find((t) => t.id === s.career?.userTeamId)?.leagueId
  );
  const localNat = getLocalCodeLabelForLeague(userLeagueId);
  const isAba = userLeagueId === ABA_LEAGUE_ID;

  if (naturalizedNationality && naturalizedNationality === localNat) {
    return (
      <span
        title={`Naturalizzato locale (${localNat})`}
        className={`inline-flex items-center px-1.5 py-0.5 rounded font-black text-[11px] tracking-wide uppercase border shrink-0 bg-emerald-500/15 text-emerald-300 border-emerald-500/35 ${className}`}
      >
        NAT
      </span>
    );
  }

  const playerDescriptor = {
    nationality: (nationality ?? 'USA') as Parameters<typeof isPlayerLocalForLeague>[0]['nationality'],
    naturalizedNationality: naturalizedNationality as Parameters<
      typeof isPlayerLocalForLeague
    >[0]['naturalizedNationality'],
    isItalianFormation,
    formationCountry: formationCountry as Parameters<
      typeof isPlayerLocalForLeague
    >[0]['formationCountry'],
  };

  const isLocal = isPlayerLocalForLeague(playerDescriptor, userLeagueId);

  if (isLocal) {
    if (nationality && nationality !== localNat && !isAba) {
      return (
        <span
          title={`Formazione Locale ${localNat} (${nationality})`}
          className={`inline-flex items-center px-1.5 py-0.5 rounded font-black text-[11px] tracking-wide uppercase border shrink-0 bg-sky-500/15 text-sky-300 border-sky-500/35 ${className}`}
        >
          FOR
        </span>
      );
    }
    return null;
  }

  const isEspRule = userLeagueId === 'ESP_ACB' || userLeagueId === 'ESP_FEB1';

  if (
    isEspRule &&
    nationality &&
    !isPlayerForeignForLeague(playerDescriptor, userLeagueId)
  ) {
    return null;
  }

  return (
    <span
      title={
        isEspRule
          ? `Extracomunitario (quota max 2 ${userLeagueId === 'ESP_ACB' ? 'ACB' : 'FEB'})`
          : isAba
          ? 'Giocatore Straniero (nessun limite in ABA League)'
          : `Giocatore Straniero (quota stranieri ${localNat})`
      }
      className={`inline-flex items-center px-1.5 py-0.5 rounded font-black text-[11px] tracking-wide uppercase border shrink-0 bg-amber-500/15 text-amber-300 border-amber-500/35 ${className}`}
    >
      {isEspRule ? 'EXT' : 'STR'}
    </span>
  );
};
