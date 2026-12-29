import React from 'react';
import {
  Building2,
  Coins,
  Flame,
  MapPin,
  Users,
  Wallet,
} from 'lucide-react';
import {
  computeArenaMatchdayEconomics,
  getArenaExpansionOffer,
  getTeamCash,
  normalizeClubFacilities,
} from '../engine/facilitiesEngine';
import { computeCoachTreeBonuses } from '../engine/managerSkillTree';
import { calculateWageBill, formatEuro } from '../engine/ratings';
import { computeLeagueStandings } from '../engine/seasonEngine';
import { useGameStore } from '../store/gameStore';
import { ClubBadge } from './ClubBadge';
import { ClubHallOfFameCard } from './facilities/ClubHallOfFameCard';
import { ClubIdentityCard } from './facilities/ClubIdentityCard';
import { FacilityUpgradesGrid } from './facilities/FacilityUpgradesGrid';
import { TicketingAndSponsorPanel } from './facilities/TicketingAndSponsorPanel';
import { PageHeader } from './PageHeader';

type ClubTab = 'facilities' | 'tickets' | 'identity' | 'history';

const CLUB_TABS: { id: ClubTab; label: string }[] = [
  { id: 'facilities', label: 'Impianti' },
  { id: 'tickets', label: 'Biglietti & Sponsor' },
  { id: 'identity', label: 'Identità & Colori' },
  { id: 'history', label: 'Storia & Maglie' },
];

export const FacilitiesView: React.FC = () => {
  const [tab, setTab] = React.useState<ClubTab>('facilities');
  const [heroLoaded, setHeroLoaded] = React.useState(false);
  const [heroMissing, setHeroMissing] = React.useState(false);
  const {
    career,
    upgradeFacility,
    expandArena,
    updateTicketPricing,
    renameClubArena,
    updateClubIdentity,
    selectSeasonSponsor,
    retireClubJersey,
    setActiveTab,
  } = useGameStore();

  if (!career) return null;

  const userTeam = career.teams.find((t) => t.id === career.userTeamId)!;
  const leagueId = userTeam.leagueId ?? 'ITA_LBA';
  const facilities = normalizeClubFacilities(
    userTeam.facilities,
    leagueId,
    userTeam.prestige
  );

  const wageBill = calculateWageBill(userTeam.roster);
  const freeCap = userTeam.budget - wageBill;
  const clubCash = getTeamCash(userTeam);
  const arenaOffer = getArenaExpansionOffer(
    userTeam,
    computeCoachTreeBonuses(career.managerProfile).facilityDiscountPct
  );

  const standings = computeLeagueStandings(career.teams, career.schedule, leagueId);
  const arenaEcon = computeArenaMatchdayEconomics({
    team: userTeam,
    standings,
  });

  const homeGamesTotal = career.schedule.filter(
    (g) => g.homeTeamId === userTeam.id
  ).length;

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Società & Infrastrutture"
        title="Club & Strutture"
        subtitle="Impianti, biglietti, sponsor e identità della società."
        right={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="fm-subcard px-3.5 py-2 rounded-xl text-xs flex items-center gap-2">
              <Wallet className="w-4 h-4 text-amber-400" />
              <span className="text-slate-400">Cassa Club:</span>
              <span className="font-mono font-extrabold text-amber-300">
                {formatEuro(clubCash)}
              </span>
            </div>
            <div className="fm-subcard px-3.5 py-2 rounded-xl text-xs flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-400" />
              <span className="text-slate-400">Cap Libero:</span>
              <span
                className={`font-mono font-extrabold ${
                  freeCap >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {formatEuro(freeCap)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('finances')}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              Bilancio &amp; Contratti
            </button>
          </div>
        }
      />

      {/* Broadcast Arena Hero Strip */}
      <div
        className="fm-panel rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden"
        style={{
          background: `linear-gradient(125deg, ${userTeam.primaryColor}40 0%, rgba(11, 18, 36, 0.96) 60%)`,
        }}
      >
        {!heroMissing && (
          <>
            <img
              src="/images/facilities/arena-hero.jpg"
              alt={userTeam.arena}
              onLoad={() => setHeroLoaded(true)}
              onError={() => setHeroMissing(true)}
              className={
                heroLoaded
                  ? 'absolute inset-0 w-full h-full object-cover opacity-40 pointer-events-none select-none'
                  : 'sr-only'
              }
            />
            {heroLoaded && (
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070b15]/90 via-[#070b15]/60 to-[#070b15]/85" />
            )}
          </>
        )}
        <div className="flex items-center gap-4 relative z-10">
          <ClubBadge
            shortName={userTeam.shortName}
            primaryColor={userTeam.primaryColor}
            secondaryColor={userTeam.secondaryColor}
            size="lg"
          />
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-orange-300 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              Impianto Ufficiale • Livello {facilities.arenaLevel}/5
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              {userTeam.arena}
            </h2>
            <div className="text-xs text-slate-300 mt-0.5 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {userTeam.city}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                Capienza:{' '}
                <b className="font-mono text-white">
                  {userTeam.arenaCapacity.toLocaleString('it-IT')}
                </b>{' '}
                posti
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 text-orange-300 font-bold">
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                {arenaEcon.atmosphereLabel} (+
                {(arenaEcon.homeCourtShotBonus * 100).toFixed(1)}% tiro in casa)
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center relative z-10">
          <div className="bg-slate-950/85 border border-white/10 rounded-xl px-3.5 py-2">
            <div className="text-[11px] text-slate-400 uppercase font-bold">
              Biglietto
            </div>
            <div className="font-mono text-base font-black text-orange-400">
              €{arenaEcon.ticketPrice}
            </div>
          </div>
          <div className="bg-slate-950/85 border border-white/10 rounded-xl px-3.5 py-2">
            <div className="text-[11px] text-slate-400 uppercase font-bold">
              Riempimento
            </div>
            <div className="font-mono text-base font-black text-sky-300">
              {Math.round(arenaEcon.occupancyRate * 100)}%
            </div>
          </div>
          <div className="bg-slate-950/85 border border-white/10 rounded-xl px-3.5 py-2">
            <div className="text-[11px] text-slate-400 uppercase font-bold">
              Netto / Gara
            </div>
            <div className="font-mono text-base font-black text-emerald-400">
              {formatEuro(arenaEcon.netMatchdayRevenuePerGame)}
            </div>
          </div>
        </div>
      </div>

      <div className="fm-tabs">
        {CLUB_TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`fm-tab ${tab === id ? 'fm-tab-active' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Le schede restano montate: prezzi e nomi non salvati non si perdono cambiando scheda */}
      <div className={tab === 'facilities' ? 'space-y-5' : 'hidden'}>
        {arenaOffer && (
          <div className="fm-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-orange-500/35">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 text-orange-400 bg-orange-500/15 border-orange-500/30">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">
                  Amplia il palazzetto a {arenaOffer.newCapacity.toLocaleString('it-IT')} posti
                </h3>
                <p className="text-xs text-slate-400">
                  Oggi ne ha {arenaOffer.currentCapacity.toLocaleString('it-IT')}, sotto la media
                  della categoria. Si paga dalla Cassa e più posti portano più incassi.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`font-mono text-sm font-extrabold ${
                  clubCash >= arenaOffer.cost ? 'text-white' : 'text-red-400'
                }`}
              >
                {formatEuro(arenaOffer.cost)}
              </span>
              <button
                type="button"
                disabled={clubCash < arenaOffer.cost}
                onClick={expandArena}
                className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors"
              >
                {clubCash >= arenaOffer.cost ? 'Amplia' : 'Cassa insufficiente'}
              </button>
            </div>
          </div>
        )}

        {/* 5 Infrastructures Grid */}
        <div className="space-y-2.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 px-1">
            Sviluppo Impianti Societari (Livelli 1–5)
          </div>
          <FacilityUpgradesGrid
            facilities={facilities}
            leagueId={userTeam.leagueId}
            freeCap={freeCap}
            onUpgrade={upgradeFacility}
          />
        </div>
      </div>

      <div className={tab === 'tickets' ? '' : 'hidden'}>
        {/* Ticketing Console + Arena Naming + Sponsor */}
        <TicketingAndSponsorPanel
          team={userTeam}
          standings={standings}
          homeGamesTotal={homeGamesTotal}
          savedTicketPrice={facilities.ticketPrice}
          savedStrategy={facilities.pricingStrategy}
          sponsorName={facilities.sponsorName}
          sponsorAnnualBonus={facilities.sponsorAnnualBonus}
          onSaveTicketing={updateTicketPricing}
          onRenameArena={renameClubArena}
          onSelectSponsor={selectSeasonSponsor}
        />
      </div>

      <div className={tab === 'identity' ? '' : 'hidden'}>
        {/* Identità & Colori Societari */}
        <ClubIdentityCard team={userTeam} onSaveIdentity={updateClubIdentity} />
      </div>

      <div className={tab === 'history' ? '' : 'hidden'}>
        {/* Hall of Fame, Record di Franchigia & Ritiro Maglie */}
        <ClubHallOfFameCard
          team={userTeam}
          career={career}
          onRetireJersey={retireClubJersey}
        />
      </div>
    </div>
  );
};
