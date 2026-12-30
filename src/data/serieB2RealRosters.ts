import {
  computeAgeFromBirthDate,
  getSeasonAgeReferenceDate,
  parseBirthDateToItalian,
} from '../engine/calendarUtils';
import { Nationality, Position } from '../types';
import type { CustomPlayerTemplate } from '../services/editorDbService';

const RAW_SERIE_B2_PLAYERS_CSV = `teamId,teamName,leagueId,firstName,lastName,jerseyNumber,position,nationality,isItalianFormation,overall,birthDate
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Mattia,Orlandi,1,PG,ITA,True,49,N/D
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Matteo,Tapparo,3,SF,ITA,True,54,2004-01-01
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Alessandro,Curatola,5,SF,ITA,True,49,2003-01-01
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Matteo,Cassinerio,7,SF,ITA,True,49,2003-01-01
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Matteo,Dagri,8,SG,ITA,True,56,2005-01-01
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Francisco,Barbotti,10,PF,ITA,True,57,1998-01-01
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Matteo,Mina,14,SF,ITA,True,54,2002-01-01
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Guglielmo,Borsani,15,PF,ITA,True,54,2004-01-01
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Matteo,Airaghi,16,PF,ITA,True,58,1996-01-01
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Matteo,Rovera,18,SF,ITA,True,46,2008-01-01
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Giovanni,Romanò,20,SF,ITA,True,53,1998-01-01
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Shaquille,Hidalgo Quiroz,32,SG,ITA,True,56,1994-01-01
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Khadim,Gaye,34,C,ITA,True,50,1997-01-01
basket_7_laghi_gazzada,Basket 7 Laghi Gazzada,serie_b2_a,Giorgio,Gresta,35,SG,ITA,True,45,2008-01-01
basketball_gallarate,BasketBall Gallarate,serie_b2_a,Johan,Crafoord,0,PF,ITA,True,52,2000-01-01
basketball_gallarate,BasketBall Gallarate,serie_b2_a,Lorenzo,Cividati,1,PG,ITA,True,46,2008-01-01
basketball_gallarate,BasketBall Gallarate,serie_b2_a,Mattia,Meier,5,PG,ITA,True,55,2005-01-01
basketball_gallarate,BasketBall Gallarate,serie_b2_a,Matteo,Veronesi,6,PG,ITA,True,54,2006-01-01
basketball_gallarate,BasketBall Gallarate,serie_b2_a,Pietro,Nasini,7,PG,ITA,True,49,2000-01-01
basketball_gallarate,BasketBall Gallarate,serie_b2_a,Luca,Albique,10,C,ITA,True,55,1997-01-01
basketball_gallarate,BasketBall Gallarate,serie_b2_a,Giacomo,Bonavida,11,SG,ITA,True,58,2001-01-01
basketball_gallarate,BasketBall Gallarate,serie_b2_a,Filippo,Clerici,11,SG,ITA,True,56,2005-01-01
basketball_gallarate,BasketBall Gallarate,serie_b2_a,Edoardo,Pisati,14,C,ITA,True,49,2006-01-01
basketball_gallarate,BasketBall Gallarate,serie_b2_a,Matteo,Lunardi,24,SF,ITA,True,53,2006-01-01
basketball_gallarate,BasketBall Gallarate,serie_b2_a,Alessio,Paparella,34,SG,ITA,True,46,2007-01-01
basketball_gallarate,BasketBall Gallarate,serie_b2_a,Dusan,Ranitovic,88,PF,ITA,True,50,1995-01-01
basketball_gallarate,BasketBall Gallarate,serie_b2_a,Tyrus,Buckner,,PF,ITA,True,49,2002-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Riccardo,Vandini,1,PG,ITA,True,46,2007-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Filippo,De Giorgi,2,PG,ITA,True,45,2007-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Renato,Fonio Fracchia Gabriele,5,SG,ITA,True,45,2007-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Edoardo,Guarise,6,SG,ITA,True,57,2002-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Leon,Rossi Bellora,7,SG,ITA,True,50,2006-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Matteo,Macchi,8,SG,ITA,True,55,2004-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Remigio,Bellinaso,9,SG,ITA,True,48,2005-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Walter,Campeggi Riccardo,10,PF,ITA,True,55,1997-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Burak,Akartuna,11,PG,ITA,True,47,2005-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Leonardo,Torreggiani,12,PG,ITA,True,47,2004-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Jacopo,Ghezzi,13,C,ITA,True,50,1998-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Alessandro,Guizzardi,18,PF,ITA,True,52,2007-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Antonio,Valentini,20,PG,ITA,True,56,1999-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Robert,Di Sibio,33,SG,ITA,True,58,2000-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Filippo,Marchetti,39,SG,ITA,True,49,2003-01-01
bocconi_team_milano,Bocconi Team Milano,serie_b2_a,Edoardo,Fontana,41,SG,ITA,True,57,1998-01-01
campus_varese,Campus Varese,serie_b2_a,Gabriel,Basualdo Lautaro,1,SF,ITA,True,55,N/D
campus_varese,Campus Varese,serie_b2_a,Benicio,Dollberg Juan,2,SG,ITA,True,49,N/D
campus_varese,Campus Varese,serie_b2_a,Riccardo,Rossi,3,SF,ITA,True,50,N/D
campus_varese,Campus Varese,serie_b2_a,Angelo,Modanese,6,SF,ITA,True,53,N/D
campus_varese,Campus Varese,serie_b2_a,Tomas,Scola Rocchetti,11,SF,ITA,True,46,2007-01-01
campus_varese,Campus Varese,serie_b2_a,Riccardo,Alabiso,13,SF,ITA,True,55,N/D
campus_varese,Campus Varese,serie_b2_a,Robert,Kangur,14,SG,ITA,True,59,N/D
campus_varese,Campus Varese,serie_b2_a,Mattia,Reghenzani,20,SF,ITA,True,46,2007-01-01
campus_varese,Campus Varese,serie_b2_a,Santino,Prato Ivan,22,SF,ITA,True,58,2007-01-01
campus_varese,Campus Varese,serie_b2_a,Kevin,Acciari,23,C,ITA,True,50,2008-01-01
campus_varese,Campus Varese,serie_b2_a,Martino,Risi,37,SF,ITA,True,57,2008-01-01
campus_varese,Campus Varese,serie_b2_a,Pietro,Lazzati,38,SF,ITA,True,50,N/D
campus_varese,Campus Varese,serie_b2_a,Viggo,Rimdal,,SG,ITA,True,54,2007-01-01
campus_varese,Campus Varese,serie_b2_a,Giorgio,Tornese Francesco,,SF,ITA,True,49,N/D
campus_varese,Campus Varese,serie_b2_a,Joaquin,Villa Mauro,,SG,ITA,True,59,2004-01-01
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Ofure,Okadoh Lewis,1,SF,ITA,True,53,N/D
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Leonardo,Bottino,2,PF,ITA,True,49,N/D
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Filippo,Papale,4,PG,ITA,True,55,N/D
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Gabriele,Lastella,5,SF,ITA,True,58,2008-01-01
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Mario,Benzoni Daniele,6,PF,ITA,True,58,1980-01-01
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Youssouph,Badiane Laurent,7,SF,ITA,True,52,2007-01-01
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Giovanni,Granai,10,SG,ITA,True,55,2007-01-01
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Pietro,Cucco,11,SF,ITA,True,53,N/D
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Amir,Charfi,12,SF,ITA,True,53,2008-01-01
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Emanuel,Rios Eduardo,14,C,ITA,True,49,N/D
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Filippo,Scrazzolo,19,SF,ITA,True,49,N/D
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Bartolomeo,Moia Arvid,21,SG,ITA,True,48,N/D
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Gianmarco,Rossi,32,SF,ITA,True,50,N/D
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Paolo,Alberti,38,SF,ITA,True,50,2008-01-01
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Giulio,Costamagna,44,SF,ITA,True,48,N/D
college_basket_borgomanero,College Basket Borgomanero,serie_b2_a,Francesco,Bertero,66,SG,ITA,True,46,2007-01-01
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Luca,Morino,0,PG,ITA,True,46,N/D
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Elia,Andreutti,2,SF,ITA,True,47,1999-01-01
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Klim,Randazzo,3,SF,ITA,True,51,2007-01-01
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Alexander,Perez Daniel,4,SG,ITA,True,62,1997-01-01
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Leone,Lachello,7,PG,ITA,True,50,2008-01-01
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Kan,Puskas Kadosa,8,PG,ITA,True,45,2008-01-01
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,M.,Romagnoli Davide Francesco,9,SF,ITA,True,48,2005-01-01
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Federico,Sartore,10,SF,ITA,True,47,N/D
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Alessandro,Minnucci,11,SG,ITA,True,54,2007-01-01
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Francesco,Cellino,15,SF,ITA,True,45,2007-01-01
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Daniele,Conte,20,PG,ITA,True,47,N/D
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Leonardo,Ravera,21,SG,ITA,True,47,N/D
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Luca,Antonietti,23,PF,ITA,True,56,1994-01-01
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Carlo,Trigiani,24,SF,ITA,True,50,N/D
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Andrea,Percoco,27,C,ITA,True,52,N/D
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Marco,Portannese,28,SG,ITA,True,57,1989-01-01
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Wisdom,Okoro Ebosetale,34,C,ITA,True,54,2007-01-01
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Gregorio,Brussino,,SF,ITA,True,48,2006-01-01
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Majur,Pach Emmanuel Deng,,PF,ITA,True,47,N/D
don_bosco_crocetta,Don Bosco Crocetta,serie_b2_a,Tommaso,Tibaldi,,C,ITA,True,47,N/D
esperia_cagliari,Esperia Cagliari,serie_b2_a,Luca,Porcu,0,PG,ITA,True,45,2008-01-01
esperia_cagliari,Esperia Cagliari,serie_b2_a,Luca,Sanna,1,PG,ITA,True,54,2003-01-01
esperia_cagliari,Esperia Cagliari,serie_b2_a,Nicola,Manca,3,PF,ITA,True,53,2000-01-01
esperia_cagliari,Esperia Cagliari,serie_b2_a,Luigi,Cabriolu,5,SF,ITA,True,52,1999-01-01
esperia_cagliari,Esperia Cagliari,serie_b2_a,Giuseppe,Potì Alessandro,10,SG,ITA,True,58,1991-01-01
esperia_cagliari,Esperia Cagliari,serie_b2_a,Ezio,Gallizzi,12,SF,ITA,True,58,2000-01-01
esperia_cagliari,Esperia Cagliari,serie_b2_a,Daniele,Locci,15,SF,ITA,True,49,1994-01-01
esperia_cagliari,Esperia Cagliari,serie_b2_a,Jacopo,Corsi,20,SG,ITA,True,49,2005-01-01
esperia_cagliari,Esperia Cagliari,serie_b2_a,Mattia,Pacitto,22,PG,ITA,True,45,2007-01-01
esperia_cagliari,Esperia Cagliari,serie_b2_a,Tommaso,De Gregori,33,C,ITA,True,58,1998-01-01
esperia_cagliari,Esperia Cagliari,serie_b2_a,Illia,Tyrtyshnyk,34,SG,ITA,True,57,1998-01-01
esperia_cagliari,Esperia Cagliari,serie_b2_a,Simone,Pili,71,SF,ITA,True,49,2005-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,Alberto,Triassi,1,SG,ITA,True,57,2002-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,Vittorio,Iacorossi,6,SF,ITA,True,46,2008-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,Nicolò,Castellino,8,SG,ITA,True,57,2002-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,Paolo,Redaelli,9,PF,ITA,True,53,2004-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,Tommaso,Moscatelli,10,PG,ITA,True,52,2004-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,©,Martinoni Niccolò,14,PF,ITA,True,59,1989-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,Nicolò,Pellegrino,15,SG,ITA,True,50,2007-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,Ioan,Flueras Andrei,18,SF,ITA,True,50,2008-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,Riccardo,Demezzi,19,SF,ITA,True,45,2008-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,Francesco,Stentardo,22,PF,ITA,True,56,2003-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,Niccolò,Malaventura,25,SF,ITA,True,49,2005-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,Emanuele,Rosso,31,SF,ITA,True,53,2002-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,Karolis,Sapiega,33,PF,ITA,True,55,1999-01-01
monferrato_basket,Monferrato Basket,serie_b2_a,Gabriele,Ghidini,,PG,ITA,True,55,2006-01-01
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Andrea,Chouenkam,2,SF,ITA,True,54,N/D
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Luca,Lasalandra,3,SF,ITA,True,49,N/D
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Riccardo,Dozio,5,SF,ITA,True,49,N/D
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Tommaso,Finazzer Flory Filippo,8,SF,ITA,True,49,N/D
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Jacopo,Vogogna,9,SF,ITA,True,52,N/D
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Omar,Karem,10,PG,ITA,True,57,2007-01-01
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Souleymane,Niang,11,C,ITA,True,52,2007-01-01
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Frans,Chauveau Baptiste Henri,15,SF,ITA,True,46,2008-01-01
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Dorde,Gulic,16,PF,ITA,True,57,2008-01-01
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Franco,Bandirali Luca,20,SF,ITA,True,53,2008-01-01
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Farid,Compaore,21,SF,ITA,True,49,N/D
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Michele,Antelli,22,PG,ITA,True,54,1998-01-01
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Virgilio,Firpo,23,SF,ITA,True,52,N/D
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Leonardo,Nicolodi,25,SG,ITA,True,54,N/D
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Federico,Costaglione,32,SF,ITA,True,46,2008-01-01
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Carlo,Fumagalli,58,PG,ITA,True,57,1996-01-01
oleggio_magic_basket,Oleggio Magic Basket,serie_b2_a,Lucasz,Lysek,95,C,ITA,True,49,N/D
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Daniele,Bonacci,1,SF,ITA,True,45,2008-01-01
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Marco,Azzolini,2,SG,ITA,True,46,2006-01-01
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Carloluca,Malattia,3,SF,ITA,True,52,2007-01-01
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Tommaso,Giacomelli,4,SG,ITA,True,53,2006-01-01
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Davide,Cislaghi,5,SF,ITA,True,49,N/D
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Maria,Villa Francesco,7,PG,ITA,True,57,1997-01-01
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Gregorio,Meroni,8,PG,ITA,True,57,2005-01-01
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Luca,Sironi,11,SF,ITA,True,45,2008-01-01
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Matteo,Tagliabue,12,SF,ITA,True,49,N/D
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Filippo,Viceconti,13,C,ITA,True,49,N/D
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Guglielmo,Youssef,17,SG,ITA,True,57,2007-01-01
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Giacomo,Maspero,19,C,ITA,True,59,1992-01-01
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Fabrizio,Di Franco,22,SF,ITA,True,56,2006-01-01
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Fabio,Bigarella,24,C,ITA,True,53,2004-01-01
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Mathias,Padoan,34,SF,ITA,True,49,N/D
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Simone,Canepa,35,SF,ITA,True,49,N/D
pallacanestro_nervianese_191,Pallacanestro Nervianese 1919,serie_b2_a,Vittorio,Balconi,74,SG,ITA,True,46,2008-01-01
pallacanestro_pavia,Pallacanestro Pavia 1933,serie_b2_a,Gabriele,Pellegrini,0,SF,ITA,True,53,2002-01-01
pallacanestro_pavia,Pallacanestro Pavia 1933,serie_b2_a,Matteo,Zanetti,3,SF,ITA,True,57,2001-01-01
pallacanestro_pavia,Pallacanestro Pavia 1933,serie_b2_a,P.,Cortese Eugenio Fabrizio,4,C,ITA,True,49,2002-01-01
pallacanestro_pavia,Pallacanestro Pavia 1933,serie_b2_a,Filippo,Savio,5,SF,ITA,True,50,2005-01-01
pallacanestro_pavia,Pallacanestro Pavia 1933,serie_b2_a,Marco,Ammannato,9,PF,ITA,True,55,1988-01-01
pallacanestro_pavia,Pallacanestro Pavia 1933,serie_b2_a,Niccolò,Buzzone,10,SG,ITA,True,57,2002-01-01
pallacanestro_pavia,Pallacanestro Pavia 1933,serie_b2_a,Andrea,Quarisa,11,PF,ITA,True,49,1992-01-01
pallacanestro_pavia,Pallacanestro Pavia 1933,serie_b2_a,Luca,Fazzi,15,PG,ITA,True,55,2002-01-01
pallacanestro_pavia,Pallacanestro Pavia 1933,serie_b2_a,Pietro,Ballarin Chinellato,22,C,ITA,True,55,2004-01-01
pallacanestro_pavia,Pallacanestro Pavia 1933,serie_b2_a,Lorenzo,Neri,33,PF,ITA,True,57,2001-01-01
pallacanestro_pavia,Pallacanestro Pavia 1933,serie_b2_a,Jacopo,Cellerini,61,SF,ITA,True,53,2006-01-01
pallacanestro_pavia,Pallacanestro Pavia 1933,serie_b2_a,Alberto,Malattia,,SG,ITA,True,49,N/D
pallacanestro_pavia,Pallacanestro Pavia 1933,serie_b2_a,Federico,Migliavacca,,SF,ITA,True,45,2008-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Alessio,Fabris,4,SF,ITA,True,57,2006-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Stefano,Puggioni,5,PG,ITA,True,57,2005-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Avdiu,Fetah,6,C,ITA,True,55,2002-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Diego,Sahud Juan,7,SF,ITA,True,56,1994-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Enrico,Merella,12,PG,ITA,True,54,1996-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Matteo,Cabras,13,C,ITA,True,52,2002-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Enrico,Casu,14,PG,ITA,True,50,2005-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Gustavo,Musso Victorio,15,PG,ITA,True,51,1984-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Gioele,Busi,30,PF,ITA,True,46,2007-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Youssouf,Kamate,33,C,ITA,True,54,2006-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Yuri,Biolchini,45,SG,ITA,True,53,2002-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Andrea,Fadda,,SF,ITA,True,49,N/D
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Kostyantin,Nochovnyi,,PG,ITA,True,46,2008-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Riccardo,Perino,,SG,ITA,True,45,2008-01-01
pallacanestro_sennori,Pallacanestro Sennori,serie_b2_a,Hlib,Rud,,SF,ITA,True,46,2008-01-01
robur_saronno,Robur Saronno,serie_b2_a,Andrea,Panceri,00,SF,ITA,True,46,2008-01-01
robur_saronno,Robur Saronno,serie_b2_a,Claudio,Martinalli,1,SF,ITA,True,50,N/D
robur_saronno,Robur Saronno,serie_b2_a,Federico,Sironi,4,SF,ITA,True,50,N/D
robur_saronno,Robur Saronno,serie_b2_a,Matteo,Molteni,5,PG,ITA,True,59,2008-01-01
robur_saronno,Robur Saronno,serie_b2_a,Bogdan,Zimonjic,8,SG,ITA,True,51,2008-01-01
robur_saronno,Robur Saronno,serie_b2_a,Casian,Alexa Teodor,10,SF,ITA,True,49,N/D
robur_saronno,Robur Saronno,serie_b2_a,Nicolò,Gualdi,11,SG,ITA,True,51,2008-01-01
robur_saronno,Robur Saronno,serie_b2_a,Thomas,Acunzo,14,C,ITA,True,59,2008-01-01
robur_saronno,Robur Saronno,serie_b2_a,Riccardo,Pavese,15,C,ITA,True,51,2008-01-01
robur_saronno,Robur Saronno,serie_b2_a,Federico,Bagordo,16,SF,ITA,True,54,N/D
robur_saronno,Robur Saronno,serie_b2_a,Pietro,Redaelli,23,SG,ITA,True,51,2008-01-01
robur_saronno,Robur Saronno,serie_b2_a,Gabriele,Cozza,24,SG,ITA,True,49,N/D
robur_saronno,Robur Saronno,serie_b2_a,Maluil,Ring Bol Lual,94,PF,ITA,True,56,N/D
robur_saronno,Robur Saronno,serie_b2_a,Simone,Caglio,,PF,ITA,True,57,2002-01-01
robur_saronno,Robur Saronno,serie_b2_a,Pietro,Villa,,C,ITA,True,50,N/D
robur_saronno,Robur Saronno,serie_b2_a,Lorenzo,Zotti Pavlovic,,PG,ITA,True,51,N/D
varese_academy,Varese Academy,serie_b2_a,Samuele,Slimani Virgilio,0,SF,ITA,True,46,2007-01-01
varese_academy,Varese Academy,serie_b2_a,Marco,Franceschet,1,SF,ITA,True,54,2008-01-01
varese_academy,Varese Academy,serie_b2_a,Mirko,Ghidini,2,SF,ITA,True,46,2008-01-01
varese_academy,Varese Academy,serie_b2_a,Babacar,Sarr Elhadji,4,PF,ITA,True,49,N/D
varese_academy,Varese Academy,serie_b2_a,Giacomo,Vanoni,5,SF,ITA,True,49,N/D
varese_academy,Varese Academy,serie_b2_a,Benjamen,Nantah,6,PG,ITA,True,59,2006-01-01
varese_academy,Varese Academy,serie_b2_a,Mattia,Ferazzi,7,PF,ITA,True,46,2008-01-01
varese_academy,Varese Academy,serie_b2_a,Daniele,Piccoli,8,SF,ITA,True,53,2008-01-01
varese_academy,Varese Academy,serie_b2_a,Giulio,Poloni,10,PG,ITA,True,52,2006-01-01
varese_academy,Varese Academy,serie_b2_a,Stefano,Bosio,11,SF,ITA,True,52,2007-01-01
varese_academy,Varese Academy,serie_b2_a,Alberto,Maccari,12,PG,ITA,True,49,N/D
varese_academy,Varese Academy,serie_b2_a,Denis,Mounbel,13,SG,ITA,True,53,2008-01-01
varese_academy,Varese Academy,serie_b2_a,Lotti,Ango Georges,15,SF,ITA,True,49,N/D
varese_academy,Varese Academy,serie_b2_a,Alessandro,Biaggini,18,PF,ITA,True,55,2004-01-01
varese_academy,Varese Academy,serie_b2_a,Mathias,Feliz Torres,21,SF,ITA,True,49,N/D
varese_academy,Varese Academy,serie_b2_a,Mattia,Verona,22,SF,ITA,True,53,N/D
varese_academy,Varese Academy,serie_b2_a,Brad,Ewanke Ronny,23,SF,ITA,True,59,2008-01-01
varese_academy,Varese Academy,serie_b2_a,Pietro,Schembri,26,SF,ITA,True,49,N/D
varese_academy,Varese Academy,serie_b2_a,Alessandro,Pinzi,35,SG,ITA,True,45,2006-01-01
varese_academy,Varese Academy,serie_b2_a,Alberto,Guiducci,44,SG,ITA,True,56,2007-01-01
virtus_cermenate,Virtus Cermenate,serie_b2_a,Giulio,Romussi,3,SF,ITA,True,45,2008-01-01
virtus_cermenate,Virtus Cermenate,serie_b2_a,Edoardo,Pirovano,4,PF,ITA,True,50,2006-01-01
virtus_cermenate,Virtus Cermenate,serie_b2_a,Giacomo,Bargna,6,SF,ITA,True,53,2007-01-01
virtus_cermenate,Virtus Cermenate,serie_b2_a,Nicolò,Olgiati,8,PF,ITA,True,49,N/D
virtus_cermenate,Virtus Cermenate,serie_b2_a,Simone,Verga Phuwin,9,SG,ITA,True,54,2003-01-01
virtus_cermenate,Virtus Cermenate,serie_b2_a,Romeo,Ciccarelli,10,SG,ITA,True,57,2003-01-01
virtus_cermenate,Virtus Cermenate,serie_b2_a,Davide,Peri,11,SG,ITA,True,55,2000-01-01
virtus_cermenate,Virtus Cermenate,serie_b2_a,Davide,Tresso,12,SF,ITA,True,58,2000-01-01
virtus_cermenate,Virtus Cermenate,serie_b2_a,Maria,Lucchini Andrea,14,SF,ITA,True,57,2000-01-01
virtus_cermenate,Virtus Cermenate,serie_b2_a,Matteo,Carioni,16,PF,ITA,True,49,2004-01-01
virtus_cermenate,Virtus Cermenate,serie_b2_a,Maria,Torriani Luca,18,PF,ITA,True,52,1997-01-01
virtus_cermenate,Virtus Cermenate,serie_b2_a,Ettore,Molin Leonardo,20,PF,ITA,True,53,2002-01-01
virtus_cermenate,Virtus Cermenate,serie_b2_a,Tommaso,Carlotta,,SF,ITA,True,49,N/D
virtus_cermenate,Virtus Cermenate,serie_b2_a,Philip,Colombo Daniele,,PG,ITA,True,45,2007-01-01
virtus_cermenate,Virtus Cermenate,serie_b2_a,Andrea,Mammone,,C,ITA,True,49,N/D
virtus_cermenate,Virtus Cermenate,serie_b2_a,Ivan,Terzaghi,,PG,ITA,True,49,N/D
basket_iseo,Basket Iseo,serie_b2_b,Giacomo,Veronesi,0,SG,ITA,True,54,2001-01-01
basket_iseo,Basket Iseo,serie_b2_b,Andrea,Nespoli,5,SG,ITA,True,49,2006-01-01
basket_iseo,Basket Iseo,serie_b2_b,Alessandro,Procacci,6,PG,ITA,True,55,1994-01-01
basket_iseo,Basket Iseo,serie_b2_b,Giovanni,Santi,7,SF,ITA,True,53,2004-01-01
basket_iseo,Basket Iseo,serie_b2_b,Santiago,Mazza,9,SF,ITA,True,59,2001-01-01
basket_iseo,Basket Iseo,serie_b2_b,Ferdi,Bedini,10,PG,ITA,True,57,1999-01-01
basket_iseo,Basket Iseo,serie_b2_b,Alessandro,Spatti,12,C,ITA,True,57,1995-01-01
basket_iseo,Basket Iseo,serie_b2_b,Stefano,Sterzi,13,SF,ITA,True,45,2008-01-01
basket_iseo,Basket Iseo,serie_b2_b,Paolo,Paci,15,C,ITA,True,56,1990-01-01
basket_iseo,Basket Iseo,serie_b2_b,Andrea,Lochis,17,PG,ITA,True,45,2007-01-01
basket_iseo,Basket Iseo,serie_b2_b,Alberto,Reghenzi,18,SF,ITA,True,53,2006-01-01
basket_iseo,Basket Iseo,serie_b2_b,Francesco,Nani,19,SG,ITA,True,45,2007-01-01
basket_iseo,Basket Iseo,serie_b2_b,Simone,Galeazzi,30,SF,ITA,True,45,2008-01-01
basket_iseo,Basket Iseo,serie_b2_b,Gabriele,Consonni,44,PG,ITA,True,45,2006-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Luigi,Sergio,3,SF,ITA,True,57,1988-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Leonardo,Suttora,5,PG,ITA,True,48,N/D
bottanuco_basket,Bottanuco Basket,serie_b2_b,Leonardo,Presotto,7,SF,ITA,True,55,2007-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Matteo,Turelli,8,C,ITA,True,58,1997-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Gianmarco,Conte,10,PG,ITA,True,49,1997-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Davide,Todeschini,13,PG,ITA,True,56,1993-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Davide,Ronchi,16,SF,ITA,True,45,2007-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Riccardo,Forini,17,SG,ITA,True,50,2008-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Morris,Colombo,20,PF,ITA,True,48,1998-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Davide,Galbusera,21,PF,ITA,True,45,2008-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Matteo,Franco,25,SG,ITA,True,56,2001-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Giovanni,Ercolani,32,PG,ITA,True,52,2007-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Flavio,Pirola,52,SF,ITA,True,58,2003-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Roberto,Mercante Jacopo,,PF,ITA,True,49,1990-01-01
bottanuco_basket,Bottanuco Basket,serie_b2_b,Emanuele,Sirtori,,C,ITA,True,49,1994-01-01
bt1995_pizzighettone,BT1995 Pizzighettone,serie_b2_b,Giona,Coti Zelati,0,SF,ITA,True,46,2007-01-01
bt1995_pizzighettone,BT1995 Pizzighettone,serie_b2_b,Matteo,Tommasetto,3,SF,ITA,True,55,2001-01-01
bt1995_pizzighettone,BT1995 Pizzighettone,serie_b2_b,Daniele,Ciaramella,4,SG,ITA,True,55,1998-01-01
bt1995_pizzighettone,BT1995 Pizzighettone,serie_b2_b,Francesco,Tedoldi,7,PG,ITA,True,53,2005-01-01
bt1995_pizzighettone,BT1995 Pizzighettone,serie_b2_b,Sadikh,Ndiaye Ababacar,8,PF,ITA,True,55,1990-01-01
bt1995_pizzighettone,BT1995 Pizzighettone,serie_b2_b,Edoardo,Corradossi,10,SF,ITA,True,54,2003-01-01
bt1995_pizzighettone,BT1995 Pizzighettone,serie_b2_b,Leonardo,Beghini,12,SF,ITA,True,56,2003-01-01
bt1995_pizzighettone,BT1995 Pizzighettone,serie_b2_b,Lorenzo,Segala,13,SF,ITA,True,54,2002-01-01
bt1995_pizzighettone,BT1995 Pizzighettone,serie_b2_b,Michele,Zava,14,PF,ITA,True,48,N/D
bt1995_pizzighettone,BT1995 Pizzighettone,serie_b2_b,Bryan,Giannetti,16,PG,ITA,True,53,N/D
bt1995_pizzighettone,BT1995 Pizzighettone,serie_b2_b,Mattia,Abatemattei,18,SG,ITA,True,45,2008-01-01
bt1995_pizzighettone,BT1995 Pizzighettone,serie_b2_b,Michele,Tolasi,20,PG,ITA,True,49,2001-01-01
bt1995_pizzighettone,BT1995 Pizzighettone,serie_b2_b,Marcello,Piccoli,42,PF,ITA,True,58,1999-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Sebastiano,Perin,1,SG,ITA,True,56,1996-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Daniel,Sertic,2,PF,ITA,True,53,2007-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Tweneboa,Sackey Samuel,4,C,ITA,True,53,2001-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Jacopo,Fait Dalla Nese,5,SG,ITA,True,45,2007-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Mattia,De Biasi,8,PG,ITA,True,45,2008-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Peter,Devetta,9,PF,ITA,True,52,2007-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Matteo,Natali,10,SF,ITA,True,52,2007-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Pietro,Sara,11,PG,ITA,True,53,2006-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Alessandro,Birsa,17,SF,ITA,True,49,N/D
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Tobia,Venturini,18,PF,ITA,True,49,2002-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Lamine,Kaba-fofana Mohamed,22,PF,ITA,True,58,1998-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Noah,Giacchè,25,PG,ITA,True,58,2001-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Sami,Sanad,27,PF,ITA,True,54,1998-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Charlie,Toffetchi,28,C,ITA,True,49,N/D
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Enrico,Micalich,33,SF,ITA,True,56,2004-01-01
dinamo_gorizia,Dinamo Gorizia,serie_b2_b,Gabriele,Ballandini,,SG,ITA,True,49,N/D
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Marco,Bacchin,3,PG,ITA,True,58,1997-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Federico,Gallo,4,PG,ITA,True,54,2000-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Nicholas,Vidrini Sasha,6,SG,ITA,True,52,2001-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Piero,Trentin,10,PF,ITA,True,49,N/D
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Matteo,Mazza,11,SF,ITA,True,45,2008-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Erik,Gustin,14,SF,ITA,True,55,2005-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Giulio,Casagrande,15,SF,ITA,True,58,1993-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Giacomo,Clapiz,16,SF,ITA,True,46,2006-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Giorgio,Romanin,20,PG,ITA,True,54,2003-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Tim,Skerbec,22,PF,ITA,True,57,1993-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Tommaso,Sansa,23,SF,ITA,True,45,2008-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Leonardo,Biancotto,24,PG,ITA,True,55,2002-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Umberto,Romanin,25,PG,ITA,True,46,2007-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Alessandro,Scialpi,26,C,ITA,True,45,2007-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Davide,Bassi,,PG,ITA,True,45,2007-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Emiel,Hammink,,PF,ITA,True,45,2008-01-01
falconstar_monfalcone,Falconstar Monfalcone,serie_b2_b,Samuele,Maggiore,,SG,ITA,True,45,2008-01-01
jadran_trieste,Jadran Trieste,serie_b2_b,Maximilian,Ban,00,PG,ITA,True,48,N/D
jadran_trieste,Jadran Trieste,serie_b2_b,Igor,Stjepanovic,2,SF,ITA,True,58,2008-01-01
jadran_trieste,Jadran Trieste,serie_b2_b,Matija,Batich,4,PG,ITA,True,53,1994-01-01
jadran_trieste,Jadran Trieste,serie_b2_b,Sasa,Grgic,5,PF,ITA,True,49,N/D
jadran_trieste,Jadran Trieste,serie_b2_b,Marco,Pieri,8,C,ITA,True,52,2002-01-01
jadran_trieste,Jadran Trieste,serie_b2_b,Iacopo,Demarchi,9,PG,ITA,True,56,1999-01-01
jadran_trieste,Jadran Trieste,serie_b2_b,Aco,Mandic,14,C,ITA,True,58,1984-01-01
jadran_trieste,Jadran Trieste,serie_b2_b,Gianmarco,Gobbato,15,PF,ITA,True,54,1998-01-01
jadran_trieste,Jadran Trieste,serie_b2_b,Giacomo,Sabadin,21,PG,ITA,True,46,2008-01-01
jadran_trieste,Jadran Trieste,serie_b2_b,Nikolaj,Persi,24,SF,ITA,True,52,2004-01-01
jadran_trieste,Jadran Trieste,serie_b2_b,Maria,Gobbato Enrico,25,PG,ITA,True,58,1998-01-01
jadran_trieste,Jadran Trieste,serie_b2_b,Marko,Milisavljevic,32,C,ITA,True,56,1999-01-01
jadran_trieste,Jadran Trieste,serie_b2_b,Gianluca,Ceppi,,SF,ITA,True,49,N/D
jadran_trieste,Jadran Trieste,serie_b2_b,Peter,Chert,,PF,ITA,True,49,N/D
jadran_trieste,Jadran Trieste,serie_b2_b,Marko,Gaon,,C,ITA,True,49,N/D
jadran_trieste,Jadran Trieste,serie_b2_b,Matej,Jogan,,PG,ITA,True,48,N/D
jadran_trieste,Jadran Trieste,serie_b2_b,Stefano,Maniacco,,SF,ITA,True,45,2007-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Talel,Fezzani,1,SF,ITA,True,49,N/D
jbr_rovereto,JBR Rovereto,serie_b2_b,Vittorio,Triggiani,2,SF,ITA,True,52,2008-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Sam,Gaye Serigne,3,SF,ITA,True,52,1996-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Cosimo,Flauto,6,SF,ITA,True,53,N/D
jbr_rovereto,JBR Rovereto,serie_b2_b,Nicola,Dorigotti,8,SF,ITA,True,51,2007-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Federico,Cattapan,11,SF,ITA,True,56,2008-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Mate,Czumbel Mark,12,SG,ITA,True,54,2000-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Mansour,Bayo,13,SF,ITA,True,62,N/D
jbr_rovereto,JBR Rovereto,serie_b2_b,Jacopo,Bressanin,14,PG,ITA,True,55,2006-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Michele,Xausa,15,PF,ITA,True,48,2001-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Thomas,Pisoni,17,C,ITA,True,49,1999-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Walter,Rossaro,24,SF,ITA,True,48,2000-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Alessandro,Alba,,PF,ITA,True,48,N/D
jbr_rovereto,JBR Rovereto,serie_b2_b,Claudio,Amarisse,,PF,ITA,True,48,N/D
jbr_rovereto,JBR Rovereto,serie_b2_b,Mattia,Coltro,,PG,ITA,True,56,1997-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Diego,Ilardi,,PF,ITA,True,49,N/D
jbr_rovereto,JBR Rovereto,serie_b2_b,E.,Marchisello,,SG,ITA,True,48,N/D
jbr_rovereto,JBR Rovereto,serie_b2_b,Nicola,Marcon,,SF,ITA,True,45,2008-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Alfred,Medina Bouza Jose,,C,ITA,True,45,2007-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Nikola,Milosevic,,C,ITA,True,49,2002-01-01
jbr_rovereto,JBR Rovereto,serie_b2_b,Elia,Tesla,,PG,ITA,True,46,2008-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Simone,Guazzotti,2,SG,ITA,True,46,2007-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Marco,Ramponi,3,PG,ITA,True,54,2005-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Edoardo,Zilio,4,SF,ITA,True,55,2005-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Damjan,Kremenovic,5,PF,ITA,True,45,2007-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Edoardo,Musco,6,SG,ITA,True,55,2002-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Marco,Cagnoni,7,SF,ITA,True,53,1994-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Isak,Muaremi,8,C,ITA,True,54,2005-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Matteo,Bedin,9,SG,ITA,True,52,2007-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Alberto,Rigon,11,SF,ITA,True,54,2000-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Nicola,Bombardieri,13,PG,ITA,True,56,2003-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Alessandro,Yermolayev,15,SF,ITA,True,45,2007-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Francesco,Amorelli,18,C,ITA,True,53,2004-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Leonardo,Basso,20,PF,ITA,True,58,2004-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Davide,Zamprogno,21,SF,ITA,True,45,2006-01-01
montebelluna_basket,Montebelluna Basket,serie_b2_b,Zeno,Mazzocco,,C,ITA,True,49,N/D
montebelluna_basket,Montebelluna Basket,serie_b2_b,Matteo,Torre,,C,ITA,True,45,2008-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Enrico,Vanin,00,PG,ITA,True,57,2000-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Giulio,Busato,1,SG,ITA,True,49,N/D
oderzo_basket,Oderzo Basket,serie_b2_b,Samuele,Barro,5,SF,ITA,True,52,2007-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Enrico,Tadiotto,7,SG,ITA,True,53,2005-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Andrea,Martina,9,SG,ITA,True,55,2005-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Andrea,Sipala,16,PF,ITA,True,57,1995-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Gloris,Tambwe,21,SF,ITA,True,53,2005-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Riccardo,Segatto,25,PF,ITA,True,47,2004-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Giovanni,Bellato,27,SF,ITA,True,55,2002-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Luca,Gobbo,30,SG,ITA,True,54,2006-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Filippo,Fazioli,33,SF,ITA,True,57,1998-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Medoune,Gueye,34,C,ITA,True,53,2001-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Alessandro,Beggio,,PG,ITA,True,45,2007-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Edoardo,Bei,,SF,ITA,True,45,2007-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Tommaso,Benedos,,C,ITA,True,49,N/D
oderzo_basket,Oderzo Basket,serie_b2_b,Giacomo,Canali,,C,ITA,True,45,2007-01-01
oderzo_basket,Oderzo Basket,serie_b2_b,Lucian,Dontu,,PF,ITA,True,45,2008-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Giovanni,Parravicini Borbone,00,SG,ITA,True,52,2008-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Matteo,Zana,1,SF,ITA,True,46,2008-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Andrea,Violini,3,SF,ITA,True,49,N/D
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Bara,Danfakha,4,SF,ITA,True,53,2008-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Martin,Davico Ignacio,5,PG,ITA,True,59,1992-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Lorenzo,Corradini,6,SF,ITA,True,45,2008-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Andrea,Bordiga,7,SF,ITA,True,48,N/D
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Diego,Giorgini,9,PG,ITA,True,58,2001-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Matteo,Mora,10,C,ITA,True,56,1986-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Federico,Grazioli,11,SG,ITA,True,54,2007-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Emanuele,Begni,16,SF,ITA,True,49,N/D
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Ababacar,Ndour Khalifa,21,C,ITA,True,49,N/D
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Salvatore,Giordano,23,SF,ITA,True,46,2008-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Papis,Toure,25,SF,ITA,True,52,2007-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Santiago,Cabodevilla,33,SF,ITA,True,54,2007-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Fallou,Mbow El Hadji,35,C,ITA,True,58,2008-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Stefano,Averoldi,41,SF,ITA,True,46,2008-01-01
ospitaletto_basket,Ospitaletto Basket,serie_b2_b,Davide,Villa,,SG,ITA,True,49,N/D
playbasket_carre,Playbasket Carrè,serie_b2_b,Jason,Ebeling Bryan,1,PG,ITA,True,54,2005-01-01
playbasket_carre,Playbasket Carrè,serie_b2_b,©,Fongaro Thomas,3,PF,ITA,True,53,2001-01-01
playbasket_carre,Playbasket Carrè,serie_b2_b,Daniele,Pegoraro,5,SF,ITA,True,49,N/D
playbasket_carre,Playbasket Carrè,serie_b2_b,Alessio,Mazzuoccolo,6,SF,ITA,True,45,2007-01-01
playbasket_carre,Playbasket Carrè,serie_b2_b,Piergiacomo,Rigon,7,SG,ITA,True,58,2001-01-01
playbasket_carre,Playbasket Carrè,serie_b2_b,Tobia,Triggiani,8,SF,ITA,True,53,2007-01-01
playbasket_carre,Playbasket Carrè,serie_b2_b,Simone,Tonut,10,PG,ITA,True,54,2001-01-01
playbasket_carre,Playbasket Carrè,serie_b2_b,Denis,Dal Pos,11,PG,ITA,True,59,1999-01-01
playbasket_carre,Playbasket Carrè,serie_b2_b,Antonio,Chemello,13,PG,ITA,True,56,1999-01-01
playbasket_carre,Playbasket Carrè,serie_b2_b,Christian,Barone,16,C,ITA,True,49,N/D
playbasket_carre,Playbasket Carrè,serie_b2_b,Corrado,Bianconi,18,SG,ITA,True,58,1994-01-01
playbasket_carre,Playbasket Carrè,serie_b2_b,Lorenzo,Prai,27,SF,ITA,True,46,2006-01-01
playbasket_carre,Playbasket Carrè,serie_b2_b,Riccardo,Gasparon,35,SF,ITA,True,45,2008-01-01
playbasket_carre,Playbasket Carrè,serie_b2_b,Marco,Marangoni,,SF,ITA,True,45,2008-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Daniele,Alberido,0,SF,ITA,True,45,2008-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Luca,Trassini,2,PG,ITA,True,55,2001-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Simone,Tomasini,3,SG,ITA,True,56,1993-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Paolo,Sandrinelli,4,PF,ITA,True,45,2008-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Andrea,Ferri,5,SG,ITA,True,56,1996-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Francesco,Ruggirello,6,SF,ITA,True,45,2008-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Marco,Torgano,8,PF,ITA,True,57,1991-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Andrea,Beltrami,9,SG,ITA,True,52,2006-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Mirco,Turel,10,SG,ITA,True,58,1994-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Gabriele,Imeri,11,PG,ITA,True,46,2007-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Gabriele,Mondinelli,16,SF,ITA,True,45,2008-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Andrea,Guerci,19,SF,ITA,True,54,2004-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Chukwuebuka,Okoye David,20,C,ITA,True,52,2007-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Andrea,Milesi,21,PF,ITA,True,58,2002-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Pietro,Perego,22,C,ITA,True,45,2008-01-01
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Simone,Bertulazzi,,PG,ITA,True,49,N/D
romano_lombardo_basket,Romano Lombardo Basket,serie_b2_b,Fabio,Nespoli,,SG,ITA,True,49,N/D
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Riccardo,Azzano,4,SG,ITA,True,50,2002-01-01
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Carlo,Peresson,5,SF,ITA,True,50,N/D
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Emanuele,Cravedi,6,PG,ITA,True,56,2001-01-01
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Alvise,Minincleri,7,PG,ITA,True,53,2002-01-01
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Daniele,D'Andrea,9,C,ITA,True,57,1996-01-01
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Matteo,Rinaldin,10,PG,ITA,True,57,2006-01-01
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Ricardo,Cugini Lorenzo,11,SF,ITA,True,58,1993-01-01
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Davide,Minatel,13,PG,ITA,True,49,N/D
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Lazar,Vujic,14,PF,ITA,True,52,2004-01-01
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Davide,Bozzetto,16,C,ITA,True,54,1989-01-01
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Leonardo,Rossi,21,SG,ITA,True,48,N/D
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Samuel,Trentini,22,SF,ITA,True,56,2002-01-01
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Andrea,Vidali,23,SF,ITA,True,48,N/D
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Luca,Baldassi,,PF,ITA,True,49,N/D
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Maria,Basso Vittorio,,SF,ITA,True,45,2008-01-01
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Alessandro,Dovera Elia,,PG,ITA,True,50,2005-01-01
sistema_basket_pordenone,Sistema Basket Pordenone,serie_b2_b,Tommaso,Meneghel,,PG,ITA,True,49,N/D
stings_mantova,Stings Mantova,serie_b2_b,Alberto,Bovi,1,SG,ITA,True,45,2008-01-01
stings_mantova,Stings Mantova,serie_b2_b,Leonel,Boudet Christian,2,SF,ITA,True,58,1997-01-01
stings_mantova,Stings Mantova,serie_b2_b,Elia,Devincenzi,3,SF,ITA,True,45,2007-01-01
stings_mantova,Stings Mantova,serie_b2_b,Emiliano,Bortolotto,4,C,ITA,True,52,2006-01-01
stings_mantova,Stings Mantova,serie_b2_b,Andrea,Barbieri,5,PG,ITA,True,58,2004-01-01
stings_mantova,Stings Mantova,serie_b2_b,Luka,Lalic,7,SF,ITA,True,53,2001-01-01
stings_mantova,Stings Mantova,serie_b2_b,Gino,Ciorciari,8,PG,ITA,True,54,2007-01-01
stings_mantova,Stings Mantova,serie_b2_b,Giovanni,Pizzamiglio,9,SF,ITA,True,49,N/D
stings_mantova,Stings Mantova,serie_b2_b,Enzo,Peralta,10,PG,ITA,True,55,2006-01-01
stings_mantova,Stings Mantova,serie_b2_b,Jose,Aguirrezabala Thiago,11,PG,ITA,True,55,2005-01-01
stings_mantova,Stings Mantova,serie_b2_b,Matteo,Groppi,12,PG,ITA,True,49,N/D
stings_mantova,Stings Mantova,serie_b2_b,Gianluca,Fabi,14,PG,ITA,True,52,N/D
stings_mantova,Stings Mantova,serie_b2_b,Yves,Bedoni,16,SG,ITA,True,45,2008-01-01
stings_mantova,Stings Mantova,serie_b2_b,Riccardo,Negri,18,SF,ITA,True,49,N/D
stings_mantova,Stings Mantova,serie_b2_b,Filippo,Farina,24,SF,ITA,True,45,2008-01-01
stings_mantova,Stings Mantova,serie_b2_b,Benjamin,Pettovello,32,C,ITA,True,54,2008-01-01
stings_mantova,Stings Mantova,serie_b2_b,Federico,Farina,36,PF,ITA,True,45,2008-01-01
virtus_padova,Virtus Padova,serie_b2_b,Pietro,Bizzotto,2,PG,ITA,True,55,2007-01-01
virtus_padova,Virtus Padova,serie_b2_b,Thomas,Pertile,3,PG,ITA,True,50,N/D
virtus_padova,Virtus Padova,serie_b2_b,Joel,Xhindoli,4,SF,ITA,True,49,N/D
virtus_padova,Virtus Padova,serie_b2_b,Luca,Pagliani,8,PF,ITA,True,49,N/D
virtus_padova,Virtus Padova,serie_b2_b,Edoardo,Zagatti,9,SF,ITA,True,46,2007-01-01
virtus_padova,Virtus Padova,serie_b2_b,Federico,Mercurio,10,SF,ITA,True,52,2008-01-01
virtus_padova,Virtus Padova,serie_b2_b,Aimuamwosa,Diakile Evbuomwan Emmanuel,11,SF,ITA,True,49,N/D
virtus_padova,Virtus Padova,serie_b2_b,Leonardo,De Santis,12,SF,ITA,True,54,N/D
virtus_padova,Virtus Padova,serie_b2_b,Giovanni,D'Argento Riccardo,15,SF,ITA,True,57,2007-01-01
virtus_padova,Virtus Padova,serie_b2_b,Nicola,Giovacchini,17,SF,ITA,True,54,2008-01-01
virtus_padova,Virtus Padova,serie_b2_b,Mattia,Levorin,21,SF,ITA,True,45,2008-01-01
virtus_padova,Virtus Padova,serie_b2_b,Elia,Prai Andrea,26,SF,ITA,True,49,N/D
virtus_padova,Virtus Padova,serie_b2_b,Filippo,Banella,32,SF,ITA,True,55,2007-01-01
virtus_padova,Virtus Padova,serie_b2_b,Thomas,Comin,35,C,ITA,True,52,2007-01-01
virtus_padova,Virtus Padova,serie_b2_b,Gersi,Zefi,46,SF,ITA,True,46,2008-01-01
virtus_padova,Virtus Padova,serie_b2_b,Samuele,Festa,77,C,ITA,True,46,2007-01-01
virtus_padova,Virtus Padova,serie_b2_b,Vittorio,Visentin,,PF,ITA,True,58,1995-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,Lorenzo,Baggiani,1,PG,ITA,True,55,2006-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,Ousmane,Maiga,3,SF,ITA,True,50,2005-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,©,Fall Yande,7,PF,ITA,True,52,1990-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,Luca,Digno,9,SF,ITA,True,48,2001-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,J.,Nwokoye Obinna Raphael,11,C,ITA,True,57,1995-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,Edoardo,Buffo,12,SG,ITA,True,55,2001-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,Manuele,Solaroli,18,SG,ITA,True,59,2002-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,Tommaso,Pichi,23,PF,ITA,True,50,1996-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,Matteo,Ambrosin,35,PF,ITA,True,49,2000-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,Davide,Marchini,44,SG,ITA,True,57,1995-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,Nicolas,Maffei,55,PG,ITA,True,56,1995-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,Emanuele,Carnevale,77,C,ITA,True,52,2004-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,Manuel,Stanic Nicolas,,PG,ITA,True,58,1984-01-01
aurora_basket_chiavari,Aurora Basket Chiavari,serie_b2_c,*,Caridà Matteo,,SG,ITA,True,53,1995-01-01
basket_cecina,Basket Cecina,serie_b2_c,Lapo,Parietti,0,PG,ITA,True,50,2007-01-01
basket_cecina,Basket Cecina,serie_b2_c,Tommaso,Caroti,3,PG,ITA,True,49,N/D
basket_cecina,Basket Cecina,serie_b2_c,Alessio,Giubbilini,4,PG,ITA,True,49,N/D
basket_cecina,Basket Cecina,serie_b2_c,Francesco,Forti,6,PG,ITA,True,53,1994-01-01
basket_cecina,Basket Cecina,serie_b2_c,Pietro,Simonetti,8,SF,ITA,True,46,2006-01-01
basket_cecina,Basket Cecina,serie_b2_c,Lorenzo,Vergottini,9,SF,ITA,True,49,N/D
basket_cecina,Basket Cecina,serie_b2_c,Tommaso,Pistolesi,10,PF,ITA,True,53,2007-01-01
basket_cecina,Basket Cecina,serie_b2_c,Daniele,Bresinski,11,SF,ITA,True,46,2008-01-01
basket_cecina,Basket Cecina,serie_b2_c,Tommaso,Bruci,12,SG,ITA,True,53,2005-01-01
basket_cecina,Basket Cecina,serie_b2_c,Ramiro,Guaita Leon,15,PF,ITA,True,45,2006-01-01
basket_cecina,Basket Cecina,serie_b2_c,Tommaso,Morena,19,PF,ITA,True,57,2004-01-01
basket_cecina,Basket Cecina,serie_b2_c,Pietro,Ticà,22,PG,ITA,True,50,2005-01-01
basket_cecina,Basket Cecina,serie_b2_c,Tommaso,Mezzacapo,23,SF,ITA,True,57,2001-01-01
basket_cecina,Basket Cecina,serie_b2_c,Lorenzo,Crocetta,28,PF,ITA,True,50,2006-01-01
basket_cecina,Basket Cecina,serie_b2_c,Francesco,Valleriani,33,C,ITA,True,45,2008-01-01
basket_cecina,Basket Cecina,serie_b2_c,H.,Cissè Oumane Cherif L.,77,PF,ITA,True,55,2006-01-01
basket_roma,Basket Roma,serie_b2_c,Pierfrancesco,Oliva,1,PF,ITA,True,57,1996-01-01
basket_roma,Basket Roma,serie_b2_c,Edoardo,Aprile,5,SF,ITA,True,56,2005-01-01
basket_roma,Basket Roma,serie_b2_c,Eugenio,Fanti,6,SG,ITA,True,58,1991-01-01
basket_roma,Basket Roma,serie_b2_c,Federico,Rossi,8,PF,ITA,True,46,2006-01-01
basket_roma,Basket Roma,serie_b2_c,Emiliano,Busca Christopher,13,SF,ITA,True,46,2008-01-01
basket_roma,Basket Roma,serie_b2_c,Eugenio,Boccafurni,14,PF,ITA,True,53,1997-01-01
basket_roma,Basket Roma,serie_b2_c,Davide,Cenciarelli,33,PG,ITA,True,58,2006-01-01
basket_roma,Basket Roma,serie_b2_c,Francesco,Di Mascio,36,SF,ITA,True,46,2008-01-01
basket_roma,Basket Roma,serie_b2_c,Sean,Busca,42,SG,ITA,True,56,2003-01-01
basket_roma,Basket Roma,serie_b2_c,Andrea,Fantone,53,SF,ITA,True,45,2008-01-01
basket_roma,Basket Roma,serie_b2_c,Lorenzo,Moretti,56,SG,ITA,True,45,2007-01-01
basket_roma,Basket Roma,serie_b2_c,Alessio,Bello,60,SF,ITA,True,50,2007-01-01
basket_roma,Basket Roma,serie_b2_c,Tommaso,Benini,,SF,ITA,True,48,N/D
basket_roma,Basket Roma,serie_b2_c,Cristian,Pedone,,SF,ITA,True,49,N/D
basket_roma,Basket Roma,serie_b2_c,Enea,Perrone,,SF,ITA,True,49,N/D
carver_cinecitta,Carver Cinecittà,serie_b2_c,Christian,Orman,0,SF,ITA,True,53,2006-01-01
carver_cinecitta,Carver Cinecittà,serie_b2_c,Riccardo,Murri,2,SF,ITA,True,58,2000-01-01
carver_cinecitta,Carver Cinecittà,serie_b2_c,Gabriele,Scianaro,3,PG,ITA,True,52,2001-01-01
carver_cinecitta,Carver Cinecittà,serie_b2_c,Alessio,Cefariello,7,SF,ITA,True,56,2007-01-01
carver_cinecitta,Carver Cinecittà,serie_b2_c,Jonian,Taflaj,8,SF,ITA,True,46,2006-01-01
carver_cinecitta,Carver Cinecittà,serie_b2_c,Edoardo,Lucarelli,9,SG,ITA,True,54,1999-01-01
carver_cinecitta,Carver Cinecittà,serie_b2_c,Andrea,Martino,10,PF,ITA,True,57,1995-01-01
carver_cinecitta,Carver Cinecittà,serie_b2_c,Francesco,Pizziconi,18,SF,ITA,True,49,2005-01-01
carver_cinecitta,Carver Cinecittà,serie_b2_c,Edoardo,Pagnanelli,20,PG,ITA,True,58,1997-01-01
carver_cinecitta,Carver Cinecittà,serie_b2_c,Maria,Ferrari Federico,21,SF,ITA,True,50,2003-01-01
carver_cinecitta,Carver Cinecittà,serie_b2_c,Samuele,Ciarli,,SF,ITA,True,45,2008-01-01
carver_cinecitta,Carver Cinecittà,serie_b2_c,Jacopo,Nasti,,SF,ITA,True,49,N/D
costone_siena,Costone Siena,serie_b2_c,Andrea,Zocca,3,PG,ITA,True,58,2003-01-01
costone_siena,Costone Siena,serie_b2_c,Riccardo,Ballabio,5,PG,ITA,True,57,1998-01-01
costone_siena,Costone Siena,serie_b2_c,Ferdinando,Nasello,7,PF,ITA,True,49,1995-01-01
costone_siena,Costone Siena,serie_b2_c,Leonardo,Nannipieri,8,SG,ITA,True,50,2002-01-01
costone_siena,Costone Siena,serie_b2_c,Matteo,Paoli,9,PG,ITA,True,54,2001-01-01
costone_siena,Costone Siena,serie_b2_c,Zeno,Cinquepalmi,15,SF,ITA,True,46,2007-01-01
costone_siena,Costone Siena,serie_b2_c,Riccardo,Venier,16,SF,ITA,True,52,2003-01-01
costone_siena,Costone Siena,serie_b2_c,Giulio,Corsini,19,SF,ITA,True,45,2007-01-01
costone_siena,Costone Siena,serie_b2_c,Lorenzo,Turini,21,SF,ITA,True,56,1998-01-01
costone_siena,Costone Siena,serie_b2_c,Stefano,Capozio,22,C,ITA,True,52,1998-01-01
costone_siena,Costone Siena,serie_b2_c,Barry,Sylla Almami,23,SF,ITA,True,55,2005-01-01
costone_siena,Costone Siena,serie_b2_c,Lorenzo,Bellachioma,24,SG,ITA,True,55,2000-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Federico,Zaccagna,2,PG,ITA,True,52,2006-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Riccardo,Belli,5,PG,ITA,True,54,2008-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Roberto,Fontanelli,6,SG,ITA,True,49,N/D
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Matteo,Genasi,7,PF,ITA,True,53,2007-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Nikolajs,Atanasovs,8,C,ITA,True,56,2001-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Linards,Eihmanis,11,SG,ITA,True,45,2008-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Claudio,Carità,13,SF,ITA,True,55,2006-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Giulio,Roventini,15,SG,ITA,True,45,2008-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Matteo,Ferrini,17,SG,ITA,True,49,N/D
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Simone,Salvietti,19,SG,ITA,True,50,2007-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Alberto,Zanchetta,20,SF,ITA,True,57,2006-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Matteo,Guerrini,24,PF,ITA,True,55,2007-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Nikoloz,Janjalashvili,27,SF,ITA,True,49,N/D
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Federico,Zecchi,35,PG,ITA,True,52,2008-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Alessio,Pipolo,41,SF,ITA,True,45,2008-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Francesco,Borghesi,52,SF,ITA,True,45,2008-01-01
etrusca_san_miniato,Etrusca San Miniato,serie_b2_c,Giovanni,Rupil,77,PG,ITA,True,55,2007-01-01
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Simone,Cardigni,1,SF,ITA,True,55,2008-01-01
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Daniel,Piccirillo,2,SF,ITA,True,50,N/D
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Pietro,Maiorano,5,SG,ITA,True,52,N/D
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Alessandro,Dinoia,6,SF,ITA,True,51,2008-01-01
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Tudor,Surdu Elyys,7,SF,ITA,True,47,2008-01-01
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Aldo,Romeo,8,SF,ITA,True,47,2008-01-01
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Jack,Bonomi David,9,PG,ITA,True,54,N/D
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Andrea,Bresciani,10,PF,ITA,True,53,2008-01-01
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Francesco,Carnevale,11,PG,ITA,True,51,2007-01-01
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Matteo,Santucci,14,PF,ITA,True,58,1998-01-01
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Abdoulaye,Traore,15,SF,ITA,True,51,N/D
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Marco,Sabatino,18,SF,ITA,True,50,N/D
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Carlo,Piazza,21,PG,ITA,True,45,2008-01-01
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Tenin,Doumbia Moussa,24,SF,ITA,True,56,2005-01-01
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Nicolò,Passalacqua,25,SF,ITA,True,51,2007-01-01
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Andrija,Dozic,77,SF,ITA,True,58,2007-01-01
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Emiliano,Busca Christopher,,SF,ITA,True,45,2008-01-01
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Leonardo,De Benedictis,,SF,ITA,True,50,N/D
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Lorenzo,Sciutto Martelotto,,PF,ITA,True,50,N/D
maxima_roma_academy,Maxima Roma Academy,serie_b2_c,Matteo,Spescha O Spech,,SF,ITA,True,50,N/D
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Gianluca,Ramacciotti,1,SF,ITA,True,46,2007-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Andrea,Martelli,3,PG,ITA,True,53,2008-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Ignacio,Sabotig Gaston,5,SG,ITA,True,55,2003-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Giulio,Balleggi,6,C,ITA,True,45,2006-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Lorenzo,Merlo,7,PG,ITA,True,56,1997-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Tommaso,Baldasseroni,9,SG,ITA,True,54,2005-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Andrea,Mugnaini,10,SF,ITA,True,50,2008-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Niccolò,Lurini,11,PF,ITA,True,57,2000-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Andrea,Di Feo,13,SF,ITA,True,49,N/D
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Michael,Lemmi,14,PF,ITA,True,56,1990-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Srdan,Sakovic,15,C,ITA,True,53,2005-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Daniele,Del Secco,18,C,ITA,True,57,1997-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Marco,D'Amico,24,SF,ITA,True,46,2006-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Niccolò,Castellani,30,PG,ITA,True,45,2008-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Gabriele,Becchi,,C,ITA,True,49,N/D
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Edoardo,Bellugi,,SG,ITA,True,45,2007-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Mario,Bertaina,,SF,ITA,True,52,2006-01-01
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Eraldo,Lajthia,,SF,ITA,True,49,N/D
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Matteo,Rossi,,PG,ITA,True,49,N/D
olimpia_legnaia,Olimpia Legnaia,serie_b2_c,Alessandro,Sakellariou,,SG,ITA,True,49,2000-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Davide,Giannotti,1,SF,ITA,True,52,2007-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Alberto,Albanese,2,SF,ITA,True,45,2008-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Federico,Loi,5,PG,ITA,True,53,1999-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Giorgio,Alioto,6,SG,ITA,True,54,2008-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Valerio,Orsano,7,SF,ITA,True,55,2007-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Valerio,Terrasini,8,SF,ITA,True,54,2007-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Mario,Mugnaioli,11,SF,ITA,True,55,2006-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Maria,Valenzi Luca,13,SG,ITA,True,48,N/D
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Michele,Fontanella,14,SF,ITA,True,49,N/D
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Eugenio,Amanti,16,PF,ITA,True,52,1996-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Tristano,Cecchini,17,SF,ITA,True,55,2005-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Francesco,Paolini,20,SF,ITA,True,57,2007-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Simone,Repaci,25,SF,ITA,True,49,2006-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Daniel,Sica,29,SG,ITA,True,49,N/D
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Gabriele,Di Castro,33,SF,ITA,True,45,2008-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Giulio,Di Castro,34,PF,ITA,True,45,2008-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Marco,Vrancianu,44,SF,ITA,True,50,2006-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Tommaso,Vettor,45,SF,ITA,True,50,2006-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Federico,Scordari,50,SF,ITA,True,57,2008-01-01
s_paolo_ostiense_roma,S. Paolo Ostiense Roma,serie_b2_c,Theo,Palerme,55,C,ITA,True,49,N/D
spezia_basket_club,Spezia Basket Club,serie_b2_c,Tristan,Lamperi,1,SG,ITA,True,56,2005-01-01
spezia_basket_club,Spezia Basket Club,serie_b2_c,Lorenzo,Mele,6,SF,ITA,True,56,2005-01-01
spezia_basket_club,Spezia Basket Club,serie_b2_c,Ramon,Ramirez Andujar,7,SG,ITA,True,54,1996-01-01
spezia_basket_club,Spezia Basket Club,serie_b2_c,Francesco,Dadomo,8,PG,ITA,True,53,2005-01-01
spezia_basket_club,Spezia Basket Club,serie_b2_c,Orges,Katuci,10,SF,ITA,True,49,N/D
spezia_basket_club,Spezia Basket Club,serie_b2_c,Gabrio,Costantini,11,SF,ITA,True,57,2004-01-01
spezia_basket_club,Spezia Basket Club,serie_b2_c,Gabriele,Farusi,12,PG,ITA,True,49,N/D
spezia_basket_club,Spezia Basket Club,serie_b2_c,Cristian,Cozma Iulian,13,SF,ITA,True,47,2005-01-01
spezia_basket_club,Spezia Basket Club,serie_b2_c,Tommaso,Pilone,19,SF,ITA,True,50,2007-01-01
spezia_basket_club,Spezia Basket Club,serie_b2_c,Daniele,Pesenato,20,C,ITA,True,58,2001-01-01
spezia_basket_club,Spezia Basket Club,serie_b2_c,Francesco,Deri,22,PF,ITA,True,49,2005-01-01
spezia_basket_club,Spezia Basket Club,serie_b2_c,Nicholas,Lamperi,24,SG,ITA,True,46,2007-01-01
spezia_basket_club,Spezia Basket Club,serie_b2_c,Daniel,Calini,,SF,ITA,True,49,N/D
spezia_basket_club,Spezia Basket Club,serie_b2_c,Borko,Kuvekalovic,,SF,ITA,True,59,1995-01-01
stella_azzurra_viterbo,Stella Azzurra Viterbo,serie_b2_c,Giorgio,Calvi,1,PF,ITA,True,54,2000-01-01
stella_azzurra_viterbo,Stella Azzurra Viterbo,serie_b2_c,Gianmarco,Fiusco,3,PG,ITA,True,56,2003-01-01
stella_azzurra_viterbo,Stella Azzurra Viterbo,serie_b2_c,Riccardo,Cittadini,5,SF,ITA,True,49,N/D
stella_azzurra_viterbo,Stella Azzurra Viterbo,serie_b2_c,Simone,Bertini,7,PG,ITA,True,57,2006-01-01
stella_azzurra_viterbo,Stella Azzurra Viterbo,serie_b2_c,Marco,Giancarli,8,PG,ITA,True,50,1995-01-01
stella_azzurra_viterbo,Stella Azzurra Viterbo,serie_b2_c,Gioele,Moretti,10,SG,ITA,True,56,1993-01-01
stella_azzurra_viterbo,Stella Azzurra Viterbo,serie_b2_c,Andrea,Meroi,18,PG,ITA,True,48,1993-01-01
stella_azzurra_viterbo,Stella Azzurra Viterbo,serie_b2_c,Eduard,Arques,21,C,ITA,True,58,1994-01-01
stella_azzurra_viterbo,Stella Azzurra Viterbo,serie_b2_c,Nicola,Bastone,23,SF,ITA,True,58,1992-01-01
stella_azzurra_viterbo,Stella Azzurra Viterbo,serie_b2_c,Leonardo,Casanova,33,SF,ITA,True,50,1998-01-01
stella_azzurra_viterbo,Stella Azzurra Viterbo,serie_b2_c,Ousman,Ramzi,34,PF,ITA,True,53,2006-01-01
stella_azzurra_viterbo,Stella Azzurra Viterbo,serie_b2_c,Nicola,Giovannini,,SF,ITA,True,45,2008-01-01
stella_azzurra_viterbo,Stella Azzurra Viterbo,serie_b2_c,Simone,Sensini,,SF,ITA,True,49,N/D
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Valerio,Becchetti,1,SF,ITA,True,48,N/D
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Giorgio,Algeri,3,PG,ITA,True,57,1995-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Matteo,Ferrara,4,PF,ITA,True,56,1997-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Valerio,Lentini,6,PG,ITA,True,53,1997-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Nicolò,Piazza,7,PG,ITA,True,58,2004-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Federico,Ridolfi,8,PF,ITA,True,58,1994-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Simone,Gentile,10,PG,ITA,True,50,2004-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Claudio,Fantauzzi,11,SF,ITA,True,53,2006-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,G.,Romanelli Francesco Donato,17,C,ITA,True,49,2002-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Francesco,Prosperi,20,SF,ITA,True,45,2008-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Valerio,Terziani,22,PG,ITA,True,49,N/D
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Cosma,Cecchini,23,SG,ITA,True,46,2007-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Adriano,Cilli,,SF,ITA,True,49,N/D
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Alessio,Gabbi,,SF,ITA,True,45,2007-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Gianmarco,Giulietti,,SF,ITA,True,45,2008-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Gabriele,Guarino,,PG,ITA,True,45,2008-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Francesco,Lelli,,SF,ITA,True,45,2008-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Federico,Marchisio,,SG,ITA,True,47,2005-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Adriano,Pace,,PF,ITA,True,49,N/D
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Carlo,Piazza,,PG,ITA,True,52,2008-01-01
tiber_basket_roma,Tiber Basket Roma,serie_b2_c,Francesco,Raimondo,,PG,ITA,True,49,N/D
u_s_empolese,U.S. Empolese,serie_b2_c,Alberto,Chelini,1,SF,ITA,True,46,2008-01-01
u_s_empolese,U.S. Empolese,serie_b2_c,Tommaso,Baldacci,5,SG,ITA,True,53,2007-01-01
u_s_empolese,U.S. Empolese,serie_b2_c,Kirill,Korsunov,9,PF,ITA,True,53,2000-01-01
u_s_empolese,U.S. Empolese,serie_b2_c,Diego,Fredianelli,10,PG,ITA,True,49,N/D
u_s_empolese,U.S. Empolese,serie_b2_c,Leonardo,Cipriani,11,SF,ITA,True,56,2000-01-01
u_s_empolese,U.S. Empolese,serie_b2_c,Cesare,Ramazzotti,12,PG,ITA,True,49,N/D
u_s_empolese,U.S. Empolese,serie_b2_c,Andrea,Saccaggi,14,SG,ITA,True,56,1989-01-01
u_s_empolese,U.S. Empolese,serie_b2_c,Andrea,Scali,15,PF,ITA,True,55,1994-01-01
u_s_empolese,U.S. Empolese,serie_b2_c,Giovanni,Marini,17,SF,ITA,True,46,2007-01-01
u_s_empolese,U.S. Empolese,serie_b2_c,Ilia,Saltykov,20,PF,ITA,True,58,2000-01-01
u_s_empolese,U.S. Empolese,serie_b2_c,Giovanni,Tosti,22,C,ITA,True,57,2005-01-01
u_s_empolese,U.S. Empolese,serie_b2_c,Jacopo,Soviero Antonio,25,PG,ITA,True,57,2001-01-01
u_s_empolese,U.S. Empolese,serie_b2_c,Cosimo,Regini,30,PG,ITA,True,50,2007-01-01
u_s_empolese,U.S. Empolese,serie_b2_c,Marco,Ancillotti,,PF,ITA,True,45,2008-01-01
u_s_empolese,U.S. Empolese,serie_b2_c,Edoardo,Ciancarelli,,SF,ITA,True,49,N/D
union_basket_prato,Union Basket Prato,serie_b2_c,Christian,Manfredini Sisostri,0,PG,ITA,True,56,2002-01-01
union_basket_prato,Union Basket Prato,serie_b2_c,Edoardo,Marini,1,PF,ITA,True,52,2002-01-01
union_basket_prato,Union Basket Prato,serie_b2_c,Alessandro,Landucci,3,SG,ITA,True,49,2004-01-01
union_basket_prato,Union Basket Prato,serie_b2_c,Gianmarco,Belardinelli,4,SF,ITA,True,45,2007-01-01
union_basket_prato,Union Basket Prato,serie_b2_c,Luca,Donati,5,SG,ITA,True,52,N/D
union_basket_prato,Union Basket Prato,serie_b2_c,Leonardo,Corsi,8,PF,ITA,True,57,1998-01-01
union_basket_prato,Union Basket Prato,serie_b2_c,Francesco,Falaschi,10,C,ITA,True,57,2000-01-01
union_basket_prato,Union Basket Prato,serie_b2_c,Mattia,Brogi,11,PG,ITA,True,49,2006-01-01
union_basket_prato,Union Basket Prato,serie_b2_c,Lorenzo,Rindi,13,SF,ITA,True,45,2008-01-01
union_basket_prato,Union Basket Prato,serie_b2_c,Gianmarco,Gesualdi,15,SF,ITA,True,45,2007-01-01
union_basket_prato,Union Basket Prato,serie_b2_c,Alessandro,Antonini,19,SG,ITA,True,58,1999-01-01
union_basket_prato,Union Basket Prato,serie_b2_c,Francesco,Ciacci,21,PG,ITA,True,53,2002-01-01
union_basket_prato,Union Basket Prato,serie_b2_c,Alessandro,Coltrinari,27,PF,ITA,True,45,2007-01-01
union_basket_prato,Union Basket Prato,serie_b2_c,Gabriele,Arrigucci,,PF,ITA,True,49,N/D
union_basket_prato,Union Basket Prato,serie_b2_c,Filippo,Bianchi,,C,ITA,True,49,N/D
union_basket_prato,Union Basket Prato,serie_b2_c,Giovanni,Meoni,,PG,ITA,True,49,N/D
union_basket_prato,Union Basket Prato,serie_b2_c,Federico,Simoncini,,C,ITA,True,47,2004-01-01
virtus_siena,Virtus Siena,serie_b2_c,Alessandro,Paganotto,1,SF,ITA,True,46,2008-01-01
virtus_siena,Virtus Siena,serie_b2_c,Luca,Bianchi,2,PG,ITA,True,46,2007-01-01
virtus_siena,Virtus Siena,serie_b2_c,Matteo,Ense,3,PG,ITA,True,52,N/D
virtus_siena,Virtus Siena,serie_b2_c,C.,Etame Kouoh Joseph Martial,6,SG,ITA,True,54,2007-01-01
virtus_siena,Virtus Siena,serie_b2_c,Petar,Camparevic,7,SF,ITA,True,53,2007-01-01
virtus_siena,Virtus Siena,serie_b2_c,Marco,Braccagni,8,SG,ITA,True,47,2004-01-01
virtus_siena,Virtus Siena,serie_b2_c,Andrea,Cini,11,SF,ITA,True,52,2006-01-01
virtus_siena,Virtus Siena,serie_b2_c,Giovanni,Liotta,13,PG,ITA,True,45,2008-01-01
virtus_siena,Virtus Siena,serie_b2_c,Matteo,Agostini,15,SF,ITA,True,54,2008-01-01
virtus_siena,Virtus Siena,serie_b2_c,Cosimo,Coti Zelati,16,SF,ITA,True,49,N/D
virtus_siena,Virtus Siena,serie_b2_c,Andrea,Milani Alessandro,18,C,ITA,True,50,2008-01-01
virtus_siena,Virtus Siena,serie_b2_c,David,Sirri,21,C,ITA,True,57,2005-01-01
virtus_siena,Virtus Siena,serie_b2_c,Andrea,Cazzanti,24,SG,ITA,True,57,2005-01-01
virtus_siena,Virtus Siena,serie_b2_c,Riccardo,Costantini,30,SG,ITA,True,49,N/D
virtus_siena,Virtus Siena,serie_b2_c,Andrea,Tasselli,34,SF,ITA,True,49,N/D
bakery_piacenza,Bakery Piacenza,serie_b2_d,Deng,Kuot Kuot Yak,1,C,ITA,True,54,2007-01-01
bakery_piacenza,Bakery Piacenza,serie_b2_d,Antonio,Gravante,4,PG,ITA,True,49,N/D
bakery_piacenza,Bakery Piacenza,serie_b2_d,Nicolò,Galdiolo,5,C,ITA,True,54,2002-01-01
bakery_piacenza,Bakery Piacenza,serie_b2_d,Edoardo,Beccari,8,SG,ITA,True,46,2008-01-01
bakery_piacenza,Bakery Piacenza,serie_b2_d,Modibo,Fanè Amara,10,PF,ITA,True,45,2007-01-01
bakery_piacenza,Bakery Piacenza,serie_b2_d,Pietro,Milani,11,SF,ITA,True,49,N/D
bakery_piacenza,Bakery Piacenza,serie_b2_d,Riccardo,Milani,12,SF,ITA,True,52,N/D
bakery_piacenza,Bakery Piacenza,serie_b2_d,Pietro,Callegari,17,PG,ITA,True,45,2008-01-01
bakery_piacenza,Bakery Piacenza,serie_b2_d,Andrea,Paoletti,25,SF,ITA,True,58,2005-01-01
bakery_piacenza,Bakery Piacenza,serie_b2_d,Almir,Turkes,26,SF,ITA,True,49,N/D
bakery_piacenza,Bakery Piacenza,serie_b2_d,Gianluca,Marroni Cagnoni,34,SF,ITA,True,49,N/D
bakery_piacenza,Bakery Piacenza,serie_b2_d,Gianluca,Prosek,35,SF,ITA,True,58,2000-01-01
bakery_piacenza,Bakery Piacenza,serie_b2_d,Simone,Quarta,66,PG,ITA,True,57,2003-01-01
bakery_piacenza,Bakery Piacenza,serie_b2_d,Zakaria,El Agbani,80,SG,ITA,True,54,2001-01-01
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,Matteo,Bonfim,0,PG,ITA,True,45,2007-01-01
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,Gianmarco,Pinelli,1,PG,ITA,True,45,2007-01-01
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,Massimo,Sansovini,3,C,ITA,True,45,2008-01-01
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,Nicolò,Ruscelli,4,PG,ITA,True,54,2005-01-01
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,Sebastian,Vico Carlos,6,SG,ITA,True,55,1986-01-01
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,Alejandro,Gonzalez Aguirre,8,PF,ITA,True,57,2001-01-01
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,Simone,Cavalieri,9,SG,ITA,True,55,2004-01-01
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,Rocco,Bartelloni,11,PF,ITA,True,50,2006-01-01
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,M.,Mustapha Salawu Junior,12,C,ITA,True,46,2007-01-01
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,Gianluca,Vecchiet,13,SF,ITA,True,52,2006-01-01
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,Jonas,Bracci,14,C,ITA,True,57,1996-01-01
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,Tommaso,Bassi,,SG,ITA,True,45,2007-01-01
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,Lorenzo,Liverani,,SG,ITA,True,49,N/D
baskers_forlimpopoli,Baskers Forlimpopoli,serie_b2_d,Ettore,Semprini Cesari,,PF,ITA,True,53,2001-01-01
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Theodore,Tomasetti,0,SF,ITA,True,46,2008-01-01
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Pietro,Reginato,1,PF,ITA,True,55,2007-01-01
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Gabriele,Crescenzi,7,SG,ITA,True,49,1998-01-01
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Lorenzo,Zangheri,8,SF,ITA,True,52,2004-01-01
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Enrico,Nicolini,10,SG,ITA,True,57,2004-01-01
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Giovanni,Quattrini,11,SF,ITA,True,56,N/D
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Giovanni,Centis,12,SF,ITA,True,53,2000-01-01
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Elia,Albani,13,SF,ITA,True,48,N/D
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Marco,Bellagamba,15,SF,ITA,True,49,N/D
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Noel,Michelazzo,17,C,ITA,True,53,2008-01-01
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Jeremy,Berluti,18,SF,ITA,True,54,2007-01-01
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Nicolò,Dellachiesa,22,SG,ITA,True,52,2006-01-01
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Riccardo,Sablich,23,PF,ITA,True,54,2005-01-01
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Nicolò,Braccio,24,SF,ITA,True,54,2006-01-01
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Matteo,Barbadoro,,SF,ITA,True,45,2008-01-01
bramante_basket_pesaro,Bramante Basket Pesaro,serie_b2_d,Diego,Leonardi,,SF,ITA,True,45,2007-01-01
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Alberto,Provvidenza,0,PF,ITA,True,55,1998-01-01
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Giulio,Pennicchi,2,PG,ITA,True,57,2001-01-01
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Daniele,Seguenti Monacelli,4,SG,ITA,True,53,1995-01-01
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Alessandro,Frau,5,PG,ITA,True,46,2008-01-01
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Filippo,Speziali,6,SG,ITA,True,50,1998-01-01
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Vuk,Bogunovic,7,SF,ITA,True,58,2004-01-01
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Umberto,Meschini,8,SG,ITA,True,52,1994-01-01
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Klemen,Vuga,9,C,ITA,True,56,2001-01-01
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Adriele,Zoffoli Pier,12,SF,ITA,True,53,2002-01-01
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Tommaso,Righetti,14,PF,ITA,True,49,1994-01-01
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Tommaso,Scorteccia,16,SF,ITA,True,49,N/D
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,David,Rath John,22,PG,ITA,True,55,1994-01-01
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Lucasmatteo,Lacsamana,,SF,ITA,True,49,N/D
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Gabriele,Manus,,PG,ITA,True,45,2008-01-01
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Gleid,Mema,,PF,ITA,True,49,N/D
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,David,Priore Brando,,SF,ITA,True,49,N/D
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,Saliou,Thiam Elia,,SF,ITA,True,49,N/D
grypho_basket_perugia,Grypho Basket Perugia,serie_b2_d,*,Minelle Samuele,,PG,ITA,True,45,2006-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Tommaso,Bertucci,0,PG,ITA,True,49,N/D
lg_castelnovo,LG Castelnovo,serie_b2_d,Giacomo,Ruffini,1,SG,ITA,True,49,N/D
lg_castelnovo,LG Castelnovo,serie_b2_d,Otis,Reale,2,PG,ITA,True,57,1998-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Matteo,Rossi,5,PG,ITA,True,52,2003-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Filippo,Rossi,10,SF,ITA,True,57,2001-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Elias,Longagnani,12,SF,ITA,True,52,2002-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Herman,Mallon Federico,13,C,ITA,True,48,1984-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Sou,Samake Krajnc Kobe,14,PF,ITA,True,54,1999-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Alessandro,Trinca,15,SF,ITA,True,55,2001-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Daniele,Buo,18,SG,ITA,True,58,2002-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Pablo,Morini,28,PG,ITA,True,50,2002-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Nicola,Parma Benfenati,40,PF,ITA,True,50,1990-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Zeno,Abati,77,SF,ITA,True,45,2007-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Riccardo,Costantino,,SF,ITA,True,49,N/D
lg_castelnovo,LG Castelnovo,serie_b2_d,Giovanni,Ferri,,SG,ITA,True,45,2008-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Alessandro,Rivi,,PG,ITA,True,45,2008-01-01
lg_castelnovo,LG Castelnovo,serie_b2_d,Pietro,Torlai,,SG,ITA,True,49,N/D
lg_castelnovo,LG Castelnovo,serie_b2_d,Mattia,Valentini,,SG,ITA,True,49,N/D
lg_castelnovo,LG Castelnovo,serie_b2_d,Alessandro,Virgilli,,SF,ITA,True,49,N/D
new_flying_balls_ozzano,New Flying Balls Ozzano,serie_b2_d,Giovanni,Margelli,1,SF,ITA,True,55,2005-01-01
new_flying_balls_ozzano,New Flying Balls Ozzano,serie_b2_d,Lorenzo,Folli,3,SG,ITA,True,59,2000-01-01
new_flying_balls_ozzano,New Flying Balls Ozzano,serie_b2_d,Jacopo,Landi,5,PG,ITA,True,54,2004-01-01
new_flying_balls_ozzano,New Flying Balls Ozzano,serie_b2_d,Mattia,Dondi Dall'Orologio,6,PG,ITA,True,53,2007-01-01
new_flying_balls_ozzano,New Flying Balls Ozzano,serie_b2_d,Oshoke,Usman Sherif,7,PF,ITA,True,48,2005-01-01
new_flying_balls_ozzano,New Flying Balls Ozzano,serie_b2_d,Tommaso,Ottavi,8,PG,ITA,True,46,2006-01-01
new_flying_balls_ozzano,New Flying Balls Ozzano,serie_b2_d,Francesco,Magagnoli,12,SF,ITA,True,58,1996-01-01
new_flying_balls_ozzano,New Flying Balls Ozzano,serie_b2_d,Alessandro,Yermolayev,15,SF,ITA,True,50,2007-01-01
new_flying_balls_ozzano,New Flying Balls Ozzano,serie_b2_d,©,Chiappelli Gioacchino,19,PF,ITA,True,54,1991-01-01
new_flying_balls_ozzano,New Flying Balls Ozzano,serie_b2_d,Ilario,Tosini,33,SG,ITA,True,54,1998-01-01
new_flying_balls_ozzano,New Flying Balls Ozzano,serie_b2_d,Matteo,Dias,77,C,ITA,True,57,1999-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,Manuel,Carpani,1,SF,ITA,True,56,2001-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,Tommaso,Bellini,3,SG,ITA,True,58,2004-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,Michelangelo,Mengozzi,5,SF,ITA,True,45,2006-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,Dario,Farina,6,SG,ITA,True,54,2005-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,©,Grotti Alessandro,8,PG,ITA,True,53,2003-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,Simone,Gardenghi,9,SG,ITA,True,52,2007-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,Federico,Ferrucci Morandi,10,SF,ITA,True,46,2006-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,Lorenzo,Bonfiglioli,11,SF,ITA,True,53,2005-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,Mohamed,Harzallah El Hedi,12,PF,ITA,True,46,2008-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,Giacomo,Brizzi,13,C,ITA,True,45,2006-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,Riccardo,Galletti,14,PF,ITA,True,53,2003-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,Alessandro,Vigori,15,C,ITA,True,57,1999-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,Stefano,Maurizzi,18,PF,ITA,True,55,2007-01-01
olimpia_castello,Olimpia Castello,serie_b2_d,Ettore,Pappolla,,PF,ITA,True,49,N/D
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Matteo,Sangermano,1,SF,ITA,True,46,2008-01-01
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Nicolò,Quaroni,2,SF,ITA,True,46,2008-01-01
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Lorenzo,Restelli,3,SG,ITA,True,58,1996-01-01
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Alberto,Scardoni,4,SF,ITA,True,52,2007-01-01
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Simone,Conti,5,PG,ITA,True,56,2000-01-01
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Miguel,Solazzi Alessio,6,SF,ITA,True,48,N/D
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Edoardo,Scattolin,7,PG,ITA,True,52,1998-01-01
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Tomas,Zanzottera,8,SG,ITA,True,59,1993-01-01
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Narcisse,Babingila,9,SF,ITA,True,49,N/D
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Samuele,Grasso,10,SF,ITA,True,53,N/D
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Matteo,Stuerdo,11,SF,ITA,True,46,2008-01-01
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Lorenzo,Molinaro,12,PF,ITA,True,57,1992-01-01
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Aman,Gozo Loris,13,PF,ITA,True,56,2002-01-01
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Duccio,Poggesi,14,PG,ITA,True,49,N/D
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Tommaso,Fabbro,16,SF,ITA,True,46,2007-01-01
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Alberto,Adorni,27,SG,ITA,True,49,N/D
pall2014_fulgor_fidenza,Pall2014 Fulgor Fidenza,serie_b2_d,Blaise,Muleba Nathan Donel,,PF,ITA,True,49,N/D
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Damiano,Cleri,0,SF,ITA,True,45,2008-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Lorenzo,Zenobi,2,SG,ITA,True,45,2007-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Samuele,Curic,3,SG,ITA,True,53,2005-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Ivan,Balisi,5,SG,ITA,True,46,2007-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Junio,Bonatti Wanderley,6,PF,ITA,True,54,2002-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Leonardo,Ugolini,8,SF,ITA,True,45,2008-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,William,Clementi,10,PG,ITA,True,58,1997-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Gianluca,Arduini,11,SG,ITA,True,50,2004-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Maria,Cicconi Massi Filippo,15,PF,ITA,True,58,1995-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Diego,Pierucci,23,PG,ITA,True,50,2006-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,©,Pagliaro Enrico,50,SF,ITA,True,49,2002-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Nicola,Fabbri,59,PG,ITA,True,52,2004-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Ettore,Aluigi,75,SF,ITA,True,49,N/D
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Edoardo,Bussi,84,SF,ITA,True,49,N/D
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Giosia,Capodagli,88,SG,ITA,True,45,2008-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Matteo,Caridà,,SG,ITA,True,58,1995-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,Michele,D'Ambrosio Angelillo,,C,ITA,True,57,1998-01-01
pallacanestro_fossombrone,Pallacanestro Fossombrone,serie_b2_d,*,Diakhate Baye Sidy Lamine,,PF,ITA,True,54,2005-01-01
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Andres,Galletto Lamela Juan,0,PG,ITA,True,56,1996-01-01
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Lorenzo,Deri,1,PG,ITA,True,49,2001-01-01
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Luca,Ruggiero,2,SG,ITA,True,53,2003-01-01
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Luka,Sebrek,7,SG,ITA,True,58,2000-01-01
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Mattia,Castellino,8,SG,ITA,True,56,2004-01-01
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Matteo,Falaschi,10,SF,ITA,True,48,2003-01-01
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Federico,Corinaldesi,11,SF,ITA,True,45,2008-01-01
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Klevis,Kurti,12,SF,ITA,True,49,N/D
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Jacob,Mancini Jezael,19,PF,ITA,True,49,N/D
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Achille,Fiorentino,21,SF,ITA,True,49,N/D
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Davide,Rossini,22,PF,ITA,True,49,2005-01-01
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Mamoudou,Dia,34,PF,ITA,True,52,2003-01-01
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Stefano,Pergolesi,35,SF,ITA,True,49,N/D
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Loic,Bosso Nigang,42,PF,ITA,True,55,2005-01-01
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Fabio,Giampieri,59,SG,ITA,True,53,1993-01-01
pallacanestro_jesi,Pallacanestro Jesi,serie_b2_d,Dario,Mazzantini,75,SG,ITA,True,55,2003-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,German,Tolosa Facundo,2,SG,ITA,True,58,2002-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Edoardo,Patrignani,3,SF,ITA,True,46,2008-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Massimo,Macaru,7,SG,ITA,True,48,2005-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Matteo,Di Francesco,9,PG,ITA,True,54,2005-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Daniele,Cocco,10,SF,ITA,True,56,2001-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Emin,Mavric,12,PF,ITA,True,53,1998-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Michelangelo,Fabbri,13,SF,ITA,True,45,2008-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Diego,Foglietti,15,PF,ITA,True,58,2002-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Gianmarco,Gulini,20,PG,ITA,True,53,2002-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Francesco,Stazi,88,PF,ITA,True,45,2006-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Riccardo,Agbortabi,,PF,ITA,True,52,2000-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Matteo,Chiapparini,,PG,ITA,True,55,2003-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Emanuele,Del Prete,,SF,ITA,True,46,2008-01-01
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Filippo,Franceschini,,PF,ITA,True,49,N/D
pallacanestro_senigallia,Pallacanestro Senigallia,serie_b2_d,Nicolò,Gentili,,SF,ITA,True,49,N/D
re_basket_2000,RE Basket 2000,serie_b2_d,Arseniy,Hadzhyiev,0,SF,ITA,True,58,2008-01-01
re_basket_2000,RE Basket 2000,serie_b2_d,Guglielmo,Baldasseroni,1,SG,ITA,True,51,N/D
re_basket_2000,RE Basket 2000,serie_b2_d,Filippo,Carboni,2,PG,ITA,True,46,2007-01-01
re_basket_2000,RE Basket 2000,serie_b2_d,Omar,Mainini,3,SG,ITA,True,46,2006-01-01
re_basket_2000,RE Basket 2000,serie_b2_d,Nicolas,Alberione,6,PG,ITA,True,57,2001-01-01
re_basket_2000,RE Basket 2000,serie_b2_d,Giovanni,Abreu Pablo,14,SF,ITA,True,57,2008-01-01
re_basket_2000,RE Basket 2000,serie_b2_d,Davide,Caiti,16,SF,ITA,True,53,2002-01-01
re_basket_2000,RE Basket 2000,serie_b2_d,Mustapha,Tamba,17,SF,ITA,True,52,N/D
re_basket_2000,RE Basket 2000,serie_b2_d,Andrea,Codeluppi,19,PF,ITA,True,51,2003-01-01
re_basket_2000,RE Basket 2000,serie_b2_d,Simone,Frashni,23,C,ITA,True,53,2007-01-01
re_basket_2000,RE Basket 2000,serie_b2_d,Angelo,Leoni Andrea,32,SF,ITA,True,54,2004-01-01
re_basket_2000,RE Basket 2000,serie_b2_d,Luca,Manfredotti,,SG,ITA,True,50,2008-01-01
re_basket_2000,RE Basket 2000,serie_b2_d,Andrea,Maranelli,,PF,ITA,True,49,N/D
re_basket_2000,RE Basket 2000,serie_b2_d,Giacomo,Miozzo,,PF,ITA,True,49,N/D
re_basket_2000,RE Basket 2000,serie_b2_d,Babacar,Samb,,SF,ITA,True,46,2008-01-01
re_basket_2000,RE Basket 2000,serie_b2_d,Matteo,Stroppa,,PG,ITA,True,46,2008-01-01
taurus_jesi,Taurus Jesi,serie_b2_d,Antonio,Tamiozzo Edoardo,0,SF,ITA,True,50,2008-01-01
taurus_jesi,Taurus Jesi,serie_b2_d,Dominic,Laffitte,1,PG,ITA,True,58,2000-01-01
taurus_jesi,Taurus Jesi,serie_b2_d,Andrea,Epifani,2,PG,ITA,True,56,2001-01-01
taurus_jesi,Taurus Jesi,serie_b2_d,Leonardo,Grifoni,4,PG,ITA,True,49,N/D
taurus_jesi,Taurus Jesi,serie_b2_d,Tristan,Buscarini,5,PG,ITA,True,52,2007-01-01
taurus_jesi,Taurus Jesi,serie_b2_d,Manuel,Loccioni,8,PG,ITA,True,45,2008-01-01
taurus_jesi,Taurus Jesi,serie_b2_d,Giulio,Morigi,9,SF,ITA,True,54,2006-01-01
taurus_jesi,Taurus Jesi,serie_b2_d,Elia,Falaschini,11,PF,ITA,True,48,N/D
taurus_jesi,Taurus Jesi,serie_b2_d,Cesare,Spernanzoni,15,SG,ITA,True,49,N/D
taurus_jesi,Taurus Jesi,serie_b2_d,Matteo,Maggioli,18,SF,ITA,True,49,N/D
taurus_jesi,Taurus Jesi,serie_b2_d,Giuseppe,Salvati,20,PF,ITA,True,49,N/D
taurus_jesi,Taurus Jesi,serie_b2_d,Luka,Lomtadze,21,C,ITA,True,57,2005-01-01
taurus_jesi,Taurus Jesi,serie_b2_d,Mario,Mancini,22,PF,ITA,True,56,1999-01-01
taurus_jesi,Taurus Jesi,serie_b2_d,Tashi,Ballanti Leny Etan,23,PF,ITA,True,49,N/D
taurus_jesi,Taurus Jesi,serie_b2_d,Filippo,Socci,25,PG,ITA,True,48,N/D
taurus_jesi,Taurus Jesi,serie_b2_d,Mawulolo,Sourou Jean Paul,28,C,ITA,True,49,N/D
taurus_jesi,Taurus Jesi,serie_b2_d,Leonardo,Mattarelli,30,PF,ITA,True,57,2004-01-01
taurus_jesi,Taurus Jesi,serie_b2_d,Carlos,Fernandez Pena Emanuel,,PG,ITA,True,56,2002-01-01
taurus_jesi,Taurus Jesi,serie_b2_d,Andrea,Spina Diana,,SG,ITA,True,49,2005-01-01
virtus_imola,Virtus Imola,serie_b2_d,Daniel,Mwambila Kena,4,C,ITA,True,55,2004-01-01
virtus_imola,Virtus Imola,serie_b2_d,Theo,Anchisi,6,PG,ITA,True,52,2005-01-01
virtus_imola,Virtus Imola,serie_b2_d,Riccardo,Baldassarri,7,SF,ITA,True,53,2006-01-01
virtus_imola,Virtus Imola,serie_b2_d,Gift,Odigie,8,PF,ITA,True,50,2000-01-01
virtus_imola,Virtus Imola,serie_b2_d,Giorgio,Manna,9,PF,ITA,True,52,2004-01-01
virtus_imola,Virtus Imola,serie_b2_d,Primoz,Kmetic,10,SG,ITA,True,58,2001-01-01
virtus_imola,Virtus Imola,serie_b2_d,Alex,Cosma,18,C,ITA,True,45,2008-01-01
virtus_imola,Virtus Imola,serie_b2_d,Mourtada,Gaye Serigne,21,SF,ITA,True,55,2004-01-01
virtus_imola,Virtus Imola,serie_b2_d,Giacomo,Sanguinetti,22,PG,ITA,True,56,1990-01-01
virtus_imola,Virtus Imola,serie_b2_d,Stefano,Pisapia,25,PG,ITA,True,53,2005-01-01
virtus_imola,Virtus Imola,serie_b2_d,Zdravko,Okiljevic,33,PF,ITA,True,49,2001-01-01
virtus_imola,Virtus Imola,serie_b2_d,Joel,Fokou Ngnoudie,47,C,ITA,True,50,2000-01-01
virtus_imola,Virtus Imola,serie_b2_d,©,Vitale Donato,77,PG,ITA,True,56,1998-01-01
virtus_terni,Virtus Terni,serie_b2_d,Moustapha,Lo,0,SG,ITA,True,59,2003-01-01
virtus_terni,Virtus Terni,serie_b2_d,Albi,Metalla,4,SG,ITA,True,50,1997-01-01
virtus_terni,Virtus Terni,serie_b2_d,Emanuele,Montigiani,6,SF,ITA,True,50,N/D
virtus_terni,Virtus Terni,serie_b2_d,Lorenzo,Baccetti,8,PG,ITA,True,51,2005-01-01
virtus_terni,Virtus Terni,serie_b2_d,Gabriele,Peruzzi,10,C,ITA,True,45,2008-01-01
virtus_terni,Virtus Terni,serie_b2_d,Alessandro,Paesano,12,PF,ITA,True,57,1993-01-01
virtus_terni,Virtus Terni,serie_b2_d,Giacomo,Comastri,13,C,ITA,True,50,2004-01-01
virtus_terni,Virtus Terni,serie_b2_d,E.,Donkor Osei Mcraffael,14,C,ITA,True,54,2003-01-01
virtus_terni,Virtus Terni,serie_b2_d,Lorenzo,Manganotti,15,SG,ITA,True,53,2006-01-01
virtus_terni,Virtus Terni,serie_b2_d,©,Amadio Francesco,16,PG,ITA,True,53,1998-01-01
virtus_terni,Virtus Terni,serie_b2_d,Giovanni,Carenza,17,PF,ITA,True,49,1988-01-01
virtus_terni,Virtus Terni,serie_b2_d,Andrea,Marra,18,SG,ITA,True,54,2003-01-01
virtus_terni,Virtus Terni,serie_b2_d,Mattia,Bassetti,23,PG,ITA,True,57,2000-01-01
virtus_terni,Virtus Terni,serie_b2_d,Aleksandrov,Kovachev Martin,35,PF,ITA,True,55,2004-01-01
virtus_terni,Virtus Terni,serie_b2_d,Emmanuel,Aigbekaen,,C,ITA,True,45,2006-01-01
virtus_terni,Virtus Terni,serie_b2_d,Maxwell,Asante,,SF,ITA,True,45,2007-01-01
virtus_terni,Virtus Terni,serie_b2_d,Pietro,Mandrelli,,SG,ITA,True,45,2007-01-01
virtus_terni,Virtus Terni,serie_b2_d,Alex,Nesu,,PG,ITA,True,45,2007-01-01
adria_bari,Adria Bari,serie_b2_e,Gianluca,Pierucci,0,PG,ITA,True,59,2000-01-01
adria_bari,Adria Bari,serie_b2_e,Andrea,Guerrieri,1,C,ITA,True,49,N/D
adria_bari,Adria Bari,serie_b2_e,Marco,Guerrieri,2,SF,ITA,True,49,N/D
adria_bari,Adria Bari,serie_b2_e,Bienvenido,Galicia Junior,4,PG,ITA,True,56,2004-01-01
adria_bari,Adria Bari,serie_b2_e,Vasilije,Musikic,5,PF,ITA,True,56,2003-01-01
adria_bari,Adria Bari,serie_b2_e,Mihael,Linde,6,SG,ITA,True,55,2003-01-01
adria_bari,Adria Bari,serie_b2_e,Mihajlo,Veljkovic,7,SF,ITA,True,55,2004-01-01
adria_bari,Adria Bari,serie_b2_e,Dario,De Lucia,8,SG,ITA,True,49,N/D
adria_bari,Adria Bari,serie_b2_e,Pietro,Talluto Mattia,10,PG,ITA,True,52,2005-01-01
adria_bari,Adria Bari,serie_b2_e,Antonio,Bavaro,16,SF,ITA,True,45,2007-01-01
adria_bari,Adria Bari,serie_b2_e,Matej,Petrovic,23,C,ITA,True,54,2005-01-01
adria_bari,Adria Bari,serie_b2_e,Francesco,Magugliani,90,C,ITA,True,58,2003-01-01
adria_bari,Adria Bari,serie_b2_e,Lorenzo,Balena,,SF,ITA,True,45,2008-01-01
adria_bari,Adria Bari,serie_b2_e,Lazaro,Diaz Raul,,SF,ITA,True,57,1998-01-01
adria_bari,Adria Bari,serie_b2_e,*,Marchioli Mauro,,SG,ITA,True,50,2003-01-01
amatori_pescara,Amatori Pescara,serie_b2_e,Omar,Al Alosy,1,SF,ITA,True,50,2007-01-01
amatori_pescara,Amatori Pescara,serie_b2_e,Emanuele,Falappi Leonardo,2,PF,ITA,True,53,2004-01-01
amatori_pescara,Amatori Pescara,serie_b2_e,Luigi,Perella Manolo,3,PG,ITA,True,57,2004-01-01
amatori_pescara,Amatori Pescara,serie_b2_e,Pietro,Basta,4,SG,ITA,True,56,2006-01-01
amatori_pescara,Amatori Pescara,serie_b2_e,Pietro,Lisini,5,SF,ITA,True,55,2005-01-01
amatori_pescara,Amatori Pescara,serie_b2_e,Yehor,Druzheliubov,6,PF,ITA,True,50,2007-01-01
amatori_pescara,Amatori Pescara,serie_b2_e,Alberto,Serafini,7,SF,ITA,True,58,1993-01-01
amatori_pescara,Amatori Pescara,serie_b2_e,Davide,Pucci,8,PG,ITA,True,55,1998-01-01
amatori_pescara,Amatori Pescara,serie_b2_e,Zelalem,Di Battista,10,PG,ITA,True,46,2006-01-01
amatori_pescara,Amatori Pescara,serie_b2_e,Tommaso,Petrelli,11,SF,ITA,True,49,N/D
amatori_pescara,Amatori Pescara,serie_b2_e,Maxim,Fesik,16,SF,ITA,True,45,2007-01-01
amatori_pescara,Amatori Pescara,serie_b2_e,Cristiano,Tacconelli,22,SG,ITA,True,48,N/D
amatori_pescara,Amatori Pescara,serie_b2_e,Niccolò,Alfieri,24,SG,ITA,True,48,N/D
amatori_pescara,Amatori Pescara,serie_b2_e,Brian,Dervishi,34,SF,ITA,True,50,2006-01-01
amatori_pescara,Amatori Pescara,serie_b2_e,Lorenzo,Capitanio,,C,ITA,True,49,N/D
amatori_pescara,Amatori Pescara,serie_b2_e,Emanuele,Musci,,C,ITA,True,58,1992-01-01
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,Joaquin,Galarza Leon,3,C,ITA,True,46,2006-01-01
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,Joaquin,Gamazo Emilio,7,SF,ITA,True,58,1991-01-01
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,Maria,Manzo Umberto,11,PG,ITA,True,45,2008-01-01
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,Michele,Caverni,12,SG,ITA,True,55,1996-01-01
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,Pietro,Sablich,15,SF,ITA,True,49,2003-01-01
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,Luca,Bettinelli,21,SF,ITA,True,49,N/D
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,Gabriele,Pedrotti,37,SF,ITA,True,46,2007-01-01
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,Patrick,Gatti,44,SF,ITA,True,58,2001-01-01
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,Matteo,Balducci,53,PG,ITA,True,53,2006-01-01
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,Leonardo,Ciribeni,56,SG,ITA,True,57,1992-01-01
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,Filippo,Coen,68,SF,ITA,True,45,2008-01-01
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,Lorenzo,Lovato,88,SF,ITA,True,58,2001-01-01
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,Valerio,Pesaresi,90,SF,ITA,True,46,2007-01-01
attila_jr_porto_recanati,Attila Jr Porto Recanati,serie_b2_e,*,Virgili Matteo,,PF,ITA,True,45,2006-01-01
basket_corato,Basket Corato,serie_b2_e,Massimo,Morino,00,SF,ITA,True,45,2008-01-01
basket_corato,Basket Corato,serie_b2_e,Pio,Manisi Marco,2,PG,ITA,True,49,2002-01-01
basket_corato,Basket Corato,serie_b2_e,Alberto,Rapini Francesco,5,SG,ITA,True,56,2004-01-01
basket_corato,Basket Corato,serie_b2_e,Lorenzo,Torrigiani,7,C,ITA,True,57,2002-01-01
basket_corato,Basket Corato,serie_b2_e,Francisco,Ortolà,8,SF,ITA,True,48,N/D
basket_corato,Basket Corato,serie_b2_e,Francesco,D'Agnano,10,SG,ITA,True,55,2005-01-01
basket_corato,Basket Corato,serie_b2_e,Alfredo,Giuliani,11,SF,ITA,True,45,2008-01-01
basket_corato,Basket Corato,serie_b2_e,Andrija,Mrkaic,13,SF,ITA,True,48,N/D
basket_corato,Basket Corato,serie_b2_e,Andrea,Braga,14,SF,ITA,True,52,2006-01-01
basket_corato,Basket Corato,serie_b2_e,Dario,Boccasavia,15,PF,ITA,True,55,1998-01-01
basket_corato,Basket Corato,serie_b2_e,Tim,Hoeve,21,SG,ITA,True,57,1998-01-01
basket_corato,Basket Corato,serie_b2_e,De Lorenzo Pietro,Da Rin,22,PF,ITA,True,50,2005-01-01
basket_corato,Basket Corato,serie_b2_e,Francesco,D'Avanzo,23,C,ITA,True,45,2008-01-01
basket_corato,Basket Corato,serie_b2_e,Giacomo,Todisco,43,SF,ITA,True,49,N/D
basket_corato,Basket Corato,serie_b2_e,Maria,Giannattasio Lorenzo,45,SG,ITA,True,45,2008-01-01
basket_corato,Basket Corato,serie_b2_e,Matteo,Costoli,46,PG,ITA,True,56,2006-01-01
basket_corato,Basket Corato,serie_b2_e,Isacco,Marchet,46,SF,ITA,True,56,2006-01-01
basket_corato,Basket Corato,serie_b2_e,Carlo,Sanna,77,SF,ITA,True,45,2008-01-01
basket_corato,Basket Corato,serie_b2_e,Nicolò,Ferlante,,SF,ITA,True,49,N/D
basket_corato,Basket Corato,serie_b2_e,Vincenzo,Grassi,,C,ITA,True,49,N/D
basket_corato,Basket Corato,serie_b2_e,Dario,Sanna,,PG,ITA,True,49,N/D
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,Marco,Venga,2,PF,ITA,True,49,2003-01-01
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,Nenad,Jovanovic,7,PG,ITA,True,59,2004-01-01
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,Giovanni,Minore,8,PF,ITA,True,55,2003-01-01
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,Giulio,Ballati Andrea,10,SG,ITA,True,54,2004-01-01
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,Nejc,Zupan,12,PF,ITA,True,58,1996-01-01
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,Giuseppe,Basile Nicolò,13,PG,ITA,True,52,1995-01-01
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,Andrea,Calisi,20,SG,ITA,True,55,1998-01-01
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,Niccolò,Pieri,24,PF,ITA,True,56,2004-01-01
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,D.,Thioune Elhadji Ndiaga,44,C,ITA,True,56,2001-01-01
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,Denis,Barnaba,78,SF,ITA,True,48,2003-01-01
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,Francesco,Caccavo Massimo,,SF,ITA,True,46,2008-01-01
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,Nicolò,Cutrignelli,,SG,ITA,True,45,2008-01-01
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,Typhan,Ngonga Atiodjia,,C,ITA,True,49,N/D
basket_monopoli_2019,Basket Monopoli 2019,serie_b2_e,Pio,Vinciguerra Riccardo,,SF,ITA,True,49,2002-01-01
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,Giovanni,Greco,0,PF,ITA,True,53,2004-01-01
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,Antonio,Lopez Diego,1,PG,ITA,True,49,N/D
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,Santino,Fernandez Landra,2,SG,ITA,True,48,N/D
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,Mouhamed,Thioye Papa,5,PF,ITA,True,50,N/D
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,Benjamin,Beyrne Gomez Santiago,7,SG,ITA,True,58,2004-01-01
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,Chrysostom,Chukwuma,8,SG,ITA,True,58,1996-01-01
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,©,Pulli Vincenzo,11,C,ITA,True,52,1998-01-01
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,Cosimo,De Fazio,17,PG,ITA,True,48,N/D
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,Alfonso,Di Ianni,22,C,ITA,True,57,1997-01-01
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,Francesco,Rosso,23,C,ITA,True,53,2007-01-01
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,Paolo,Mazzeo,29,SG,ITA,True,47,2004-01-01
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,Francesco,Mizerniuk,33,SF,ITA,True,57,2007-01-01
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,Goffredo,Errico,45,PF,ITA,True,54,N/D
dinamo_brindisi,Dinamo Brindisi,serie_b2_e,Alessandro,Guido,,SG,ITA,True,49,2002-01-01
lions_bisceglie,Lions Bisceglie,serie_b2_e,Kristo,Como,0,PF,ITA,True,49,N/D
lions_bisceglie,Lions Bisceglie,serie_b2_e,Busà Leonardo ©,Di Dio,6,PG,ITA,True,58,2000-01-01
lions_bisceglie,Lions Bisceglie,serie_b2_e,Anoir,Filahi,7,C,ITA,True,52,2000-01-01
lions_bisceglie,Lions Bisceglie,serie_b2_e,Carmine,Caporaso,8,SF,ITA,True,52,2006-01-01
lions_bisceglie,Lions Bisceglie,serie_b2_e,Giuseppe,Rutigliano,12,SG,ITA,True,46,2007-01-01
lions_bisceglie,Lions Bisceglie,serie_b2_e,Tengo,Gogishvili,13,SG,ITA,True,55,2005-01-01
lions_bisceglie,Lions Bisceglie,serie_b2_e,Matteo,Marangon,15,PF,ITA,True,53,2004-01-01
lions_bisceglie,Lions Bisceglie,serie_b2_e,Nicolò,Ricchitelli,16,SF,ITA,True,49,N/D
lions_bisceglie,Lions Bisceglie,serie_b2_e,Alessandro,Delvecchio,20,PF,ITA,True,46,2007-01-01
lions_bisceglie,Lions Bisceglie,serie_b2_e,Francesco,Ferrante,21,C,ITA,True,49,N/D
lions_bisceglie,Lions Bisceglie,serie_b2_e,Davide,Frizzarin,23,SG,ITA,True,56,2003-01-01
lions_bisceglie,Lions Bisceglie,serie_b2_e,Giuseppe,Prascina Claudio,27,SG,ITA,True,49,N/D
lions_bisceglie,Lions Bisceglie,serie_b2_e,Lazar,Vukobrat,28,PF,ITA,True,55,2003-01-01
lions_bisceglie,Lions Bisceglie,serie_b2_e,Fabio,Galantino,36,PG,ITA,True,49,1996-01-01
lions_bisceglie,Lions Bisceglie,serie_b2_e,Beni,Fungula,,SF,ITA,True,58,1999-01-01
lions_bisceglie,Lions Bisceglie,serie_b2_e,Francesco,Pignatiello,,SG,ITA,True,49,N/D
lions_bisceglie,Lions Bisceglie,serie_b2_e,*,Ivankovic Mark Filip,,SF,ITA,True,53,2003-01-01
new_virtus_mesagne,New Virtus Mesagne,serie_b2_e,Uchenna,Ani,1,SF,ITA,True,58,2000-01-01
new_virtus_mesagne,New Virtus Mesagne,serie_b2_e,Karim,Idrissou Abdoul,3,C,ITA,True,53,2000-01-01
new_virtus_mesagne,New Virtus Mesagne,serie_b2_e,Matteo,Montanile,6,SG,ITA,True,46,2007-01-01
new_virtus_mesagne,New Virtus Mesagne,serie_b2_e,Cipriano,Nicoletti,7,C,ITA,True,45,2008-01-01
new_virtus_mesagne,New Virtus Mesagne,serie_b2_e,Andrea,Arnaldo,8,SF,ITA,True,55,2002-01-01
new_virtus_mesagne,New Virtus Mesagne,serie_b2_e,Bautista,Fouce Romani Juan,10,PG,ITA,True,58,1997-01-01
new_virtus_mesagne,New Virtus Mesagne,serie_b2_e,Denys,Karabets,13,SF,ITA,True,49,N/D
new_virtus_mesagne,New Virtus Mesagne,serie_b2_e,Riziero,Ponziani,14,C,ITA,True,55,1994-01-01
new_virtus_mesagne,New Virtus Mesagne,serie_b2_e,Leval,Aliluiko,20,SG,ITA,True,49,N/D
new_virtus_mesagne,New Virtus Mesagne,serie_b2_e,©,Giuri Marco,21,PG,ITA,True,57,1988-01-01
new_virtus_mesagne,New Virtus Mesagne,serie_b2_e,Luigi,Coppola,35,SG,ITA,True,53,1998-01-01
new_virtus_mesagne,New Virtus Mesagne,serie_b2_e,Josue,Bangu Mbenza,94,SG,ITA,True,50,2004-01-01
new_virtus_mesagne,New Virtus Mesagne,serie_b2_e,Vito,Colella Angelo,,SG,ITA,True,49,N/D
nuovo_basket_aquilano,Nuovo Basket Aquilano,serie_b2_e,Alessandro,Bologna,4,PG,ITA,True,49,2005-01-01
nuovo_basket_aquilano,Nuovo Basket Aquilano,serie_b2_e,Francesco,Compagnoni,5,PG,ITA,True,55,1995-01-01
nuovo_basket_aquilano,Nuovo Basket Aquilano,serie_b2_e,Maria,Ciccarelli Giovanni,6,SF,ITA,True,48,N/D
nuovo_basket_aquilano,Nuovo Basket Aquilano,serie_b2_e,Niccolò,Nardecchia,9,PF,ITA,True,49,2002-01-01
nuovo_basket_aquilano,Nuovo Basket Aquilano,serie_b2_e,Daniele,Marrucci,10,SG,ITA,True,53,2000-01-01
nuovo_basket_aquilano,Nuovo Basket Aquilano,serie_b2_e,Federico,Bischetti,12,SF,ITA,True,56,2002-01-01
nuovo_basket_aquilano,Nuovo Basket Aquilano,serie_b2_e,Guido,Berardi,13,PF,ITA,True,50,2003-01-01
nuovo_basket_aquilano,Nuovo Basket Aquilano,serie_b2_e,Pietro,Alfonsetti,14,SF,ITA,True,46,2007-01-01
nuovo_basket_aquilano,Nuovo Basket Aquilano,serie_b2_e,Ivan,Cecchi Leandro,18,PF,ITA,True,58,1988-01-01
nuovo_basket_aquilano,Nuovo Basket Aquilano,serie_b2_e,Kurt,Cassar,19,C,ITA,True,58,1999-01-01
nuovo_basket_aquilano,Nuovo Basket Aquilano,serie_b2_e,Federico,Cabas,30,SF,ITA,True,49,N/D
nuovo_basket_aquilano,Nuovo Basket Aquilano,serie_b2_e,Francesco,Tuccella,77,PF,ITA,True,57,2004-01-01
nuovo_basket_aquilano,Nuovo Basket Aquilano,serie_b2_e,Jovan,Filipovic,,SF,ITA,True,47,2004-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Alessio,Bolis,1,SF,ITA,True,53,1997-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Emmanuel,Adeola Adekunle,2,PF,ITA,True,55,2004-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Mitchell,Poletti,4,C,ITA,True,56,1988-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Maria,Castellitto Angelo,8,PG,ITA,True,49,2005-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Matteo,Valente,13,PG,ITA,True,46,2007-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Francesco,Morciano,14,C,ITA,True,49,1996-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Andrea,D'Apice,20,PF,ITA,True,50,2004-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Riccardo,Bartolozzi,21,PF,ITA,True,58,1995-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Ezequiel,Fraga Perez Lautaro,22,PG,ITA,True,56,1992-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Kostantin,Berov Chavdar,24,SF,ITA,True,49,N/D
palla9_nardo,PallA9 Nardò,serie_b2_e,Francesco,Grassi,32,SG,ITA,True,58,2004-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Enzo,Bissok Emmanuel,34,SF,ITA,True,45,2008-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Giuseppe,Rosciglione,37,SF,ITA,True,46,2008-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Ilia,Boev,77,C,ITA,True,52,2001-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Samuel,Barone,,C,ITA,True,45,2008-01-01
palla9_nardo,PallA9 Nardò,serie_b2_e,Matteo,Palermo,,SG,ITA,True,57,1991-01-01
pallacanestro_recanati,Pallacanestro Recanati,serie_b2_e,Alessio,Re,3,SF,ITA,True,58,2002-01-01
pallacanestro_recanati,Pallacanestro Recanati,serie_b2_e,Simone,Centanni,6,PG,ITA,True,58,1991-01-01
pallacanestro_recanati,Pallacanestro Recanati,serie_b2_e,Tommaso,Micozzi,7,SF,ITA,True,48,N/D
pallacanestro_recanati,Pallacanestro Recanati,serie_b2_e,Andrea,Gurini,9,SG,ITA,True,50,1994-01-01
pallacanestro_recanati,Pallacanestro Recanati,serie_b2_e,Filippo,Guerra,11,PG,ITA,True,57,1997-01-01
pallacanestro_recanati,Pallacanestro Recanati,serie_b2_e,Michele,Filippucci,12,PG,ITA,True,45,2008-01-01
pallacanestro_recanati,Pallacanestro Recanati,serie_b2_e,Mal,Tusuni,15,SF,ITA,True,46,2007-01-01
pallacanestro_recanati,Pallacanestro Recanati,serie_b2_e,Riccardo,Arienti,17,PG,ITA,True,56,2002-01-01
pallacanestro_recanati,Pallacanestro Recanati,serie_b2_e,Gianni,Sabbatini,21,PF,ITA,True,52,1999-01-01
pallacanestro_recanati,Pallacanestro Recanati,serie_b2_e,Maria,Moretti Massimo,33,C,ITA,True,55,2003-01-01
pallacanestro_recanati,Pallacanestro Recanati,serie_b2_e,Simone,Pozzetti,55,SF,ITA,True,58,1990-01-01
pallacanestro_recanati,Pallacanestro Recanati,serie_b2_e,Leonardo,Del Sole,,PF,ITA,True,56,2000-01-01
pallacanestro_recanati,Pallacanestro Recanati,serie_b2_e,*,Crucianelli Mattia,,C,ITA,True,46,2006-01-01
valentino_castellaneta,Valentino Castellaneta,serie_b2_e,Marco,Modena,00,SF,ITA,True,58,2007-01-01
valentino_castellaneta,Valentino Castellaneta,serie_b2_e,Umberto,Mazzarella,1,SG,ITA,True,54,2006-01-01
valentino_castellaneta,Valentino Castellaneta,serie_b2_e,Antonio,Basile,4,SF,ITA,True,45,2008-01-01
valentino_castellaneta,Valentino Castellaneta,serie_b2_e,Emils,Mucenieks,9,SF,ITA,True,57,2006-01-01
valentino_castellaneta,Valentino Castellaneta,serie_b2_e,Enzo,Clement Divine,10,SG,ITA,True,54,2006-01-01
valentino_castellaneta,Valentino Castellaneta,serie_b2_e,Alessandro,Luparia,11,SF,ITA,True,55,2006-01-01
valentino_castellaneta,Valentino Castellaneta,serie_b2_e,David,Petrushevski,12,SF,ITA,True,53,2006-01-01
valentino_castellaneta,Valentino Castellaneta,serie_b2_e,Ralfs,Skesters,32,C,ITA,True,56,2001-01-01
valentino_castellaneta,Valentino Castellaneta,serie_b2_e,Domenico,Comes,55,SF,ITA,True,45,2008-01-01
valentino_castellaneta,Valentino Castellaneta,serie_b2_e,*,Cavicchi Leonardo,,SG,ITA,True,52,2004-01-01
valentino_castellaneta,Valentino Castellaneta,serie_b2_e,*,Sessi Francesco,,PF,ITA,True,54,2006-01-01
vigor_matelica,Vigor Matelica,serie_b2_e,Ettore,Pacini,0,SF,ITA,True,46,2008-01-01
vigor_matelica,Vigor Matelica,serie_b2_e,Mattia,Galeassi,1,SF,ITA,True,45,2008-01-01
vigor_matelica,Vigor Matelica,serie_b2_e,Luca,Valle,3,PG,ITA,True,55,2002-01-01
vigor_matelica,Vigor Matelica,serie_b2_e,Lorenzo,Panzini,4,PG,ITA,True,53,1990-01-01
vigor_matelica,Vigor Matelica,serie_b2_e,Vittorio,Liberati,5,SG,ITA,True,55,2005-01-01
vigor_matelica,Vigor Matelica,serie_b2_e,Simone,Mentonelli,6,SG,ITA,True,49,2000-01-01
vigor_matelica,Vigor Matelica,serie_b2_e,Cristiano,Guidolin,11,PF,ITA,True,53,2006-01-01
vigor_matelica,Vigor Matelica,serie_b2_e,Jakov,Milosevic,13,SF,ITA,True,58,1999-01-01
vigor_matelica,Vigor Matelica,serie_b2_e,Angelo,Mattei,15,SF,ITA,True,49,N/D
vigor_matelica,Vigor Matelica,serie_b2_e,Simone,Doneda,21,PF,ITA,True,55,2001-01-01
vigor_matelica,Vigor Matelica,serie_b2_e,Leonardo,Prenga,22,C,ITA,True,56,2004-01-01
vigor_matelica,Vigor Matelica,serie_b2_e,Alessio,Mazzotti,27,SF,ITA,True,52,2003-01-01
vigor_matelica,Vigor Matelica,serie_b2_e,Flavio,Gay,44,SG,ITA,True,57,1998-01-01
vigor_matelica,Vigor Matelica,serie_b2_e,Gabriele,Pierantoni,46,PG,ITA,True,49,N/D
vigor_matelica,Vigor Matelica,serie_b2_e,Aleksandar,Marcius,55,C,ITA,True,59,1990-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Hakim,Charfi,2,PG,ITA,True,55,2002-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Domenico,Buccolini Raffaele,4,SF,ITA,True,45,2007-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Emanuele,Berta,5,SF,ITA,True,46,2007-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Alessandro,De Florio,7,PG,ITA,True,55,2006-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Oliver,Bruni,8,SF,ITA,True,57,2005-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Giovanni,Natuzzi,9,SG,ITA,True,45,2008-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Giacomo,Baleani,10,SF,ITA,True,46,2008-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Illia,Zaiets,11,SG,ITA,True,57,2001-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Mamoutou,Ouattara Zoubairou,12,C,ITA,True,50,2004-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Giulio,Cegna,13,SF,ITA,True,45,2008-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Alessandro,Conti,14,SF,ITA,True,45,2008-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Alessandro,Seri,15,SF,ITA,True,45,2008-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Fulvio,Iannotti,18,SF,ITA,True,52,2007-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Gianmarco,Sorrentino,19,SF,ITA,True,49,2003-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Julian,Gardini,22,PF,ITA,True,50,2007-01-01
virtus_civitanova,Virtus Civitanova,serie_b2_e,Alessandro,Milone,24,SF,ITA,True,54,2006-01-01
virtus_matera,Virtus Matera,serie_b2_e,Dimitrije,Stankovic,3,SG,ITA,True,52,2006-01-01
virtus_matera,Virtus Matera,serie_b2_e,Tomas,Balciunas,4,C,ITA,True,54,2000-01-01
virtus_matera,Virtus Matera,serie_b2_e,Antonio,Cioppa,7,PG,ITA,True,55,1999-01-01
virtus_matera,Virtus Matera,serie_b2_e,Andrew,Simon Ugochukwu,8,PG,ITA,True,57,2002-01-01
virtus_matera,Virtus Matera,serie_b2_e,Jacopo,Ragusa,9,SF,ITA,True,54,2000-01-01
virtus_matera,Virtus Matera,serie_b2_e,Francesco,Maraglino,11,PG,ITA,True,46,2007-01-01
virtus_matera,Virtus Matera,serie_b2_e,Christian,Osaigbovo Owens,15,PF,ITA,True,45,2007-01-01
virtus_matera,Virtus Matera,serie_b2_e,Cedric,Ly-lee Danwe Keller,16,SF,ITA,True,56,2001-01-01
virtus_matera,Virtus Matera,serie_b2_e,Jacopo,Soliani,17,PG,ITA,True,53,2003-01-01
virtus_matera,Virtus Matera,serie_b2_e,Christian,Belgrano,18,PG,ITA,True,45,2008-01-01
virtus_matera,Virtus Matera,serie_b2_e,Andrea,Longobardi,29,SF,ITA,True,49,N/D
virtus_matera,Virtus Matera,serie_b2_e,Tommaso,Contini,71,PF,ITA,True,52,1999-01-01
virtus_matera,Virtus Matera,serie_b2_e,Marcus,Brown,,SG,ITA,True,58,1998-01-01
virtus_matera,Virtus Matera,serie_b2_e,Giovanni,Carlucci Diego,,PF,ITA,True,49,N/D
virtus_matera,Virtus Matera,serie_b2_e,Raffaele,Dottorini,,SF,ITA,True,49,N/D
virtus_matera,Virtus Matera,serie_b2_e,Mario,Galli,,PG,ITA,True,49,N/D
virtus_matera,Virtus Matera,serie_b2_e,Nicolò,Manco,,PF,ITA,True,49,N/D
virtus_matera,Virtus Matera,serie_b2_e,Giuseppe,Serino,,SF,ITA,True,49,N/D
virtus_matera,Virtus Matera,serie_b2_e,Vincenzo,Taddeo,,PG,ITA,True,54,2000-01-01
virtus_matera,Virtus Matera,serie_b2_e,*,Labovic Bozidar,,SG,ITA,True,53,2000-01-01
virtus_molfetta,Virtus Molfetta,serie_b2_e,Marco,Di Marzio,3,PF,ITA,True,52,2005-01-01
virtus_molfetta,Virtus Molfetta,serie_b2_e,Stefan,Galic,4,PF,ITA,True,55,2002-01-01
virtus_molfetta,Virtus Molfetta,serie_b2_e,Carlo,Spernanzoni,5,SF,ITA,True,50,2005-01-01
virtus_molfetta,Virtus Molfetta,serie_b2_e,Gabriele,Cambria,7,PF,ITA,True,58,2005-01-01
virtus_molfetta,Virtus Molfetta,serie_b2_e,Samuel,Ogiemwonyi Eghosa,9,SG,ITA,True,54,2003-01-01
virtus_molfetta,Virtus Molfetta,serie_b2_e,Antonio,Postigo Lopez,10,PG,ITA,True,58,2006-01-01
virtus_molfetta,Virtus Molfetta,serie_b2_e,Joseph,Tangala Tchoubou Raoul,12,SF,ITA,True,49,2006-01-01
virtus_molfetta,Virtus Molfetta,serie_b2_e,Saverio,Bellarosa Tommaso,13,SF,ITA,True,55,2005-01-01
virtus_molfetta,Virtus Molfetta,serie_b2_e,Felipe,Franch,13,SF,ITA,True,45,2007-01-01
virtus_molfetta,Virtus Molfetta,serie_b2_e,Alessio,Natalini,14,PG,ITA,True,52,2003-01-01
virtus_molfetta,Virtus Molfetta,serie_b2_e,Maria,Sasso Anselmo,22,PG,ITA,True,52,2007-01-01
virtus_molfetta,Virtus Molfetta,serie_b2_e,Davide,Mezzina,44,SF,ITA,True,53,2003-01-01
virtus_molfetta,Virtus Molfetta,serie_b2_e,*,Incremona Tommaso,,PG,ITA,True,47,2004-01-01
air_basket_termoli,Air Basket Termoli,serie_b2_f,Tarik,Hajrovic,0,C,ITA,True,56,2000-01-01
air_basket_termoli,Air Basket Termoli,serie_b2_f,Danilo,Pavicevic,4,SG,ITA,True,55,2003-01-01
air_basket_termoli,Air Basket Termoli,serie_b2_f,Alessio,Pitardi,5,PG,ITA,True,46,2007-01-01
air_basket_termoli,Air Basket Termoli,serie_b2_f,Sergio,Rupil Del Risco,7,SF,ITA,True,58,1994-01-01
air_basket_termoli,Air Basket Termoli,serie_b2_f,Vladyslav,Radchenko Vladyslav,8,C,ITA,True,55,N/D
air_basket_termoli,Air Basket Termoli,serie_b2_f,Mahamadou,Diarra,13,SF,ITA,True,56,2005-01-01
air_basket_termoli,Air Basket Termoli,serie_b2_f,Riccardo,Sprocatti,18,SG,ITA,True,45,2008-01-01
air_basket_termoli,Air Basket Termoli,serie_b2_f,Papa,Sow,19,SG,ITA,True,56,2008-01-01
air_basket_termoli,Air Basket Termoli,serie_b2_f,Nicolò,Stivaletta,20,SF,ITA,True,50,2003-01-01
air_basket_termoli,Air Basket Termoli,serie_b2_f,Francesco,De Lisio,23,C,ITA,True,45,2008-01-01
air_basket_termoli,Air Basket Termoli,serie_b2_f,Francesco,Tironi,24,SF,ITA,True,49,N/D
air_basket_termoli,Air Basket Termoli,serie_b2_f,Matteo,Grimaldi,33,PF,ITA,True,57,2004-01-01
air_basket_termoli,Air Basket Termoli,serie_b2_f,Manuel,Lanzone,,PG,ITA,True,45,2008-01-01
air_basket_termoli,Air Basket Termoli,serie_b2_f,Alvi,Leskoviku,,PF,ITA,True,49,N/D
air_basket_termoli,Air Basket Termoli,serie_b2_f,Nicolò,Miglio,,PG,ITA,True,46,2008-01-01
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Francisco,Zustovich,2,PG,ITA,True,56,2006-01-01
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Alessio,Izzo,3,SG,ITA,True,57,2001-01-01
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Simone,Cardinali,4,PF,ITA,True,52,2004-01-01
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Franco,Gallo Zuasnabal,5,PG,ITA,True,58,2006-01-01
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Manuel,Granata,8,PF,ITA,True,53,2003-01-01
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Augusto,Martinez Matias,10,SG,ITA,True,49,1994-01-01
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Vladan,Arnaut,11,PF,ITA,True,52,2001-01-01
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Francesco,Borrelli,13,SG,ITA,True,46,2006-01-01
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Umberto,Falcone,24,SF,ITA,True,49,N/D
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Davide,Morano,28,SF,ITA,True,45,2008-01-01
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Bogdan,Milojevic,33,PF,ITA,True,59,1998-01-01
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Giovanni,D'Ambrosio,67,SF,ITA,True,49,N/D
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Sebastian,Redini,77,C,ITA,True,49,2005-01-01
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Edoardo,Cortese,,SF,ITA,True,58,2006-01-01
angri_pallacanestro,Angri Pallacanestro,serie_b2_f,Biagio,De Prisco,,SF,ITA,True,45,2008-01-01
basket_academy_catanzaro,Basket Academy Catanzaro,serie_b2_f,Jesus,Canestrari Marco,2,PG,ITA,True,54,2005-01-01
basket_academy_catanzaro,Basket Academy Catanzaro,serie_b2_f,Dorde,Tomcic,3,PF,ITA,True,54,2001-01-01
basket_academy_catanzaro,Basket Academy Catanzaro,serie_b2_f,Matteo,Tersillo,4,SG,ITA,True,49,2001-01-01
basket_academy_catanzaro,Basket Academy Catanzaro,serie_b2_f,Pasquale,Battaglia,6,SG,ITA,True,58,1993-01-01
basket_academy_catanzaro,Basket Academy Catanzaro,serie_b2_f,Giordano,Chakir,8,C,ITA,True,56,1998-01-01
basket_academy_catanzaro,Basket Academy Catanzaro,serie_b2_f,Andrea,Procopio Pietro,9,PG,ITA,True,50,1999-01-01
basket_academy_catanzaro,Basket Academy Catanzaro,serie_b2_f,Emilio,Albertinazzi,12,SF,ITA,True,53,2007-01-01
basket_academy_catanzaro,Basket Academy Catanzaro,serie_b2_f,Gedrius,Sakalas,13,PF,ITA,True,58,1993-01-01
basket_academy_catanzaro,Basket Academy Catanzaro,serie_b2_f,Luigi,Giovannini,20,SF,ITA,True,46,2007-01-01
basket_academy_catanzaro,Basket Academy Catanzaro,serie_b2_f,Simone,Turin,33,PF,ITA,True,50,2004-01-01
basket_academy_catanzaro,Basket Academy Catanzaro,serie_b2_f,Francesco,Giglio,38,SF,ITA,True,50,2007-01-01
basket_academy_catanzaro,Basket Academy Catanzaro,serie_b2_f,Giuseppe,Idone,73,C,ITA,True,46,2006-01-01
basket_academy_catanzaro,Basket Academy Catanzaro,serie_b2_f,Carlo,Porfilio,,PG,ITA,True,56,2001-01-01
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Miguelsalim,Dudo Belantebaker,00,C,ITA,True,54,2004-01-01
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Walter,Rianna,0,SF,ITA,True,53,1996-01-01
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Emanuele,Morvillo,2,SG,ITA,True,50,2005-01-01
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Antonio,Gruosso,3,SG,ITA,True,45,2008-01-01
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Gabriele,Amore,6,PG,ITA,True,49,N/D
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Valerio,Leone,7,SF,ITA,True,49,N/D
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Salvatore,Parrillo,8,SG,ITA,True,57,1992-01-01
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Paolo,Zanini,11,PF,ITA,True,54,2000-01-01
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Dario,Masotti Angelo,13,SF,ITA,True,49,N/D
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Gennaro,Iommelli,15,PF,ITA,True,52,2000-01-01
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Giovanni,Di Zuzio,16,SF,ITA,True,49,N/D
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,©,Murolo Andrea,17,PG,ITA,True,58,1996-01-01
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Leonardo,Volpe,22,SF,ITA,True,49,N/D
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Luca,Migone,25,SG,ITA,True,53,2006-01-01
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Alessandro,Di Febo,27,SG,ITA,True,54,2003-01-01
basket_benevento_2017,Basket Benevento 2017,serie_b2_f,Alessio,Giacomi,33,PF,ITA,True,56,2003-01-01
basket_school_messina,Basket School Messina,serie_b2_f,Salvatore,Maiorana,0,PG,ITA,True,55,2006-01-01
basket_school_messina,Basket School Messina,serie_b2_f,Leonardo,Marinelli,4,PG,ITA,True,56,2004-01-01
basket_school_messina,Basket School Messina,serie_b2_f,Antonio,Melvin Matteo,5,SF,ITA,True,50,2007-01-01
basket_school_messina,Basket School Messina,serie_b2_f,Tommaso,Vita,8,SF,ITA,True,49,N/D
basket_school_messina,Basket School Messina,serie_b2_f,Davide,Cangemi,9,PG,ITA,True,49,N/D
basket_school_messina,Basket School Messina,serie_b2_f,Bakir,Samardzic,13,SF,ITA,True,53,2004-01-01
basket_school_messina,Basket School Messina,serie_b2_f,Anri,Beltadze,14,PF,ITA,True,55,2005-01-01
basket_school_messina,Basket School Messina,serie_b2_f,Veljko,Dancetovic,16,SG,ITA,True,57,2004-01-01
basket_school_messina,Basket School Messina,serie_b2_f,Vuk,Gojkovic,18,PF,ITA,True,56,2005-01-01
basket_school_messina,Basket School Messina,serie_b2_f,Tidane,Keita Cheick,20,C,ITA,True,54,2005-01-01
basket_school_messina,Basket School Messina,serie_b2_f,Andrea,Contaldo,21,SF,ITA,True,45,2008-01-01
basket_school_messina,Basket School Messina,serie_b2_f,Gabriele,Serraino,27,SG,ITA,True,45,2007-01-01
basket_school_messina,Basket School Messina,serie_b2_f,Aaron,Lomele Boseli,77,SG,ITA,True,49,2004-01-01
basket_school_messina,Basket School Messina,serie_b2_f,Bozidar,Labovic,,SG,ITA,True,57,2000-01-01
bim_bum_basket_rende,Bim Bum Basket Rende,serie_b2_f,Mario,Gagliardi,4,SF,ITA,True,50,N/D
bim_bum_basket_rende,Bim Bum Basket Rende,serie_b2_f,Antonio,Misasi,5,SG,ITA,True,50,N/D
bim_bum_basket_rende,Bim Bum Basket Rende,serie_b2_f,Stefano,Scarpone,6,PG,ITA,True,55,2004-01-01
bim_bum_basket_rende,Bim Bum Basket Rende,serie_b2_f,Gianluca,Greco,8,PG,ITA,True,53,2007-01-01
bim_bum_basket_rende,Bim Bum Basket Rende,serie_b2_f,Dino,Bocevski,9,PF,ITA,True,54,2003-01-01
bim_bum_basket_rende,Bim Bum Basket Rende,serie_b2_f,Destiny,Osagie,11,SF,ITA,True,53,2006-01-01
bim_bum_basket_rende,Bim Bum Basket Rende,serie_b2_f,Giuseppe,Logozzo,14,SG,ITA,True,50,N/D
bim_bum_basket_rende,Bim Bum Basket Rende,serie_b2_f,Michel,Petuendju Yeyap Louis,15,SF,ITA,True,58,2003-01-01
bim_bum_basket_rende,Bim Bum Basket Rende,serie_b2_f,Christian,Prelati,18,SG,ITA,True,54,2007-01-01
bim_bum_basket_rende,Bim Bum Basket Rende,serie_b2_f,Antonio,Mazzoleni Federico,28,SG,ITA,True,53,2006-01-01
bim_bum_basket_rende,Bim Bum Basket Rende,serie_b2_f,Iker,Ciano,,PG,ITA,True,60,2004-01-01
bim_bum_basket_rende,Bim Bum Basket Rende,serie_b2_f,Samuele,Usai,,PG,ITA,True,53,2005-01-01
bim_bum_basket_rende,Bim Bum Basket Rende,serie_b2_f,*,Guido Alessandro,,SG,ITA,True,58,2002-01-01
bk4_0_barcellona,Bk4.0 Barcellona,serie_b2_f,Daniele,Okereke,00,C,ITA,True,52,2002-01-01
bk4_0_barcellona,Bk4.0 Barcellona,serie_b2_f,Emanuele,Caiazza,2,PG,ITA,True,56,2003-01-01
bk4_0_barcellona,Bk4.0 Barcellona,serie_b2_f,J.,Paulinus Oluebubechukwu,3,SG,ITA,True,55,2002-01-01
bk4_0_barcellona,Bk4.0 Barcellona,serie_b2_f,Davide,Belloni,4,SF,ITA,True,51,2004-01-01
bk4_0_barcellona,Bk4.0 Barcellona,serie_b2_f,Stefan,Malkic,7,PF,ITA,True,54,2000-01-01
bk4_0_barcellona,Bk4.0 Barcellona,serie_b2_f,Massimo,Sebastianelli Fabio,10,SG,ITA,True,57,2001-01-01
bk4_0_barcellona,Bk4.0 Barcellona,serie_b2_f,Tyler,Gigliotti Jason,11,C,ITA,True,57,1999-01-01
bk4_0_barcellona,Bk4.0 Barcellona,serie_b2_f,Gioele,Sindoni,12,SG,ITA,True,45,2007-01-01
bk4_0_barcellona,Bk4.0 Barcellona,serie_b2_f,Mamadou,Senghor,21,C,ITA,True,50,2005-01-01
bk4_0_barcellona,Bk4.0 Barcellona,serie_b2_f,Michael,Scredi,33,SG,ITA,True,54,2005-01-01
bk4_0_barcellona,Bk4.0 Barcellona,serie_b2_f,Gaetan,Engolo Mbang Philippe,,PF,ITA,True,49,N/D
bk4_0_barcellona,Bk4.0 Barcellona,serie_b2_f,Simone,Fiusco,,SF,ITA,True,54,1999-01-01
pallacanestro_piedimonte_mat,Pallacanestro Piedimonte Matese,serie_b2_f,Andrea,Ciardiello,3,SF,ITA,True,49,N/D
pallacanestro_piedimonte_mat,Pallacanestro Piedimonte Matese,serie_b2_f,Giovanni,Brescianini,6,SG,ITA,True,57,2005-01-01
pallacanestro_piedimonte_mat,Pallacanestro Piedimonte Matese,serie_b2_f,Elia,Calò Ruben,7,SF,ITA,True,53,1998-01-01
pallacanestro_piedimonte_mat,Pallacanestro Piedimonte Matese,serie_b2_f,Fabio,Puca,9,SF,ITA,True,45,2008-01-01
pallacanestro_piedimonte_mat,Pallacanestro Piedimonte Matese,serie_b2_f,Oziel,Gutierrez Arian,10,SG,ITA,True,59,1997-01-01
pallacanestro_piedimonte_mat,Pallacanestro Piedimonte Matese,serie_b2_f,Fabrizio,De Ninno,11,SG,ITA,True,57,1997-01-01
pallacanestro_piedimonte_mat,Pallacanestro Piedimonte Matese,serie_b2_f,Stefano,Razzi,16,PF,ITA,True,52,1999-01-01
pallacanestro_piedimonte_mat,Pallacanestro Piedimonte Matese,serie_b2_f,Giovanni,Cessel,17,C,ITA,True,55,2001-01-01
pallacanestro_piedimonte_mat,Pallacanestro Piedimonte Matese,serie_b2_f,Andrea,Abete,19,PF,ITA,True,52,2000-01-01
pallacanestro_piedimonte_mat,Pallacanestro Piedimonte Matese,serie_b2_f,Maurizio,Vorzillo,24,C,ITA,True,50,1992-01-01
pallacanestro_piedimonte_mat,Pallacanestro Piedimonte Matese,serie_b2_f,Michael,Teghini,25,SG,ITA,True,56,1992-01-01
pallacanestro_piedimonte_mat,Pallacanestro Piedimonte Matese,serie_b2_f,Benjamin,Jasarevic,30,PF,ITA,True,54,2005-01-01
pallacanestro_piedimonte_mat,Pallacanestro Piedimonte Matese,serie_b2_f,Antonio,Matera,31,SG,ITA,True,54,2004-01-01
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Miguel,Gerlero,2,SF,ITA,True,56,1988-01-01
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Valerio,Columbano,5,SG,ITA,True,46,2007-01-01
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Alessandro,La Pietra,6,SF,ITA,True,46,2008-01-01
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Tommaso,Sollitto,11,PG,ITA,True,50,1995-01-01
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Valerio,Callara Riccardo,12,PF,ITA,True,58,1996-01-01
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Silvio,De Pippo,17,PF,ITA,True,57,1996-01-01
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Ivan,Marchione,21,SF,ITA,True,49,N/D
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Mamadou,Seye,22,C,ITA,True,52,2004-01-01
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Michele,Zorat,25,SG,ITA,True,58,2001-01-01
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Lorenzo,Scandurra,34,SF,ITA,True,45,2008-01-01
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Giovanni,Ausiello,44,SF,ITA,True,55,1987-01-01
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Giovanni,Russo,48,PG,ITA,True,49,2005-01-01
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Tiziano,Guerrieri,,SG,ITA,True,49,N/D
pallacanestro_sora,Pallacanestro Sora,serie_b2_f,Davide,Paglia,,SG,ITA,True,54,2001-01-01
promobasket_2003_marigliano,Promobasket 2003 Marigliano,serie_b2_f,Cosimo,Pelucchini,2,SF,ITA,True,56,2000-01-01
promobasket_2003_marigliano,Promobasket 2003 Marigliano,serie_b2_f,Roberto,Verazzo,3,SG,ITA,True,49,2003-01-01
promobasket_2003_marigliano,Promobasket 2003 Marigliano,serie_b2_f,Federico,Caroè,5,PG,ITA,True,58,2003-01-01
promobasket_2003_marigliano,Promobasket 2003 Marigliano,serie_b2_f,Matteo,Mileva,7,SF,ITA,True,45,2008-01-01
promobasket_2003_marigliano,Promobasket 2003 Marigliano,serie_b2_f,Jona,Di Giuliomaria,10,SG,ITA,True,55,2002-01-01
promobasket_2003_marigliano,Promobasket 2003 Marigliano,serie_b2_f,Luigi,Iannone,11,PF,ITA,True,52,2004-01-01
promobasket_2003_marigliano,Promobasket 2003 Marigliano,serie_b2_f,Marco,Baldino,18,SG,ITA,True,47,2005-01-01
promobasket_2003_marigliano,Promobasket 2003 Marigliano,serie_b2_f,Felice,Capocotta Marco,18,PF,ITA,True,57,2004-01-01
promobasket_2003_marigliano,Promobasket 2003 Marigliano,serie_b2_f,Francesco,Valente,20,SF,ITA,True,49,2000-01-01
promobasket_2003_marigliano,Promobasket 2003 Marigliano,serie_b2_f,Simone,De Riggi,30,PG,ITA,True,52,2003-01-01
promobasket_2003_marigliano,Promobasket 2003 Marigliano,serie_b2_f,Fabio,Baldares,35,SG,ITA,True,53,2006-01-01
promobasket_2003_marigliano,Promobasket 2003 Marigliano,serie_b2_f,Alex,Clement,,PG,ITA,True,45,2008-01-01
promobasket_2003_marigliano,Promobasket 2003 Marigliano,serie_b2_f,Emanuele,Falappi Leonardo,,PF,ITA,True,53,2004-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Antonio,Farruggia,3,SG,ITA,True,45,2008-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Vincenzo,Bernardo,4,PG,ITA,True,47,2004-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Emanuele,Boschiroli,6,SF,ITA,True,50,2007-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Rimantas,Daunys,7,SF,ITA,True,58,1997-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Jovan,Lakicevic,8,SF,ITA,True,56,2005-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Davide,Drigo,9,PF,ITA,True,50,1999-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Mario,Tartaglia,11,SF,ITA,True,57,1998-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Luka,Todorovic,12,SF,ITA,True,53,2002-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Lorenzo,Tartamella,18,C,ITA,True,55,2000-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Vincenzo,Provenzani,21,SG,ITA,True,55,1999-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Giorgio,Scifo,24,SG,ITA,True,45,2007-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Samuele,Monaco,27,PG,ITA,True,45,2008-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Matteo,Cagnacci,34,PG,ITA,True,53,2000-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Massimiliano,Cernic Roberto,75,SG,ITA,True,55,2002-01-01
sb_basket_school_gela,SB Basket School Gela,serie_b2_f,Emanuele,Catalano,,C,ITA,True,49,N/D
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Marco,Brusaterra,1,PF,ITA,True,50,2006-01-01
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Kalidou,Kebe,3,PF,ITA,True,54,2004-01-01
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Antonio,Barbera,4,SG,ITA,True,55,1996-01-01
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Vittorio,Spada,5,PG,ITA,True,52,2004-01-01
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Giuseppe,Giambò,7,SG,ITA,True,56,2006-01-01
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Filippo,Paoli,8,PG,ITA,True,58,2001-01-01
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Marco,Cardinali,9,PF,ITA,True,49,N/D
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Manfred,Bolletta Luca Vincent,12,PF,ITA,True,52,1992-01-01
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Pio,Letizia Raffaello,14,PG,ITA,True,54,2007-01-01
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Dominykas,Simonis,15,SG,ITA,True,58,2006-01-01
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Andrea,Infantino,19,SF,ITA,True,49,N/D
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Maria,Baiardi Cesare,20,SG,ITA,True,46,2007-01-01
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Gioele Salvatore,Di Malta,35,SG,ITA,True,49,N/D
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Christian,Lucia,45,PF,ITA,True,45,2008-01-01
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Matteo,Bianco,,SG,ITA,True,49,N/D
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Mattia,Colica,,SG,ITA,True,49,N/D
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Giorgio,Lombardo,,SG,ITA,True,49,N/D
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Ifechukwu,Onwuta Chidera,,PF,ITA,True,45,2008-01-01
svincolati_milazzo,Svincolati Milazzo,serie_b2_f,Giovanni,Viglia,,PG,ITA,True,49,N/D
virtus_ragusa,Virtus Ragusa,serie_b2_f,Leonardo,Bandiera,00,SF,ITA,True,54,2004-01-01
virtus_ragusa,Virtus Ragusa,serie_b2_f,Christian,Tumino,1,SG,ITA,True,50,N/D
virtus_ragusa,Virtus Ragusa,serie_b2_f,Francesco,Piscetta,5,C,ITA,True,53,2002-01-01
virtus_ragusa,Virtus Ragusa,serie_b2_f,Ignacio,Orrego Aguila Raimundo,6,SF,ITA,True,50,2005-01-01
virtus_ragusa,Virtus Ragusa,serie_b2_f,Marco,Porcu,7,SF,ITA,True,50,2006-01-01
virtus_ragusa,Virtus Ragusa,serie_b2_f,Agustin,Fabi,10,PF,ITA,True,59,1991-01-01
virtus_ragusa,Virtus Ragusa,serie_b2_f,Giovanni,Tumino,11,PG,ITA,True,46,2007-01-01
virtus_ragusa,Virtus Ragusa,serie_b2_f,Aurelio,Armatore,12,SG,ITA,True,50,N/D
virtus_ragusa,Virtus Ragusa,serie_b2_f,Joel,Vijber Caleb Deryck,14,SG,ITA,True,59,2002-01-01
virtus_ragusa,Virtus Ragusa,serie_b2_f,Andrea,Sorrentino,15,SG,ITA,True,51,1990-01-01
virtus_ragusa,Virtus Ragusa,serie_b2_f,Mait,Peterson,18,C,ITA,True,57,2002-01-01
virtus_ragusa,Virtus Ragusa,serie_b2_f,Gabriele,Guastella,20,PG,ITA,True,50,N/D
virtus_ragusa,Virtus Ragusa,serie_b2_f,Tommaso,Lanzi,22,PG,ITA,True,59,2002-01-01
virtus_ragusa,Virtus Ragusa,serie_b2_f,Matteo,Piccitto,,SG,ITA,True,50,N/D
virtus_ragusa,Virtus Ragusa,serie_b2_f,Giuseppe,Rosso,,PF,ITA,True,50,N/D
virtus_sarno,Virtus Sarno,serie_b2_f,Gabriele Federico,Di Camillo,3,SG,ITA,True,50,2004-01-01
virtus_sarno,Virtus Sarno,serie_b2_f,Ernesto,Beatrice,5,PG,ITA,True,52,1990-01-01
virtus_sarno,Virtus Sarno,serie_b2_f,Gabriele,Spizzichini,7,SF,ITA,True,50,1992-01-01
virtus_sarno,Virtus Sarno,serie_b2_f,Carmine,Moccia,9,SF,ITA,True,57,1984-01-01
virtus_sarno,Virtus Sarno,serie_b2_f,Roberto,Gervasio,11,PF,ITA,True,52,2001-01-01
virtus_sarno,Virtus Sarno,serie_b2_f,Lorenzo Alfonso,De Angelis,14,SG,ITA,True,45,2007-01-01
virtus_sarno,Virtus Sarno,serie_b2_f,Giuseppe,Duranti Bruno,15,SF,ITA,True,56,1993-01-01
virtus_sarno,Virtus Sarno,serie_b2_f,Marco,Cucco,19,SG,ITA,True,57,1994-01-01
virtus_sarno,Virtus Sarno,serie_b2_f,Emanuele,Puca,20,PG,ITA,True,53,2004-01-01
virtus_sarno,Virtus Sarno,serie_b2_f,Ferdinando,Matrone,24,C,ITA,True,57,1995-01-01
virtus_sarno,Virtus Sarno,serie_b2_f,Simas,Raupys,27,PF,ITA,True,59,1994-01-01
virtus_sarno,Virtus Sarno,serie_b2_f,Giovanni,Annunziata,,SF,ITA,True,49,N/D
virtus_sarno,Virtus Sarno,serie_b2_f,Andrea,Pecoraro,,SG,ITA,True,49,N/D`;

const JERSEY_POOL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

const VALID_POSITIONS = new Set<Position>(['PG', 'SG', 'SF', 'PF', 'C']);

const VALID_NATS = new Set<Nationality>([
  'ITA', 'USA', 'SRB', 'FRA', 'ESP', 'LTU', 'GER', 'ARG', 'GRE', 'SLO', 'CRO', 'LAT', 'TUR', 'CAN', 'AUS', 'BRA', 'BIH', 'MNE',
]);

function parseSerieB2Position(rawPos: string): { primaryPosition: Position; secondaryPosition?: Position } {
  const parts = rawPos
    .trim()
    .toUpperCase()
    .split('/')
    .map((p) => p.trim() as Position)
    .filter((p) => VALID_POSITIONS.has(p));
  const primaryPosition = parts[0] ?? 'SF';
  const secondaryPosition = parts[1] && parts[1] !== primaryPosition ? parts[1] : undefined;
  return { primaryPosition, secondaryPosition };
}

function parseSerieB2Nationality(rawNat: string, isItalianFormation: boolean): Nationality {
  const segments = rawNat
    .trim()
    .toUpperCase()
    .split(/[/\-]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments[0] === 'ITA' || segments[0] === 'ITALIA' || segments[0] === 'ITALIANA') {
    return 'ITA';
  }
  for (const seg of segments) {
    if (VALID_NATS.has(seg as Nationality) && seg !== 'ITA') {
      return seg as Nationality;
    }
  }
  return isItalianFormation ? 'ITA' : 'USA';
}

function cleanPlayerName(rawFirst: string, rawLast: string): { firstName: string; lastName: string } {
  const cleanFirst = rawFirst.replace(/[©*]/g, '').replace(/\s+/g, ' ').trim();
  const cleanLast = rawLast.replace(/[©*]/g, '').replace(/\s+/g, ' ').trim();

  if (!cleanFirst && cleanLast) {
    const tokens = cleanLast.split(' ').filter(Boolean);
    if (tokens.length >= 2) {
      return {
        lastName: tokens[0],
        firstName: tokens.slice(1).join(' '),
      };
    }
    return { firstName: cleanLast, lastName: cleanLast };
  }

  // Caso particolare PlayBasket: "Busà Leonardo ©" + "Di Dio"
  if (rawFirst.includes('©') && cleanFirst.includes(' ') && cleanLast) {
    const tokens = cleanFirst.split(' ').filter(Boolean);
    return {
      firstName: tokens[tokens.length - 1],
      lastName: `${cleanLast} ${tokens.slice(0, -1).join(' ')}`.trim(),
    };
  }

  return {
    firstName: cleanFirst || 'N.',
    lastName: cleanLast || 'Giocatore',
  };
}

function buildSerieB2RealRosters(): Record<string, CustomPlayerTemplate[]> {
  const grouped = new Map<string, CustomPlayerTemplate[]>();
  const refDate = getSeasonAgeReferenceDate(2026);
  const lines = RAW_SERIE_B2_PLAYERS_CSV.trim().split(/\r?\n/);

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = line.split(',');
    if (cols.length < 9) continue;

    const teamId = cols[0].trim();
    if (!teamId) continue;

    const { firstName, lastName } = cleanPlayerName(cols[3] ?? '', cols[4] ?? '');
    const rawJersey = (cols[5] ?? '').trim();
    const rawPos = (cols[6] ?? '').trim();
    const rawNat = (cols[7] ?? '').trim();
    const rawItaForm = (cols[8] ?? '').trim().toLowerCase();
    const rawOvr = (cols[9] ?? '').trim();
    const rawBirthDate = (cols[10] ?? '').trim();

    const { primaryPosition, secondaryPosition } = parseSerieB2Position(rawPos);
    const isItalianFormation = rawItaForm === 'true' || rawItaForm === '1' || rawItaForm === 'si';
    const nationality = parseSerieB2Nationality(rawNat, isItalianFormation);
    const jerseyNum = rawJersey ? Number(rawJersey) : undefined;
    const parsedOvr = rawOvr ? Number(rawOvr) : NaN;
    const overall = Number.isFinite(parsedOvr)
      ? Math.max(44, Math.min(62, Math.round(parsedOvr)))
      : 52;
    const birthDate = parseBirthDateToItalian(rawBirthDate);
    const age = birthDate ? computeAgeFromBirthDate(birthDate, refDate) : undefined;

    const list = grouped.get(teamId) ?? [];
    list.push({
      firstName,
      lastName,
      jerseyNumber:
        jerseyNum !== undefined && Number.isFinite(jerseyNum)
          ? jerseyNum
          : JERSEY_POOL[list.length % JERSEY_POOL.length],
      primaryPosition,
      secondaryPosition,
      age,
      birthDate,
      nationality,
      isItalianFormation,
      overall,
    });
    grouped.set(teamId, list);
  }

  const result: Record<string, CustomPlayerTemplate[]> = {};
  for (const [teamId, players] of grouped.entries()) {
    result[teamId] = players.sort((a, b) => b.overall - a.overall);
  }
  return result;
}

export const SERIE_B2_REAL_ROSTERS: Record<string, CustomPlayerTemplate[]> = buildSerieB2RealRosters();

export const SERIE_B2_REAL_BIRTHDATES_BY_NAME: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const roster of Object.values(SERIE_B2_REAL_ROSTERS)) {
    for (const p of roster) {
      if (p.birthDate) {
        map[`${p.firstName} ${p.lastName}`.trim().toLowerCase()] = p.birthDate;
      }
    }
  }
  return map;
})();
