import { Nationality } from '../types';
import type { RawTeamSeed } from './teams';

const coach = (firstName: string, lastName: string, nationality: Nationality) => ({
  firstName,
  lastName,
  nationality,
});

/** Allenatori 2026/27 di Winner League israeliana e ProA tedesca. */
const COACHES: Record<string, ReturnType<typeof coach>> = {
  eur_maccabi_tel_aviv: coach('Oded', 'Kattash', 'ISR'),
  eur_hapoel_tel_aviv: coach('Sergio', 'Scariolo', 'ITA'),
  eur_hapoel_jerusalem: coach('Saša', 'Obradović', 'SRB'),
  isr_rishon_lezion: coach('Guy', 'Kaplan', 'ISR'),
  isr_ness_ziona: coach('Paul', 'Corsaro', 'USA'),
  isr_hapoel_holon: coach('Shmulik', 'Brenner', 'ISR'),
  isr_bnei_herzliya: coach('Elishay', 'Kadir', 'ISR'),
  isr_maccabi_ashdod: coach('Dan', 'Katzir', 'ISR'),
  isr_galil_elion: coach('Idan', 'Avshalom', 'ISR'),
  isr_beer_sheva_dimona: coach('Doug', 'Spradley', 'USA'),
  isr_hapoel_haemek: coach('Guy', 'Goodes', 'ISR'),
  isr_hapoel_eilat: coach('Oren', 'Aharoni', 'ISR'),
  isr_maccabi_ramat_gan: coach('Elad', 'Hasin', 'ISR'),
  isr_kiryat_ata: coach('Eldad', 'Bentov', 'ISR'),
  proa_merlins_crailsheim: coach('Florian', 'Flabb', 'GER'),
  proa_kirchheim_knights: coach('Igor', 'Perović', 'SRB'),
  proa_academics_heidelberg: coach('Carlo', 'Finetti', 'ITA'),
  proa_giessen_46ers: coach('Branislav', 'Ignjatović', 'SRB'),
  proa_borde_baskets: coach('Achmadschah', 'Zazai', 'GER'),
  proa_bg_gottingen: coach('Mārtiņš', 'Gulbis', 'LAT'),
  proa_artland_dragons: coach('Hendrik', 'Gruhn', 'GER'),
  proa_tigers_tubingen: coach('Félix', 'Bañobre', 'ESP'),
  proa_paderborn_baskets: coach('Miloš', 'Stanković', 'SRB'),
  proa_eisbaren_bremerhaven: coach('Ferried', 'Naciri', 'GER'),
  proa_etb_miners: coach('Lars', 'Wendt', 'GER'),
  proa_karlsruhe_lions: coach('Demond', 'Greene', 'GER'),
  proa_bochum: coach('Álvaro', 'Paredes', 'ESP'),
  proa_koblenz: coach('Stephan', 'Dohrn', 'GER'),
  proa_nurnberg_falcons: coach('Tim', 'Black', 'USA'),
  proa_bayreuth: coach('Vincent', 'van Sliedregt', 'NED'),
  proa_rheinstars_koln: coach('Zoran', 'Kukić', 'GER'),
  proa_orange_academy: coach('Mehdy', 'Mary', 'FRA'),
};

export function getIsrProaClubCoach(teamId: string): ReturnType<typeof coach> | undefined {
  return COACHES[teamId];
}

/** Club nuovi: palazzetti e capienze reali, colori, budget e prestigio stimati. */
export const ISR_NEW_TEAMS: RawTeamSeed[] = [
  { id: 'isr_rishon_lezion', shortName: 'RIS', name: 'Maccabi Tapuzina Rishon LeZion', city: 'Rishon LeZion', arena: 'Beit Maccabi', arenaCapacity: 1620, budget: 2500000, prestige: 72, colors: ['#F97316', '#FFFFFF'] },
  { id: 'isr_ness_ziona', shortName: 'NZI', name: 'Ironi Hai Motors Ness Ziona', city: 'Ness Ziona', arena: 'Lev Hamoshava', arenaCapacity: 1200, budget: 2600000, prestige: 72, colors: ['#F97316', '#111827'] },
  { id: 'isr_hapoel_holon', shortName: 'HOL', name: 'Hapoel Maoz Daniel Holon', city: 'Holon', arena: 'Toto Arena', arenaCapacity: 5337, budget: 2500000, prestige: 73, colors: ['#7C3AED', '#FACC15'] },
  { id: 'isr_bnei_herzliya', shortName: 'HRZ', name: 'Bnei Penlink Herzliya', city: 'Herzliya', arena: 'Hayovel', arenaCapacity: 1240, budget: 2300000, prestige: 71, colors: ['#1D4ED8', '#FFFFFF'] },
  { id: 'isr_maccabi_ashdod', shortName: 'ASD', name: 'Maccabi Rotshtein Ashdod', city: 'Ashdod', arena: 'Hakirya Arena', arenaCapacity: 2057, budget: 2000000, prestige: 68, colors: ['#FACC15', '#1D4ED8'] },
  { id: 'isr_galil_elion', shortName: 'GEL', name: 'Hapoel Alfi Benedek Galil Elion', city: 'Alta Galilea', arena: 'Kfar Blum', arenaCapacity: 1306, budget: 1900000, prestige: 68, colors: ['#DC2626', '#FFFFFF'] },
  { id: 'isr_beer_sheva_dimona', shortName: 'BSD', name: 'Hapoel Altshuler Shaham Beer Sheva/Dimona', city: "Be'er Sheva", arena: 'The Shell Arena', arenaCapacity: 3009, budget: 2000000, prestige: 68, colors: ['#B91C1C', '#FFFFFF'] },
  { id: 'isr_hapoel_haemek', shortName: 'HAE', name: 'Hapoel Gilat Telecom Haemek', city: 'Gan Ner', arena: 'Haim Ohayon Hall', arenaCapacity: 2069, budget: 2000000, prestige: 69, colors: ['#DC2626', '#1E3A8A'] },
  { id: 'isr_hapoel_eilat', shortName: 'EIL', name: 'Hapoel Irony Eilat', city: 'Eilat', arena: 'Begin Arena', arenaCapacity: 1374, budget: 1900000, prestige: 68, colors: ['#EF4444', '#0EA5E9'] },
  { id: 'isr_maccabi_ramat_gan', shortName: 'RGA', name: 'Maccabi Cnaan Group Ramat Gan', city: 'Ramat Gan', arena: 'Zisman Arena', arenaCapacity: 1200, budget: 1700000, prestige: 66, colors: ['#1E40AF', '#FACC15'] },
  { id: 'isr_kiryat_ata', shortName: 'KAT', name: 'Ironi Lati Kiryat Ata', city: 'Kiryat Ata', arena: 'Remez Hall', arenaCapacity: 1000, budget: 1700000, prestige: 65, colors: ['#0EA5E9', '#111827'] },
];

export const GER_PROA_TEAMS: RawTeamSeed[] = [
  { id: 'proa_merlins_crailsheim', shortName: 'CRA', name: 'HAKRO Merlins Crailsheim', city: 'Crailsheim', arena: 'Arena Hohenlohe', arenaCapacity: 3000, budget: 1500000, prestige: 68, colors: ['#15803D', '#FFFFFF'] },
  { id: 'proa_kirchheim_knights', shortName: 'KIR', name: 'Kreisbau Kirchheim Knights', city: 'Kirchheim unter Teck', arena: 'Sporthalle Stadtmitte', arenaCapacity: 1800, budget: 1400000, prestige: 67, colors: ['#1D4ED8', '#FFFFFF'] },
  { id: 'proa_academics_heidelberg', shortName: 'HDB', name: 'MLP Academics Heidelberg', city: 'Heidelberg', arena: 'SNP dome', arenaCapacity: 4521, budget: 1700000, prestige: 69, colors: ['#1E3A8A', '#38BDF8'] },
  { id: 'proa_giessen_46ers', shortName: 'GIE', name: 'GIESSEN 46ers', city: 'Giessen', arena: 'Sporthalle Gießen-Ost', arenaCapacity: 3030, budget: 1350000, prestige: 66, colors: ['#DC2626', '#FFFFFF'] },
  { id: 'proa_borde_baskets', shortName: 'MAG', name: 'SBB Börde Baskets', city: 'Magdeburgo', arena: 'Wolfgang-Lakenmacher-Halle', arenaCapacity: 1502, budget: 1100000, prestige: 62, colors: ['#15803D', '#DC2626'] },
  { id: 'proa_bg_gottingen', shortName: 'GOT', name: 'BG Göttingen', city: 'Gottinga', arena: 'Sparkassen-Arena', arenaCapacity: 3447, budget: 1400000, prestige: 66, colors: ['#7C3AED', '#FFFFFF'] },
  { id: 'proa_artland_dragons', shortName: 'ART', name: 'Artland Dragons', city: 'Quakenbrück', arena: 'Artland-Arena', arenaCapacity: 3000, budget: 1200000, prestige: 64, colors: ['#B91C1C', '#111827'] },
  { id: 'proa_tigers_tubingen', shortName: 'TUB', name: 'WGV Tigers Tübingen', city: 'Tubinga', arena: 'Paul Horn-Arena', arenaCapacity: 3132, budget: 1300000, prestige: 65, colors: ['#FACC15', '#111827'] },
  { id: 'proa_paderborn_baskets', shortName: 'PAD', name: 'Paderborn Baskets', city: 'Paderborn', arena: 'Phoenix Contact Arena (Lemgo)', arenaCapacity: 5000, budget: 1100000, prestige: 62, colors: ['#1D4ED8', '#FACC15'] },
  { id: 'proa_eisbaren_bremerhaven', shortName: 'BHV', name: 'Eisbären Bremerhaven', city: 'Bremerhaven', arena: 'Stadthalle Bremerhaven', arenaCapacity: 3264, budget: 1200000, prestige: 64, colors: ['#0EA5E9', '#FFFFFF'] },
  { id: 'proa_etb_miners', shortName: 'ETB', name: 'ETB Miners', city: 'Essen', arena: 'Sporthalle am Hallo', arenaCapacity: 2578, budget: 1050000, prestige: 61, colors: ['#7C3AED', '#111827'] },
  { id: 'proa_karlsruhe_lions', shortName: 'KLR', name: 'PS Karlsruhe LIONS', city: 'Karlsruhe', arena: 'Europahalle', arenaCapacity: 3024, budget: 1100000, prestige: 62, colors: ['#DC2626', '#FACC15'] },
  { id: 'proa_bochum', shortName: 'BOC', name: 'VfL SparkassenStars Bochum', city: 'Bochum', arena: 'Bones Hands Arena', arenaCapacity: 1506, budget: 1050000, prestige: 61, colors: ['#1D4ED8', '#FFFFFF'] },
  { id: 'proa_koblenz', shortName: 'KOB', name: 'EPG Baskets Koblenz', city: 'Coblenza', arena: 'EPG Arena', arenaCapacity: 4022, budget: 1050000, prestige: 61, colors: ['#DC2626', '#1E3A8A'] },
  { id: 'proa_nurnberg_falcons', shortName: 'NUR', name: 'Nürnberg Falcons', city: 'Norimberga', arena: 'Kia Metropol Arena', arenaCapacity: 3992, budget: 1100000, prestige: 62, colors: ['#991B1B', '#111827'] },
  { id: 'proa_bayreuth', shortName: 'BAY', name: 'Medikamente per Klick Bayreuth', city: 'Bayreuth', arena: 'Oberfrankenhalle', arenaCapacity: 3150, budget: 1200000, prestige: 63, colors: ['#FACC15', '#111827'] },
  { id: 'proa_rheinstars_koln', shortName: 'RSK', name: 'RheinStars Köln', city: 'Colonia', arena: 'Motorworld Köln', arenaCapacity: 1550, budget: 1050000, prestige: 61, colors: ['#DC2626', '#FFFFFF'] },
  { id: 'proa_orange_academy', shortName: 'ORA', name: 'OrangeAcademy', city: 'Neu-Ulm', arena: 'OrangeCampus', arenaCapacity: 1594, budget: 950000, prestige: 58, colors: ['#F97316', '#FFFFFF'] },
];
