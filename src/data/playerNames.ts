import { CareerSave, Nationality } from '../types';

/**
 * Nomi e cognomi dei giocatori inventati (vivaio, svincolati, eredi dei ritirati), per nazionalità.
 * Negli elenchi `_` sta per uno spazio dentro lo stesso cognome.
 */
export interface NamePool {
  first: string[];
  last: string[];
}

function names(...lists: string[]): string[] {
  const all = lists.join(' ').trim().split(/\s+/).map((n) => n.replace(/_/g, ' '));
  return [...new Set(all)];
}

const ITA_FIRST = `Marco Niccolò Alessandro Matteo Simone Lorenzo Giordano Davide Federico Stefano Riccardo Gabriele
Tommaso Luca Michele Andrea Amedeo Diego Leonardo Guglielmo Pietro Filippo Emanuele Giacomo Edoardo Francesco Antonio
Giovanni Samuele Mattia Daniele Alberto Enrico Paolo Fabio Valerio Christian Mirko Jacopo Nicola Alessio Ettore Claudio
Giulio Raffaele Salvatore Vincenzo Cesare Ruggero Damiano Flavio Manuel Ivan Tiziano Corrado Bruno Carlo Elia Gennaro
Massimo Sergio Umberto Vittorio Achille Adriano Alfredo Ascanio Biagio Brando Carmine Cristiano Dario Domenico Duccio
Elio Enea Eugenio Fausto Gaetano Gianluca Gianmarco Gioele Giorgio Giuseppe Ludovico Luigi Manfredi Marcello Mario
Martino Maurizio Mauro Nathan Nicolò Noah Omar Orlando Pasquale Pierluigi Pierpaolo Renato Roberto Rocco Santiago Saverio
Sebastiano Thomas Tobia Ugo Valentino Walter Zeno`;

const ITA_LAST = `Abate Accardi Acerbi Agnelli Agosti Agostini Aiello Albanese Alberti Albertini Aloisi Amadori Amato Ambrosi
Ambrosini Amoroso Andreoli Angelini Antonelli Antonini Anselmi Arcuri Arena Arrigoni Astolfi Avanzi Azzolini Baldi Baldini
Baldo Ballarini Balestra Balzano Bandini Baraldi Barbato Barbera Barbieri Bardi Barone Baroni Bartoli Bartolini Basile Basso
Battaglia Battistini Bellini Bello Bellomo Bellotti Benassi Benedetti Benetti Benvenuti Berardi Bergamini Bernardi Bernardini
Bernasconi Berti Bertelli Bertini Bertoldi Bertolini Bertoni Bettini Biagi Biagini Bianchetti Bianchi Bianchini Bianco Biasi
Biondi Boldrini Bolognesi Bonanno Bonetti Bonfanti Boni Bonini Borghese Borghi Borrelli Boschi Bosco Bottari Bova Braga
Brambilla Brancato Brandi Bressan Briganti Brigatti Brunelli Brunetti Bruni Bruno Buccella Bucci Buonocore Busato Caccia
Caiazzo Calabrese Calabrò Caldarelli Calvi Cambi Camerini Cammarata Campagna Campana Campanella Campisi Canale Canali
Cantoni Capasso Capelli Capone Caponi Cappelletti Cappelli Caprioli Caputo Carbone Cardinali Carli Carlini Carminati Carnevale
Carraro Carta Caruso Casadei Casagrande Casarin Casati Caselli Castagna Castaldo Castelli Castellani Castiglioni Catalano
Cattaneo Cavaliere Cavalli Cavallo Cavallini Cavazza Cecchetti Cecchi Cecchini Celli Ceccarelli Cerri Cerutti Cervi Cesarini
Chiari Chiesa Chini Ciani Cicala Cimino Cinti Cioffi Cipriani Cirillo Cocchi Cocco Colella Colletti Colombini Colombo Coluccia
Comi Conforti Conte Conti Coppola Corradi Corradini Corsi Corsini Cortese Corti Cosentino Costa Costantini Cremonesi Crippa
Cristofori Croce Cuomo Curci Cusumano D’Agostino D’Alessandro D’Amico D’Andrea D’Angelo D’Antoni Dalla_Costa Dal_Pozzo
Danieli De_Angelis De_Bellis De_Carlo De_Filippo De_Franceschi De_Giorgi De_Luca De_Marchi De_Martino De_Michele De_Nardi
De_Paoli De_Rosa De_Santis De_Simone De_Stefano De_Vita Del_Bianco Del_Monte Della_Torre Di_Benedetto Di_Carlo Di_Lorenzo
Di_Marco Di_Martino Di_Natale Di_Paolo Di_Pietro Di_Stefano Donati Donini Donnarumma Dossena Durante Emiliani Ercoli Esposito
Evangelista Fabbri Fabiani Fabris Facchini Faccini Falcone Falconi Fantini Fanti Farina Fasano Fava Favaro Fedele Federici
Ferrante Ferrara Ferrari Ferrario Ferraro Ferretti Ferri Ferrero Fiore Fiorentini Fiorentino Fiori Fiorini Focarelli Fontana
Fontanella Forlani Formica Fornari Forte Forti Franchi Franceschini Franco Frigerio Frizzi Fumagalli Furlan Fusaro Fusco
Gabrielli Gaeta Galante Galbiati Galli Gallina Gallo Gallone Galvani Gambino Garavaglia Gargiulo Garofalo Gaspari Gasparini
Gatti Gelmini Gennari Genovese Gentile Gentili Gerosa Ghezzi Ghirardi Giannini Giannone Giardini Gigli Giordano Giorgetti
Giorgi Giovannini Giraldi Girardi Giuliani Giusti Gobbi Gori Govoni Granata Grandi Grassi Graziani Greco Gregori Grilli
Grimaldi Grossi Grosso Gualtieri Guarino Guarnieri Guerra Guerrieri Guerrini Guidetti Guidi Guidotti Iacono Iannone Imperiali
Innocenti Iovine Izzo La_Rocca Lai Lanza Landi Landini Lattanzi Laurenti Lazzari Lazzarini Lentini Leonardi Leone Leoni
Lepore Liberati Licata Ligabue Lisi Lo_Presti Locatelli Lodi Lombardi Lombardo Longhi Longo Lorenzetti Lorenzini Loi Lucchesi
Lucchini Luciani Lupi Lupo Macchi Maffei Maggi Maggiore Magnani Maiorano Malagoli Maldini Malerba Mancini Mancuso Manenti
Manfredini Mangano Mantovani Manzi Manzoni Marangoni Marchesi Marchetti Marchi Marchini Marconi Maresca Mariani Marinelli
Marini Marino Mariotti Martelli Martinelli Martini Martino Marzano Masi Masiero Massari Mastroianni Matteucci Mattioli Mauri
Maurizi Mazza Mazzei Mazzini Mazzola Mazzoni Mele Meli Meloni Meneghini Merlini Merlo Messina Miceli Micheli Micheletti
Migliori Milani Minelli Minervini Mirabella Molinari Monaco Monaldi Mondini Monti Montagna Montanari Montefusco Morabito Morandi
Morandini Moreschi Moretti Mori Morini Moro Morelli Moroni Mosca Moscatelli Murgia Muratori Musso Nanni Napoli Napolitano
Nardi Nardini Natali Negri Neri Nicoletti Nicolini Nobile Nocera Novelli Oliva Olivieri Orlandi Orlando Orsini Ortolani
Pace Padovani Paganelli Pagani Pagano Paganini Palermo Palladino Palma Palmieri Palumbo Pandolfi Panetta Panini Paoletti
Paolini Papa Parisi Parodi Pasini Pasquali Pasqualini Passarella Pastore Pastorino Patané Pavan Pavesi Pedrini Pellegrini
Pellegrino Pellizzari Pepe Perini Perna Perotti Perrone Pesce Petrella Petrini Petrucci Pezzella Piazza Piccinini Piccoli
Picone Pieri Pini Pinna Pinto Piras Pirovano Pisano Pivetta Poggi Poletti Poli Polidori Pontiggia Porcu Portelli Pozzi Prandi
Prati Preti Proietti Provenzano Pugliese Puddu Quaglia Quaranta Raimondi Raineri Ranieri Ravelli Re Reggiani Renzi Ricci
Ricciardi Riccardi Righetti Righi Rinaldi Rispoli Riva Rizzi Rizzo Roberti Rocca Rocchi Rolandi Romagnoli Romanelli Romani
Romano Romeo Roncaglia Ronchi Rosati Roselli Rosi Rossato Rossetti Rossi Rossini Rota Rovelli Rubini Ruffini Ruggeri Ruggiero
Russo Sabatini Sacchetti Sacchi Sala Salerno Salvatori Salvi Salvini Sanfilippo Sangiorgi Sanna Santagata Santi Santini Santoro
Saracino Sartori Sartorio Savini Savoia Sbrana Scala Scalise Scarpa Schiavon Sciacca Scotti Serafini Serra Sessa Severini
Sforza Silvestri Simeone Simonetti Simonini Sironi Solari Soldati Sorrentino Spada Spadaro Spagnolo Spano Spinelli Spina
Stella Stefani Storti Strada Tagliabue Tamburini Tarantino Tassi Tedesco Terranova Testa Tirelli Todaro Tomasi Tomei Tonelli
Toniolo Torre Torri Tosi Traina Trevisan Trevisani Trotta Turchi Turco Turra Uberti Urbani Urso Usai Vaccari Valente Valenti
Valentini Valeri Valle Valsecchi Vanni Varriale Vecchi Vecchio Ventura Venturi Venturini Verdi Vergani Verona Vezzani Viale
Vicini Vidal Vigna Villa Villani Vinci Viola Visconti Vitale Vitali Vitiello Viviani Volpe Volpi Zago Zambelli Zamboni
Zampieri Zanella Zanelli Zanetti Zangari Zani Zanini Zanon Zanotti Zappa Zecchini Zennaro Zoli Zorzi Zucca Zuliani`;

const USA_FIRST = `Marcus Devon Keenan Jordan Jalen Darius Isaiah Bryce Kaleb Tyler Caleb Malik Trevon Kameron Devin Xavier
Quentin Kendall Trey Brandon Austin Grant Spencer Jared Nolan Wesley Trevor Derrick Corey Lamar Aaron Alonzo Andre Anthony
Antoine Blake Brady Bryson Cameron Carter Cedric Chandler Chase Christian Cody Colby Cole Curtis Damon Dante DeAndre Demetrius
Desmond Dominic Donovan Drew Elijah Emmanuel Eric Ethan Garrett Gavin Harrison Hunter Ian Jabari Jace Jaden Jamal Jamir Jarrett
Javon Jaylen Jeremiah Joel Josiah Julian Justin Kareem Keith Kelvin Khalil Kobe Kyle Landon Langston Levi Logan Marquis Mason
Maurice Micah Miles Myles Nathaniel Omari Orlando Preston Quincy Rashad Reggie Rodney Roman Sean Shawn Tariq Terrance Terrell
Travis Tristan Troy Tyrell Tyrone Vernon Victor Vincent Zach Zion`;

const USA_LAST = `Shields Evans Howard Thompson Taylor Brooks Tucker Mitchell Jenkins Crawford Reynolds Patterson Coleman
Simmons Foster Bryant Griffin Hayes Wallace Barnes Henderson Russell Powell Sanders Price Bennett Wood Watson Morgan Cooper
Adams Alexander Allen Alston Anderson Andrews Armstrong Arnold Atkins Austin Bailey Baker Baldwin Ballard Banks Barber Barker
Barton Bates Battle Beasley Bell Benson Berry Bishop Blackwell Blair Bolden Booker Boone Bowman Boyd Bradford Bradley Brewer
Bridges Briggs Briscoe Brock Brown Bryson Buckner Bullock Burke Burns Burton Butler Byrd Caldwell Calhoun Callahan Cannon
Carpenter Carr Carson Carter Chambers Chandler Chapman Chase Clark Clay Clayton Cobb Collier Collins Conley Cox Craig
Crosby Cross Cummings Cunningham Daniels Davenport Davis Dawson Dennis Dixon Dorsey Douglas Drake Dudley Duncan Dunn Eaton
Edwards Elliott Ellis Emerson English Farmer Faulkner Felton Fields Fisher Fleming Fletcher Flowers Floyd Ford Fowler Frazier
Freeman Frost Fuller Gaines Garrett Gates George Gibbs Gibson Gilbert Giles Gill Glenn Glover Goodwin Gordon Grady Graham
Graves Gray Green Greene Greer Gregory Grimes Hall Hamilton Hammond Hampton Hardaway Hardin Hardy Harmon Harper Harrington
Harris Harrison Hart Harvey Hawkins Haynes Hendricks Henry Herring Hicks Hill Hines Hinton Hodge Holland Holloway Holmes Holt
Hood Hooper Hopkins Horton Houston Hubbard Hudson Huff Hughes Hunter Hutchins Ingram Irving Ivory Jackson Jacobs James
Jefferson Jeffries Jennings Johnson Jones Joyner Kearney Keller Kelley Kemp Kendrick Kennedy Kent King Kirby Knight Knox Lambert
Lane Langford Lawson Leach Ledbetter Lee Lester Lewis Lindsey Livingston Logan Love Lowe Lowery Lucas Lyons Mack Maddox Malone
Manning Marsh Marshall Mason Massey Mathis Matthews Maxwell Mayfield Mayo McBride McCall McCarthy McClain McCoy McCray
McDaniel McDonald McGee McKenzie McKinney McLean McMillan McNeal Meadows Mercer Merritt Middleton Miles Miller Mills Monroe
Montgomery Moody Moore Morris Morrison Morrow Morton Moses Moss Mullins Murphy Myers Nash Neal Nelson Newman Newton Nichols
Nixon Noble Norman Norris Oliver Osborne Owens Pace Page Parker Parks Parrish Patrick Patton Payne Pearson Penn Perkins
Perry Peters Peterson Pettway Phillips Pickett Pierce Pittman Poole Pope Porter Potter Powers Pratt Preston Pruitt Purnell
Quarles Ramsey Randall Randolph Ransom Rawls Ray Reed Reese Reeves Rhodes Rice Richards Richardson Richmond Riley Rivers
Roach Robbins Roberts Robertson Robinson Rogers Roland Rollins Ross Rowe Rucker Rush Ryan Salley Sampson Savage Sawyer Scott
Seals Sellers Sharp Shaw Shelton Shepherd Sherman Sims Singleton Slater Sloan Small Smalls Smith Snyder Sparks Spears
Spencer Stallworth Stanton Stephens Stevens Stewart Stokes Stone Strickland Strong Stroud Sullivan Summers Sutton Swanson
Sykes Tate Terry Thomas Thornton Tillman Todd Townsend Travis Tripp Turner Tyson Underwood Upshaw Valentine Vance Vaughn
Vincent Wade Wagner Walker Walls Walton Ward Ware Warner Warren Washington Waters Watkins Watts Weaver Webb Webster Weeks
Wells West Wheeler Whitaker White Whitfield Whitley Wiggins Wilcox Wilder Wiley Wilkerson Wilkins Williams Williamson Willis
Wilson Winston Wolfe Woodard Woods Woodson Wooten Workman Wright Wyatt Yates York Young Youngblood`;

const GBR_FIRST = `Josh Joe Matthew Jack Will Sam Harry Oliver George Charlie James Daniel Ben Luke Callum Connor Lewis Ryan
Liam Owen Rhys Jamie Kieran Reece Aidan Elliot Toby Max Dylan Lachlan Mitch Cooper Angus Hamish Hugo Finn Jarrod Brodie Dean
Declan Darren Rory Sean Conor Cillian Tane Corey Todd Rohan Kyle Tyrese Jayden Leon`;
const GBR_LAST = `Abbott Ainsworth Aldridge Ashby Ashton Atkinson Barlow Barrett Beaumont Beckett Bentley Blackburn Booth Bowen
Bradshaw Brennan Briggs Buckley Burgess Byrne Campbell Carmichael Cartwright Chadwick Chalmers Clarke Clifford Collingwood
Connolly Cowan Crawley Cullen Dalton Davies Dawes Dempsey Doherty Donnelly Doyle Duffy Dunne Eastwood Ellison Fairweather
Farrell Fenwick Ferguson Finch Finlay Fitzgerald Flanagan Fraser Gallagher Gardiner Garner Goddard Gough Grainger Grieve
Griffiths Haddon Hanley Hartley Hayward Hewitt Higgins Hobson Holden Hollis Howell Hurley Hutton Irvine Jarvis Kavanagh
Keating Kerr Kinsella Kirk Laidlaw Langley Lawler Leighton Lennon Lockwood Lynch MacDonald Mackay Maguire Maher Marsden
McAllister McCabe McGrath McIntyre McKenna McLeod McPherson Moran Muir Munro Nicholson Nolan Oakley O’Brien O’Connor O’Neill
O’Sullivan Parkinson Pearce Penrose Pritchard Quinn Radcliffe Rafferty Redmond Rees Rowland Rutherford Sheridan Sinclair
Stanley Sutherland Swift Talbot Thorne Tierney Tindall Trent Tully Turnbull Tyler Vaughan Walsh Whelan Whitmore Wilkes Winter
Woodward`;

const FRA_FIRST = `Élie Mathias Evan Théo Sylvain Bastien Killian Hugo Clément Lucas Antoine Nicolas Bilal Nolan Matthew Adam
Adrien Alexandre Alexis Amaury Arnaud Aurélien Axel Baptiste Benjamin Benoît Brice Charles Corentin Cyril Damien Dimitri
Dorian Enzo Étienne Fabien Florian Gaëtan Gaspard Gauthier Guillaume Ismaël Jérémy Jonathan Jordan Jules Julien Kévin Lilian
Loïc Louis Ludovic Malo Mathis Maxence Maxime Mehdi Mickaël Nathan Noé Olivier Paul Pierre Quentin Raphaël Rémi Robin Romain
Samuel Sébastien Simon Steeve Teddy Thibault Thomas Timothé Tristan Valentin Victor Vincent Warren Yanis Yann Yohan Zacharie`;
const FRA_LAST = `Morel Laurent Simon Michel Lefebvre Leroy Roux David Bertrand Fournier Girard Bonnet Dupont Lambert Mercier
Blanc Garnier Faure André Perrin Adam Allard Antoine Arnaud Aubert Aubry Bailly Barbier Baron Barre Barthélemy Baudry Benard
Benoit Berger Bernard Besnard Besson Blanchard Blanchet Blondel Bouchet Boucher Boulanger Bourdon Bourgeois Bousquet Boutin
Bouvier Boyer Breton Briand Brossard Brun Brunet Buisson Camus Carlier Caron Carpentier Carré Chapuis Charles Charpentier
Charrier Chauvet Chauvin Chevalier Chevallier Clément Colas Colin Collet Cordier Couderc Courtois Cousin Coste Da_Silva
Daniel Delage Delahaye Delattre Delaunay Delmas Delorme Denis Descamps Deschamps Devaux Diallo Diarra Drouet Dubois Duchesne
Dufour Dumas Dumont Dupuis Dupuy Durand Duval Étienne Évrard Faivre Ferrand Ferry Fleury Fontaine Forestier Foucher Gaillard
Gallet Garcin Gauthier Gautier Georges Gérard Germain Gilbert Gillet Giraud Godard Gomis Gonthier Granger Grenier Gros Guérin
Guichard Guillaume Guillet Guillot Guyon Guyot Hamel Hébert Henry Hervé Hoarau Hubert Huet Humbert Imbert Jacob Jacquet Jacquot
Jean Joly Jourdan Julien Klein Lacroix Lagarde Laporte Launay Laurens Lebon Lebrun Leblanc Lecomte Leclerc Leclercq Lecoq
Lefort Legrand Legros Lejeune Lemaire Lemaître Lemoine Lenoir Lesage Lévêque Loiseau Louis Lucas Maillard Mallet Marchal
Marchand Maréchal Marie Marin Marion Martel Martin Masson Mathieu Maurice Maury Menard Mendy Meunier Meyer Millet Monnier Moreau
Morin Moulin Muller Navarro Nguyen Noël Normand Olivier Pages Paris Parent Pascal Pasquier Payet Pelletier Peltier Perret
Perrier Perrot Petit Philippe Picard Pichon Poirier Poisson Pons Poulain Prévost Prigent Pruvost Raymond Raynaud Regnier Rémy
Renard Renaud Renault Rey Reynaud Ribeiro Richard Rivière Robert Robin Roche Roger Rolland Rossignol Rousseau Roussel Roy
Royer Sabatier Salmon Samson Sauvage Schmitt Seguin Serre Tanguy Tessier Texier Thibault Thierry Thomas Toussaint Traoré
Tremblay Valentin Vallée Vallet Vasseur Verdier Vidal Vincent Vigneron Voisin Weiss`;

const ESP_FIRST = `Sergio Álex Darío Alberto Jaime Santi Pablo Carlos Oriol Ferran Marc Iker Víctor Xabi Joel Adrián Aitor
Alejandro Álvaro Andrés Antonio Arnau Asier Biel Borja Bruno César Cristian Daniel David Diego Eduardo Eloy Enric Eric Fernando
Fran Gabriel Gerard Gonzalo Guillem Guillermo Héctor Hugo Ignacio Isaac Iván Izan Jan Javier Jordi Jorge José Juan Julio Lucas
Luis Manuel Marcos Mario Martín Mateo Miguel Mikel Miquel Nicolás Óscar Pau Pedro Pol Rafael Ramón Raúl Roberto Rodrigo Rubén
Salva Samuel Saúl Tomás Unai Xavi Yeray`;
const ESP_LAST = `Martínez López Sánchez Gómez Ruiz Díaz Moreno Alonso Torres Vázquez Navarro Romero Serrano Molina Fernández
González Jiménez Rubio Abad Aguado Aguilar Aguirre Alarcón Alcaraz Alfaro Almagro Alonso Álvarez Andreu Aparicio Aragón Arana
Aranda Arias Arroyo Asensio Ayala Azcona Ballester Baños Barrera Barrios Bautista Beltrán Benavent Benítez Bermejo Bernal
Blanco Blasco Boix Bosch Bravo Bueno Burgos Caballero Cabrera Calvo Camacho Campos Cano Cano Cantero Carbonell Cárdenas
Carmona Carrasco Carrera Carrillo Casado Casals Castaño Castellano Castillo Castro Cebrián Cervera Clemente Collado Conde
Contreras Cordero Córdoba Cortés Costa Crespo Cruz Cuenca Cuesta Delgado Domènech Domingo Domínguez Durán Echeverría Elizalde
Escobar Escudero Espinosa Esteban Estévez Etxeberria Expósito Fajardo Ferrer Figueroa Flores Font Franco Fuentes Fuster
Galán Gallardo Gallego Garcés García Garrido Garriga Gil Giménez Giner Gracia Granados Guerrero Guillén Gutiérrez Heredia
Hernández Herrera Herrero Hidalgo Hurtado Ibáñez Iglesias Izquierdo Jaén Jurado Lara Lázaro León Llamas Llopis Lorenzo Losada
Lozano Lucas Luna Luque Macías Maldonado Manzano Marín Mármol Marqués Márquez Martí Mas Mata Mateos Mateu Medina Mejías Mena
Méndez Merino Miralles Miranda Montero Montes Montoya Mora Morales Morán Moya Muñoz Murillo Nadal Naranjo Nieto Nogués Núñez
Ochoa Ojeda Oliva Olmedo Olmo Ordóñez Orozco Ortega Ortiz Otero Pacheco Padilla Palacios Palau Paredes Pardo Parra Pascual
Pastor Peña Peñalver Peralta Perea Pereira Pérez Pineda Pizarro Plaza Polo Pons Portillo Prats Prieto Puig Pujol Quesada
Quintana Ramírez Ramos Redondo Reina Requena Reyes Ribas Rico Riera Ríos Rivas Rivera Robles Roca Rodríguez Roig Roldán Román
Ros Rosales Rosell Rovira Rueda Sáez Sala Salas Salazar Salgado Salinas Salvador Sancho Sanchis Santamaría Santana Santiago
Santos Sanz Segura Serna Serra Sierra Silva Simón Sola Soler Solís Soriano Sosa Soto Suárez Tapia Tejada Tejero Toledo Tomás
Trujillo Urrutia Valencia Valero Valle Vallejo Vaquero Varela Vargas Vega Velasco Vera Vicente Vidal Vila Vilar Villalba
Villanueva Villar Yáñez Zabala Zamora Zapata Zubiri`;

const GER_FIRST = `Andreas Johannes Isaac Moritz Niels Justus Lukas Jonas Tim David Philipp Leon Jan Dennis Franz Oscar Christian
Daniel Malte Alexander Anton Bastian Ben Benedikt Carl Constantin Dominik Elias Emil Erik Fabian Felix Finn Florian Frederik
Friedrich Georg Hannes Hendrik Henri Jakob Jannik Joshua Julian Julius Kai Karl Kevin Kilian Konstantin Lars Lennart Leonard
Levin Linus Louis Luca Marius Marko Marvin Mats Matthias Max Maximilian Michael Nico Niklas Nils Noah Ole Pascal Patrick Paul
Rafael Richard Robin Sebastian Simon Stefan Sven Theo Thomas Till Tobias Tom Valentin Vincent Yannick`;
const GER_LAST = `Weber Becker Schäfer Koch Richter Klein Wolf Neumann Schwarz Braun Zimmermann Krüger Hoffmann Hartmann Lange
Schmitt Werner Krause Ackermann Adam Albrecht Arnold Auer Bachmann Baumann Baumgartner Bauer Beck Beckmann Behrens Berger
Bergmann Bernhardt Böhm Böttcher Brandt Breuer Brinkmann Buchholz Bühler Burkhardt Busch Christ Conrad Decker Diehl Dietrich
Dietz Dörr Ebert Eckert Eder Engel Engelhardt Ernst Esser Faber Fiedler Fink Fischer Frank Franke Freitag Frey Friedrich Fritz
Fröhlich Fuchs Funk Gebhardt Geiger Gerlach Götz Graf Groß Günther Haas Hahn Hansen Harms Heck Heinrich Heinz Heller Henkel
Hennig Herbst Hermann Herrmann Herzog Heß Hesse Heuer Hiller Hinz Hirsch Hofmann Holz Horn Huber Hübner Jacob Jahn Jansen
Janßen John Jung Kaiser Karl Kaufmann Keil Keller Kern Kessler Kirchner Kirsch Klose Kluge Knoll Köhler König Konrad Kraft
Kramer Krämer Kraus Krebs Kretschmer Kröger Kuhn Kühn Kunze Lang Langer Lechner Lehmann Lenz Linke Lorenz Ludwig Lutz Maier Marx
Mayer Meier Meißner Menzel Merkel Metzger Meyer Michel Möller Moser Müller Naumann Nowak Noll Opitz Ott Otto Paul Peters Petersen
Pfeiffer Philipp Pohl Popp Preuß Raab Rauch Reichert Reimann Reinhardt Reuter Riedel Rieger Ritter Röder Römer Rose Roth Rudolph
Runge Sauer Schade Scherer Schiller Schilling Schindler Schlüter Schmid Schmidt Schneider Scholz Schreiber Schröter Schubert
Schuler Schulte Schultz Schulz Schulze Schumann Schuster Schütz Seidel Seifert Seitz Siebert Simon Sommer Stahl Stark Steffen
Stein Steiner Stephan Straub Strauß Sturm Thiele Thomas Ulrich Unger Vetter Vogel Vogt Voigt Voß Walter Walther Weidner Weigel
Weiß Wendt Wenzel Wiese Wild Wilhelm Winkler Winter Witt Wolff Wulf Zander Ziegler Zeller`;

const GRE_FIRST = `Kostas Nikos Georgios Ioannis Dimitris Vasilis Panagiotis Giannis Alexandros Michalis Christos Lefteris
Konstantinos Thanasis Evangelos Andreas Spyridon Antonios Petros Stavros Achilleas Alexis Anastasios Angelos Apostolos Argyris
Aris Athanasios Charalampos Dionysis Eleftherios Emmanouil Fotis Gerasimos Grigoris Ilias Iason Kyriakos Lampros Leonidas
Loukas Manolis Marios Markos Nektarios Nikolaos Odysseas Orestis Paris Pavlos Periklis Prodromos Savvas Sotiris Stathis
Stelios Stratos Thodoris Thomas Tasos Vangelis Zisis`;
const GRE_LAST = `Papadopoulos Georgiou Oikonomou Vasileiou Nikolaou Pappas Athanasiou Karagiannis Dimitriou Theodorou Alexiou
Alexopoulos Anagnostou Anagnostopoulos Anastasiou Andreou Androutsos Angelidis Angelopoulos Antoniadis Antoniou Apostolidis
Apostolou Argyriou Arvanitis Asimakopoulos Bakas Balis Batsis Bouras Chatzis Chatzidakis Chatzigeorgiou Christodoulou
Christofidis Christou Daskalakis Dedes Delis Demertzis Diamantis Dimas Dimopoulos Douvis Drakos Economidis Efstathiou
Eleftheriou Evangelou Exarchos Filippou Fotopoulos Fragkos Galanis Gavriilidis Gerontas Giannakis Giannakopoulos Giannopoulos
Giannoulis Gikas Gkikas Grigoriadis Grivas Ignatiadis Iliadis Iliopoulos Ioannidis Ioannou Kalogeropoulos Kalogirou Kanellis
Kapetanakis Kapsalis Karakostas Karamanis Karanikas Karras Kasimis Katsaros Katsikas Kefalas Kokkinos Kolokotronis Kondylis
Konstantinidis Konstantinou Kontos Kostopoulos Kotsis Koukoulis Kourakis Koutras Koutsoukos Kritikos Kyriakidis Kyriakou
Lambropoulos Lazaridis Lazarou Lekkas Leventis Liakos Livanos Lymperis Makris Manolas Manos Mantas Markopoulos Markou Mavridis
Mavros Melas Michailidis Michalopoulos Miliotis Moraitis Moschos Mouratidis Mylonas Nanos Nikolaidis Nikolopoulos Ntinas
Panagiotidis Panagiotopoulos Panagiotou Panagopoulos Panou Pantazis Papachristou Papadakis Papadimitriou Papageorgiou
Papaioannou Papakonstantinou Papanastasiou Papantoniou Papasotiriou Papathanasiou Papazoglou Paraskevas Paschalidis Patsis
Pavlidis Pavlou Petridis Petropoulos Petrou Politis Polychronis Psaltis Raptis Rigas Rizos Roussos Sakellariou Samaras
Samartzis Saridakis Sarris Savvidis Simitis Sideris Siskos Skouras Sotiriou Spanos Stamatakis Stamatis Stamou Stathopoulos
Stavridis Stavrou Stefanidis Stefanou Stergiou Terzis Theodoridis Theofanous Tolis Triantafyllou Tsakalidis Tsamis Tsiaras
Tsiolis Tsioutras Tsirigotis Tzanis Tzavaras Vafeiadis Vasilopoulos Vergis Vlachos Vlassis Voulgaris Xanthopoulos Xenakis
Zacharias Zafeiris Zervas Zikos Zisis Zografos`;

const TUR_FIRST = `Alperen Furkan Sertaç Melih Onuralp Kenan Yiğit Emre Kerem Burak Doğuş Ercan Tarık Tolga Can Buğrahan Sadık
Berk Ahmet Ali Alp Altan Anıl Arda Atakan Aykut Barış Batuhan Berkay Bora Burhan Caner Cem Cenk Cihan Çağlar Deniz Doğukan
Efe Egehan Emir Enes Eray Eren Erkan Ersin Evren Fatih Fırat Gökhan Görkem Göktuğ Hakan Halil Hasan Hüseyin İbrahim İlkay
İsmail Kaan Kadir Kağan Koray Mahmut Mehmet Mert Metehan Metin Muhammed Murat Mustafa Oğuz Oğuzhan Okan Onur Orhan Osman Ömer
Özgür Polat Ramazan Rıdvan Samet Semih Serdar Serkan Sinan Taha Taylan Tuna Tunç Ufuk Uğur Umut Volkan Yavuz Yunus Yusuf`;
const TUR_LAST = `Yılmaz Kaya Demir Şahin Çelik Yıldız Aydın Öztürk Arslan Doğan Kılıç Aslan Koç Yüksel Erdoğan Aksoy Güneş
Karahan Tuncer Acar Ağaoğlu Akar Akbaş Akbulut Akçay Akdeniz Akgül Akın Akkaya Akman Aktaş Akyol Alkan Alp Altın Altıntaş
Altun Arı Arıkan Atalay Ateş Avcı Ay Aydemir Aydoğan Ayhan Aytaç Balcı Baran Başaran Başar Bayram Baykal Bektaş Bilgin
Bingöl Bozkurt Bulut Can Candan Ceylan Cengiz Coşkun Çakır Çakmak Çalışkan Çam Çetin Çevik Çiftçi Çınar Çoban Dağ Dalkılıç
Demirci Demirel Demirtaş Deniz Dinç Dinçer Duman Durak Durmaz Durmuş Duran Ekici Ekinci Elmas Er Erbaş Erdem Eren Ergin Ergün
Erkan Ergüven Eroğlu Ersoy Ertaş Ertürk Esen Genç Gök Gökçe Göksu Gül Güler Gültekin Gümüş Gün Günay Gündoğdu Gündüz Güngör
Gürbüz Gürsoy Güven Işık İnan İnce Kahraman Kalkan Kandemir Kaplan Kara Karabulut Karaca Karadağ Karadeniz Karagöz Karakaya
Karakoç Karakuş Karaman Karataş Kartal Kavak Kaygusuz Keleş Keskin Kır Kıran Kırmızı Kızılkaya Kocabaş Kocaman Korkmaz Köksal
Köse Kurt Kuş Kutlu Mutlu Okur Oral Oruç Öner Özcan Özçelik Özdemir Özen Özer Özgür Özkan Özmen Öztekin Pala Parlak Peker
Polat Sağlam Sarı Sarıkaya Savaş Saygın Sefer Selçuk Sert Sevim Sezer Sezgin Soylu Sönmez Soysal Şen Şener Şentürk Şimşek
Tan Taş Taşçı Tekin Tekeli Temel Tok Toprak Topal Topçu Tosun Tunç Turan Turgut Türk Türkmen Uçar Uğurlu Uğur Uslu Uysal
Uzun Ünal Ünlü Ünver Yalçın Yaman Yavuz Yazıcı Yener Yeşil Yiğit Yıldırım Yurt Yurtseven Yücel Zengin Zorlu`;

const SRB_FIRST = `Miloš Nikola Nemanja Bogdan Stefan Marko Aleksa Ognjen Vasilije Uroš Filip Dušan Luka Branko Aleksandar
Andrija Bojan Boris Danilo Dejan Dimitrije Đorđe Goran Igor Ivan Jovan Lazar Mateja Mihajlo Milan Milutin Mladen Novak Pavle
Petar Predrag Radoš Relja Slobodan Srđan Strahinja Tadija Vanja Veljko Viktor Vladimir Vojin Vuk Žarko Željko`;
const SRB_LAST = `Kovačević Petrović Jovanović Stojanović Ilić Marković Nikolić Đorđević Popović Stanković Pavlović Mitrović
Todorović Radić Aleksić Anđelković Antić Arsić Babović Bajić Bogdanović Božović Cvetković Ćirić Ćosić Damjanović Davidović
Dimić Dragović Đukić Filipović Gajić Gavrilović Grujić Ivković Jakovljević Janković Jevtić Jokanović Jović Knežević Kostić
Krstić Lazarević Lazić Lukić Maksimović Maletić Mandić Marinković Matić Mihajlović Milanović Milenković Miletić Milić
Milosavljević Milošević Milovanović Mladenović Nedeljković Nešić Novaković Obradović Pantić Pejić Perić Pešić Petković
Radivojević Radovanović Rakić Ranković Ristić Savić Simić Simonović Spasić Stamenković Stefanović Stevanović Stojković
Tanasković Tasić Tomić Tošić Trifunović Urošević Vasić Vasiljević Veličković Vučković Vukašinović Vukić Zdravković Živanović
Živković`;
const BALKAN_LAST = `Popović Vukčević Radović Ivanović Đukanović Bajić Milošević Šehović Nikčević Perović Vujović Bulatović
Đurović Ćetković Jovović Kaluđerović Lekić Marović Mijović Mugoša Pejović Raičević Rakočević Šćepanović Šćekić Tomašević
Vukotić Vuković Zečević Bošković`;

const CRO_FIRST = `Mario Dario Ivica Roko Toni Luka Mateo Lovro Filip Josip Ivan Borna Ante Antonio Bruno Darko Domagoj Dominik
Duje Fran Goran Hrvoje Jakov Jure Karlo Krešimir Krunoslav Leon Marin Marko Matej Mislav Nikola Petar Šime Stipe Tomislav
Vedran Vito Zvonimir`;
const CRO_LAST = `Babić Kovačić Vuković Knežević Matić Božić Jurić Tomić Barišić Perković Šimić Pavlović Bačić Bašić Bilić Blažević
Brkić Bošnjak Cindrić Ćosić Dujmović Filipović Galić Grgić Horvat Hrgović Ivančić Jelić Jukić Jurišić Klarić Kolar Kralj
Krpan Lončar Lovrić Lučić Mamić Marić Marušić Matković Mikulić Milić Miletić Novak Pavić Perić Petrić Poljak Prpić Radman
Rukavina Šarić Skoko Sušić Tadić Topić Turković Varga Vidović Vlahović Vrdoljak Zorić Župan`;
const SLO_FIRST = `Klemen Jaka Aleksej Gregor Žiga Rok Miha Luka Nejc Jan Matic Aljaž Anže Blaž Bor Domen Gašper Jure Kristjan
Lan Luka Mark Martin Maj Nik Peter Primož Tadej Tilen Tim Urban Urh Vid Zan`;
const SLO_LAST = `Kovač Horvat Krajnc Zupančič Potočnik Mlakar Vidmar Kos Golob Turk Kralj Božič Bizjak Blatnik Bregar Cerar
Dolenc Erjavec Fras Gorenc Hočevar Hribar Jereb Jerman Kastelic Kavčič Kobal Kolenc Korošec Kotnik Košir Kranjc Lah Lesjak
Logar Majcen Medved Novak Oblak Pavlin Petek Pirc Pirnat Rozman Rupnik Sever Šuštar Tomažič Vidic Zajc Zorman Žagar Žnidaršič`;
const BIH_FIRST = `Jusuf Edin Kenan Amar Adin Emir Tarik Haris Mirza Admir Ahmed Alen Almir Amir Armin Benjamin Damir Denis Dino
Dragan Elvir Eldar Faris Hamza Harun Ismar Jasmin Nedim Nermin Omar Rijad Samir Sead Senad Vedad Zlatan`;
const BIH_LAST = `Hodžić Hadžić Begić Delić Mujić Karić Halilović Šehić Avdić Ahmetović Alić Bajramović Bašić Bećirović Čolić
Ćatić Dedić Džafić Fazlić Hasanović Hadžiahmetović Husić Ibrahimović Imamović Jahić Jusić Kadić Kovačević Kurtović Mehić
Mehmedović Memić Mešić Muratović Mustafić Omerović Osmanović Pašić Ramić Salihović Selimović Smajić Spahić Suljić Tahirović
Zukić`;
const MKD_LAST = `Stojanovski Petrovski Trajkovski Dimitrovski Ristovski Nikolovski Jovanovski Georgievski Stefanovski Ilievski
Angelovski Bogdanovski Damjanovski Gjorgjievski Kostovski Markovski Mitrevski Naumovski Pavlovski Popovski Simonovski
Spasovski Todorovski Velkovski Zdravkovski`;

const LTU_FIRST = `Rokas Marius Ignas Donatas Lukas Edgaras Mindaugas Tadas Gytis Dovydas Arnas Paulius Martynas Jonas Aistis
Algirdas Andrius Arminas Aurimas Benas Darius Deividas Domas Egidijus Eimantas Gediminas Giedrius Justas Karolis Kipras
Kristupas Laurynas Linas Mantas Matas Modestas Nojus Povilas Regimantas Renaldas Rytis Saulius Simas Simonas Titas Tomas
Vaidas Vilius Vytautas Žygimantas`;
const LTU_LAST = `Kazlauskas Jankauskas Petrauskas Stankevičius Vasiliauskas Butkus Kavaliauskas Žukauskas Urbonas Šimkus Kairys
Normantas Adomaitis Ambrazevičius Andriulis Balčiūnas Baranauskas Barkauskas Bartkus Bernotas Bieliauskas Černiauskas
Dambrauskas Daugėla Gricius Gudaitis Ivanauskas Jakubauskas Jasaitis Jonaitis Juška Kaminskas Karpavičius Kučinskas Lukošius
Macijauskas Malinauskas Matulis Mažeika Mikalauskas Milašius Morkūnas Navickas Norkus Paulauskas Petraitis Pocius Radzevičius
Ramanauskas Rimkus Sabaliauskas Sakalauskas Šalkauskas Savickas Šimonis Sinkevičius Stonkus Tamošiūnas Valaitis Vaitkus
Vilkas Zabulionis Žemaitis Žilinskas`;
const LAT_FIRST = `Artūrs Rihards Rolands Dāvis Kristers Andrejs Jānis Mārtiņš Edgars Kārlis Toms Roberts Aigars Aivars Andris
Artis Emīls Gatis Gints Gustavs Ivars Juris Kaspars Klāvs Krišjānis Lauris Linards Markuss Matīss Miks Oskars Pēteris Raivis
Reinis Ričards Rūdolfs Sandis Valters Zigmārs`;
const LAT_LAST = `Bērziņš Kalniņš Ozoliņš Jansons Ozols Liepiņš Krūmiņš Balodis Eglītis Zariņš Vītols Kļaviņš Āboliņš Apinis
Auziņš Briedis Bite Celmiņš Dreimanis Dūmiņš Freimanis Gailis Grīnbergs Gulbis Jēkabsons Kārkliņš Kauliņš Kronbergs Lācis
Lapiņš Lasmanis Mednis Meijers Miķelsons Ozolnieks Pētersons Priede Puriņš Riekstiņš Roze Rudzītis Siliņš Skujiņš Sproģis
Strautiņš Tauriņš Upītis Vanags Veinbergs Vilks Zālītis Zvirbulis`;
const EST_FIRST = `Kristjan Rasmus Siim Rait Tanel Martin Maik Henri Karl Mihkel Janari Sander Hugo Kaspar Markus Oliver Robin
Taavi Tõnis Ott Joonas Rauno`;
const EST_LAST = `Tamm Saar Sepp Mägi Kask Kukk Rebane Ilves Pärn Koppel Lepik Oja Kuusk Raudsepp Luik Põder Lepp Kütt Vaher
Teder Lõhmus Karu Kallas Laur Mets Nõmm Paju Peterson Roos Sild Soosaar Toom Uibo Viik`;

const LATIN_FIRST = `Facundo Gabriel Nicolás Luca Leandro Patricio Mateo Tomás Santiago Agustín Franco Juan Alejo Andrés Ángel
Axel Bautista Brian Bruno Camilo Carlos Cristian Damián Daniel Diego Eduardo Emiliano Ernesto Esteban Ezequiel Federico
Felipe Fernando Francisco Gastón Gonzalo Guillermo Gustavo Hernán Ignacio Joaquín Jonathan Jorge José Julián Lautaro Leonardo
Lisandro Lucas Luciano Luis Marcelo Marcos Martín Matías Maximiliano Miguel Nahuel Pablo Pedro Rafael Ramón Ricardo Rodrigo
Sebastián Sergio Valentín Víctor Yoel`;
const LATIN_LAST = `González Rodríguez Fernández Pérez Gutiérrez Sosa Álvarez Acosta Benítez Medina Castro Herrera Acuña
Aguirre Almonte Arce Arias Ávila Báez Barrios Batista Bermúdez Bianchi Bravo Brizuela Bustos Cabral Cabrera Cáceres
Candelario Cardozo Carrizo Cedeño Cepeda Chávez Colón Córdoba Correa Coronel Cruz Del_Rosario De_la_Cruz De_León Díaz
Domínguez Duarte Escobar Encarnación Espinoza Farías Feliz Ferreyra Figueroa Franco Frías Fuentes Funes Galarza Gallardo
Giménez Godoy Guzmán Heredia Hernández Ibarra Juárez Ledesma Leiva Lezcano Lucero Luna Maidana Maldonado Mansilla Marte
Martínez Méndez Mendoza Miranda Montenegro Montero Morales Moreno Moyano Muñoz Núñez Ojeda Olivera Ortega Ortiz Páez Paredes
Paulino Peralta Pereyra Polanco Ponce Quiroga Ramírez Ramos Reyes Reynoso Ríos Rivas Rivera Robledo Rojas Roldán Romero
Rosario Ruiz Salazar Sánchez Santana Santos Silva Soria Suárez Tejeda Toledo Torres Valdez Valverde Vargas Vega Velázquez
Vera Villalba Zapata Zárate`;
const LUSO_FIRST = `Bruno Yago Raul Lucas Leonardo Rafael Gabriel Matheus Caio Afonso Alexandre André Arthur Bernardo Carlos
Daniel Danilo Davi Diego Diogo Duarte Eduardo Enzo Felipe Fernando Francisco Gonçalo Guilherme Gustavo Henrique Hélio Hugo Igor
João Joaquim Jorge José Leandro Luan Luís Marcelo Marcos Mário Miguel Murilo Nuno Paulo Pedro Renan Ricardo Rodrigo Rui Samuel
Thiago Tiago Tomás Vinícius Vítor Wesley`;
const LUSO_LAST = `Silva Santos Oliveira Souza Pereira Costa Rodrigues Almeida Nascimento Lima Araújo Ferreira Alves Amaral
Andrade Azevedo Barbosa Barros Batista Borges Braga Brito Campos Cardoso Carvalho Castro Cavalcanti Coelho Correia Cunha
Dias Domingos Duarte Esteves Evangelista Faria Fernandes Figueiredo Fonseca Freitas Furtado Garcia Gomes Gonçalves Guimarães
Henriques Lopes Macedo Machado Magalhães Marques Martins Matos Medeiros Melo Mendes Miranda Monteiro Morais Moreira Moura
Neto Neves Nogueira Nunes Pacheco Paiva Peixoto Pinheiro Pinto Pires Queiroz Ramos Reis Ribeiro Rocha Sampaio Santana Saraiva
Semedo Sequeira Soares Tavares Teixeira Tavares Vasconcelos Vaz Vieira Xavier`;

const POL_FIRST = `Adam Adrian Aleksander Andrzej Bartosz Błażej Damian Daniel Dawid Dominik Filip Grzegorz Hubert Igor Jakub Jan
Jarosław Kacper Kamil Karol Krzysztof Łukasz Maciej Marcel Marcin Mateusz Michał Mikołaj Olek Patryk Paweł Piotr Przemysław
Rafał Sebastian Szymon Tomasz Wojciech`;
const POL_LAST = `Kowalski Nowak Wiśniewski Wójcik Kamiński Lewandowski Zieliński Szymański Woźniak Dąbrowski Kozłowski
Jankowski Mazur Wojciechowski Kwiatkowski Krawczyk Kaczmarek Piotrowski Grabowski Zając Pawłowski Michalski Król Wieczorek
Jabłoński Wróbel Nowakowski Majewski Olszewski Stępień Malinowski Jaworski Adamczyk Dudek Nowicki Pawlak Górski Witkowski
Walczak Sikora Baran Rutkowski Michalak Szewczyk Ostrowski Tomaszewski Pietrzak Zalewski Wróblewski Marciniak Jasiński
Sadowski Bąk Duda Włodarczyk Borkowski Czarnecki Sokołowski Urbański Kubiak Wilk Lis Mazurek Kalinowski`;
const CZE_FIRST = `Jan Jakub Tomáš Ondřej Vojtěch Petr Lukáš Martin Matěj Filip Adam Daniel David Dominik František Jaromír Jiří
Josef Karel Kryštof Marek Michal Patrik Pavel Radek Richard Šimon Štěpán Václav Viktor Vít Zdeněk`;
const CZE_LAST = `Novák Svoboda Novotný Dvořák Černý Procházka Kučera Veselý Horák Němec Pokorný Marek Pospíšil Hájek Král
Jelínek Růžička Beneš Fiala Sedláček Doležal Zeman Kolář Krejčí Navrátil Čermák Urban Vaněk Blažek Kříž Kovář Bartoš Vlček
Polák Musil Šimek Kopecký Konečný Malý Holub Štěpánek Staněk Kadlec Hruška Soukup Mareš Moravec Sýkora Tichý Valenta Vávra
Matoušek Bláha Říha Ševčík Bureš Hlaváček Mašek Dušek Kratochvíl`;
const HUN_FIRST = `Ádám Ákos András Attila Balázs Bálint Bence Benedek Dániel Dávid Dominik Ferenc Gábor Gergő György István János
Kristóf László Levente Márton Máté Mihály Milán Norbert Péter Roland Tamás Zoltán Zsolt`;
const HUN_LAST = `Nagy Kovács Tóth Szabó Horváth Varga Kiss Molnár Németh Farkas Balogh Papp Takács Juhász Lakatos Mészáros
Oláh Simon Rácz Fekete Szilágyi Török Fehér Balázs Gál Kis Szűcs Kocsis Pintér Fodor Orsós Szalai Sipos Magyar Lukács Gulyás
Bíró Király László Katona Jakab Bogdán Balog Sándor Boros Váradi Fazekas Kelemen Antal Somogyi`;
const ROU_FIRST = `Alexandru Andrei Bogdan Călin Cătălin Ciprian Cosmin Cristian Dan Daniel Darius David Denis Emanuel Florin
Gabriel George Horia Ionuț Iulian Liviu Lucian Marius Mihai Mircea Nicolae Octavian Ovidiu Paul Radu Răzvan Robert Sergiu
Silviu Ștefan Tudor Valentin Vlad`;
const ROU_LAST = `Popa Popescu Ionescu Pop Radu Dumitru Stan Stoica Gheorghe Matei Ciobanu Rusu Constantin Marin Mihai Dinu
Moldovan Florea Șerban Munteanu Tudor Sandu Dobre Barbu Nistor Lazăr Cristea Toma Oprea Dragomir Voicu Neagu Manole Iordache
Diaconu Albu Ene Mocanu Olteanu Preda Roman Suciu Tănase Ungureanu Vasile Vlad Zamfir Bălan Cojocaru Bucur`;
const BUL_FIRST = `Aleksandar Andrey Asen Bogomil Bozhidar Boyan Chavdar Daniel Deyan Dimitar Emil Filip Georgi Hristo Ivan
Ivaylo Kaloyan Konstantin Krasimir Lachezar Martin Mihail Nikolay Pavlin Petar Plamen Radoslav Rumen Simeon Stanimir Stefan
Stoyan Teodor Todor Tsvetan Vasil Ventsislav Viktor Yordan Zhivko`;
const BUL_LAST = `Ivanov Georgiev Dimitrov Petrov Nikolov Hristov Stoyanov Todorov Iliev Vasilev Atanasov Petkov Angelov Kolev
Yordanov Marinov Stefanov Popov Mihaylov Kostov Krastev Dimov Kostadinov Pavlov Mitev Simeonov Tsvetkov Aleksandrov Markov
Spasov Lazarov Dobrev Andreev Mladenov Rusev Valchev Radev Yanev Genov Penev Yankov Stanchev Stoychev Slavov Bozhilov
Hadzhiev Kirilov Nedelchev Tonev Zlatev`;
const EAST_FIRST = `Aleksandr Aleksey Andrey Anton Artem Bohdan Danylo Denys Dmytro Evgeny Ihor Illia Ivan Kirill Kostiantyn
Maksym Matvey Mikhail Mykola Nikita Oleh Oleksandr Oleksiy Pavel Petro Roman Ruslan Sergey Serhiy Stanislav Taras Timofey
Vadym Valentyn Viktor Vitaliy Vladislav Volodymyr Yaroslav Yegor Yuriy Zakhar`;
const UKR_LAST = `Shevchenko Kovalenko Bondarenko Tkachenko Kravchenko Oliynyk Kovalchuk Polishchuk Savchenko Rudenko Marchenko
Lysenko Moroz Melnyk Tkachuk Koval Boyko Klymenko Petrenko Pavlenko Vasylenko Hrytsenko Kharchenko Karpenko Romanenko
Levchenko Panchenko Ponomarenko Sydorenko Yurchenko Zakharchenko Honcharenko Fedorenko Didenko Kostenko Tymoshenko Bilous
Hnatiuk Kuzmenko Mazur Nazarenko Ostapenko Pryimak Radchenko Semenko Stetsenko`;
const RUS_LAST = `Ivanov Smirnov Kuznetsov Sokolov Lebedev Kozlov Novikov Morozov Volkov Solovyov Vasiliev Zaytsev Pavlov
Semyonov Golubev Vinogradov Bogdanov Vorobyov Fyodorov Belyaev Tarasov Belov Komarov Orlov Kiselyov Makarov Andreev Kovalyov
Ilyin Gusev Titov Kuzmin Kudryavtsev Baranov Kulikov Alekseev Stepanov Sorokin Sergeev Romanov Zakharov Borisov Korolev
Gerasimov Ponomarev Grigoriev Lazarev Medvedev Ershov Nikitin`;

const FIN_FIRST = `Aatu Aleksi Antti Eero Eetu Elias Henri Ilari Jaakko Jere Jesse Joonas Juho Jukka Kasper Lauri Matias Miikka
Mikael Mikko Niko Oskari Otto Petteri Roope Sami Samuli Santeri Severi Tatu Teemu Timo Tuomas Valtteri Veikko Ville`;
const FIN_LAST = `Korhonen Virtanen Mäkinen Nieminen Mäkelä Hämäläinen Laine Heikkinen Koskinen Järvinen Lehtonen Lehtinen
Saarinen Salminen Heinonen Niemi Heikkilä Kinnunen Salonen Turunen Salo Laitinen Tuominen Rantanen Karjalainen Jokinen Mattila
Savolainen Lahtinen Ahonen Ojala Leppänen Hiltunen Väisänen Kallio Leinonen Miettinen Aaltonen Pitkänen Manninen Hakala
Anttila Laaksonen Hirvonen Räsänen Lindholm Toivonen Peltonen`;
const NORDIC_FIRST = `Adam Albin Alexander Anders Anton Axel Bjarke Casper Christian Daniel Elias Emil Erik Filip Fredrik Gustav
Hampus Henrik Hjalmar Hugo Isak Jakob Jens Jesper Jonas Kasper Kristian Lars Linus Ludvig Magnus Marcus Mathias Mikkel Nicolai
Nils Oliver Olle Oskar Rasmus Sebastian Simon Sixten Søren Theodor Tobias Viktor Viggo William`;
const NORDIC_LAST = `Andersson Johansson Karlsson Nilsson Eriksson Larsson Olsson Persson Svensson Gustafsson Pettersson Jonsson
Lindberg Lindström Lindqvist Lindgren Berg Bergström Axelsson Lundberg Lundgren Mattsson Berglund Fredriksson Sandberg
Henriksson Forsberg Sjöberg Wallin Engström Danielsson Håkansson Lundin Björk Bergman Holm Holmgren Nyström Ekström Hermansson
Hansen Jensen Nielsen Pedersen Andersen Christensen Larsen Sørensen Rasmussen Jørgensen Madsen Kristensen Olsen Thomsen
Christiansen Poulsen Johansen Møller Mortensen Knudsen Lund Dahl Haugen Bakke Solberg Strand Nygaard`;
const ISL_FIRST = `Arnar Aron Atli Baldur Birkir Bjarki Björn Daníel Egill Einar Eiríkur Elvar Finnur Gunnar Hákon Haukur
Helgi Hilmar Ingi Jón Kári Kristinn Kristófer Magnús Ólafur Orri Pétur Ragnar Sigurður Snorri Styrmir Sveinn Tómas Tryggvi
Viktor Ægir`;
const ISL_LAST = `Jónsson Sigurðsson Guðmundsson Gunnarsson Ólafsson Magnússon Einarsson Kristjánsson Björnsson Bjarnason
Jóhannsson Árnason Stefánsson Þorsteinsson Helgason Halldórsson Kristinsson Arnarson Ragnarsson Pétursson Gíslason Haraldsson
Friðriksson Hauksson Karlsson Pálsson Sveinsson Tómasson Valsson Þórðarson`;
const NED_FIRST = `Bas Bram Casper Daan Dennis Dylan Emiel Floris Gijs Guus Jasper Jeroen Jesse Joost Jorrit Jurre Kjeld Koen Lars
Luuk Maarten Matthijs Mees Milan Niels Olaf Pepijn Pieter Quinten Roel Ruben Sander Seppe Sjoerd Stijn Teun Thijs Thomas Tijmen
Timo Tom Wout Yannick`;
const NED_LAST = `De_Jong Jansen De_Vries Van_den_Berg Bakker Van_Dijk Visser Smit Meijer De_Boer Mulder De_Groot Bos Vos Peters
Hendriks Van_Leeuwen Dekker Brouwer De_Wit Dijkstra Smits De_Graaf Van_der_Meer Kok Jacobs Vermeulen Schouten Willems
Hoekstra Koster Prins Huisman Peeters Maes Mertens Claes Goossens Wouters De_Smet Dubois Lambert Hermans Aerts Pauwels
Michiels Desmet Janssens Verhoeven Van_Damme Lemmens Verstraete Segers Coppens Timmermans Bogaert Cools Thys Wauters Martens
Kuipers Post Kramer Blom Scholten Postma Van_Dam Verbeek Boersma`;

const ISR_FIRST = `Adam Alon Amit Ariel Asaf Aviv Barak Ben Bar Daniel Dor Eitan Elad Gal Gil Guy Idan Itay Itamar Jonathan Lior
Matan Michael Nadav Netanel Nimrod Niv Noam Ofek Ofir Omer Or Oren Raz Ron Roi Sagi Shai Shaked Tal Tomer Yair Yoav Yonatan
Yotam Yuval Ziv`;
const ISR_LAST = `Cohen Levi Mizrahi Peretz Biton Dahan Avraham Friedman Azoulay Malka Katz Yosef Gabay Amar Ohana Hadad Yaakov
Segal Ben_David Shapira Golan Barak Sasson Elbaz Shalom Harari Maman Moyal Rosenberg Goldstein Klein Weiss Alon Eliyahu
Ben_Haim Ashkenazi Baruch Carmi Dayan Edri Einhorn Fogel Gershon Halperin Karni Lavi Naor Oren Paz Regev Sharon Shemesh Tal
Vaknin Yifrach Zohar`;
const GEO_FIRST = `Aleksandre Archil Beka Besik Dato Davit Duda Giga Giorgi Goga Guram Ilia Irakli Kakhaber Lasha Levan Luka
Merab Mikheil Nika Nikoloz Otar Rati Revaz Saba Sandro Shota Tato Temur Tornike Vakhtang Zurab`;
const GEO_LAST = `Beridze Kapanadze Gelashvili Maisuradze Giorgadze Lomidze Tsiklauri Bolkvadze Khutsishvili
Nozadze Abashidze Gogoladze Chkheidze Dolidze Gvasalia Janelidze Japaridze Jikia Kakabadze Kavtaradze Kiknadze Kobakhidze
Lobzhanidze Mchedlishvili Meskhi Metreveli Natroshvili Papava Pkhakadze Sharashidze Shonia Tabatadze Tsereteli Tskitishvili
Turmanidze Ugrekhelidze Zoidze`;
const ARM_FIRST = `Aram Arman Armen Arsen Artur Ashot Davit Edgar Gagik Garik Gevorg Grigor Hayk Hovhannes Karen Levon Mher Narek
Rafayel Samvel Sargis Suren Tigran Vahan Vardan`;
const ARM_LAST = `Hakobyan Sargsyan Harutyunyan Grigoryan Petrosyan Khachatryan Karapetyan Hovhannisyan Vardanyan Gevorgyan
Avetisyan Mkrtchyan Poghosyan Stepanyan Galstyan Martirosyan Manukyan Simonyan Danielyan Asatryan Melkonyan Ghazaryan
Babayan Davtyan Minasyan`;
const AZE_FIRST = `Ali Amil Anar Araz Elchin Elnur Emin Farid Fuad Kamran Kanan Murad Nijat Orkhan Ramil Rashad Rauf Ruslan Samir
Tural Turan Vugar Zaur`;
const AZE_LAST = `Aliyev Mammadov Hasanov Huseynov Guliyev Hajiyev Ismayilov Rzayev Abbasov Babayev Ahmadov Jafarov Ibrahimov
Karimov Musayev Suleymanov Mustafayev Nabiyev Orujov Safarov Valiyev Yusifov Asgarov Bayramov Gasimov`;

const MANDE_FIRST = `Abdou Abdoulaye Adama Alioune Amadou Aliou Babacar Bacary Bakary Birame Boubacar Cheick Cheikh Daouda Demba
Djibril El_Hadji Fallou Habib Hamady Ibou Ibrahima Idrissa Ismaïla Issa Khadim Lamine Maguette Mamadou Mansour Modou Mohamed
Mouhamed Moussa Moustapha Omar Ousmane Pape Saliou Samba Seydou Sidy Souleymane Tidiane Youssou Youssoupha`;
const MANDE_LAST = `Diop Ndiaye Fall Diallo Sow Ba Gueye Faye Sarr Seck Sy Mbaye Cissé Thiam Diouf Niang Sène Camara Traoré
Coulibaly Keïta Diarra Touré Konaté Sissoko Dembélé Kanté Sidibé Doumbia Koné Fofana Sangaré Cissokho Bâ Barry Bah Baldé
Condé Sylla Bangoura Soumah Dabo Dia Dieng Diagne Diaw Diakité Dramé Gassama Kane Kébé Lô Ly Mané Mbengue Mbodj Mendy
Ndao Ndour Ngom Samb Samaké Sané Senghor Tall Thiaw Wade Wague Ceesay Jallow Jobe Njie Touray`;
const CENTRAL_FIRST = `Alain Arnaud Boris Brice Cédric Christian Christ Didier Emmanuel Éric Fabrice Félix Franck Gaël Georges
Gloire Guy Hervé Hugues Jean Jérémie Joël Jonathan Junior Landry Loïc Lionel Merveille Olivier Parfait Patrick Paul Pierre
Prince Rodrigue Roland Serge Stéphane Steve Thierry Ulrich Wilfried Yannick Yves`;
const CENTRAL_LAST = `Mbemba Ilunga Kabongo Kasongo Mukendi Tshibangu Kalonji Mbuyi Ngoy Banza
Kabeya Makiese Nzuzi Luzolo Massamba Loubaki Malonga Moukoko Mouanda Ngoma Nkounkou Okemba Samba Tchicaya Nguema Obiang Ondo
Moussavou Mba Ndong Essono Abena Atangana Ayissi Belinga Biyong Ebong Ekani Essomba Etoundi Fotso Kamga Kouam Manga Mbarga
Mbida Ndjock Ngono Nkomo Nkoulou Onana Owona Tchoumi Tchatchoua Tagne Wandji Yombi Kouassi Kouamé Koffi N’Guessan Yao Kouadio
N’Dri Brou Aka Assi Bamba Gnahoré Adjovi Agbodjan Amegan Dossou Hounkpatin Houngbo Koudjo Mensah Sossou Zinsou`;
const HAI_LAST = `Jean Pierre Joseph Louis Charles François Baptiste Saint_Fleur Michel Paul Philippe Augustin Dorvil Étienne
Desir Toussaint Celestin Lafortune Alexis Estimé Beauvais Bien_Aimé Fleurant Georges Innocent Jacques Jeudy Laguerre Mathurin
Milfort Noël Petit_Frère Romain Théodore Valcin`;
const NGA_FIRST = `Abiodun Adebayo Akin Anthony Ayo Azubuike Bright Chibueze Chidi Chike Chinedu Chukwudi Daniel David Dayo Ebuka
Elijah Emeka Emmanuel Femi Festus Gabriel Godwin Ifeanyi Ike Israel John Joshua Kelechi Kenechukwu Kingsley Michael Nnamdi
Obinna Olumide Oluwaseun Precious Samuel Segun Solomon Stanley Tobi Tunde Uche Victor Wale`;
const NGA_LAST = `Okafor Okonkwo Adeyemi Balogun Eze Nwosu Obi Okoye Adebayo Abiola Achara Adekunle Adewale Afolabi Agbaje Akande
Akinola Alabi Amadi Anyanwu Asika Ayodele Bankole Chukwu Diala Egbuna Ekwueme Emenike Enaruna Ezenwa Fashola Ibekwe Igwe
Ikechukwu Iroegbu Iwuji Madu Mbah Ndukwe Nnadi Nwachukwu Nwankwo Obaseki Odili Odukoya Ogbonna Ogunleye Ojo Okeke Okoro
Okorie Oladele Olatunji Oloruntoba Onuoha Onwuka Onyekachi Osagie Oyelaran Sanusi Udeh Udoh Umeh Uzoma`;
const GHA_LAST = `Mensah Owusu Osei Boateng Asante Appiah Agyeman Amoah Antwi Ansah Adjei Addo Acheampong Amponsah Arthur Asamoah
Baah Bonsu Danso Darko Donkor Frimpong Gyasi Kwarteng Nkrumah Ofori Opoku Oppong Quaye Sarpong Tetteh Twumasi Yeboah`;
const GHA_FIRST = `Kwame Kofi Kwesi Kojo Yaw Kwabena Kwaku Emmanuel Samuel Isaac Daniel Prince Michael Joseph Benjamin Bright
Ebenezer Felix Frank Gideon Jeffrey Nana Richmond Stephen Theophilus`;
const SSD_FIRST = `Akech Akoi Atem Bol Bul Chol Deng Duop Garang Jok Kuany Kur Kuol Lual Mabor Machar Majok Makur Manyang Marial
Mayen Ngor Peter Sunday Thon Wek`;
const SSD_LAST = `Akol Akot Aleer Anei Arop Atem Ayuel Biar Bior Chan Chuol Deng Dut Gai Garang Jok Kuol Lual Mabil Madut Majok Malual
Maker Manyiel Mayom Mayar Nyuon Reath Riak Ring Tong Wol Yak Yel`;
const RSA_FIRST = `Sipho Thabo Lebogang Neo Kagiso Tshepo Bongani Themba Sizwe Pieter Johan Ruan Kyle Lehlogonolo Mandla Nhlanhla
Siyabonga Tebogo Vusi Ryan Jacques Luan`;
const RSA_LAST = `Dlamini Nkosi Ndlovu Khumalo Mokoena Sithole Mahlangu Botha Van_Wyk Pretorius Venter Nel Coetzee Molefe Mthembu
Radebe Zulu Zwane Mabaso Maseko Mofokeng Naidoo Steyn Fourie Tshabalala`;
const MAD_LAST = `Rakotomalala Randria Rasolofo Andrianina Rabe Rakoto Ramanana Rasoa Ravelo Razafy Rajaona Ranaivo Andriamana
Ratsimba Raherison`;

const ARAB_FIRST = `Abdelkader Adam Ahmed Ali Amine Anas Anis Ayoub Bilal Elias Fadi Farid Hamza Hassan Hicham Ibrahim Ilyas Ismail
Jad Karim Khalil Mahmoud Marwan Mehdi Mohamed Mounir Mustafa Nabil Nassim Omar Rachid Rami Rayan Reda Riad Said Sami Samir Sofiane
Tarek Walid Wael Yacine Younes Youssef Zakaria Ziad`;
const ARAB_LAST = `Benali Haddad Mansouri Amrani Bouzid Belkacem Bensalem Brahimi Cherif Chaoui Djebbar Fares
Hamidi Kaci Khelifi Larbi Mebarki Meziane Rahmani Saadi Slimani Zerrouki Ziani Alaoui Bennani Berrada El_Amrani El_Idrissi
Fassi Lahlou Naciri Ouazzani Tazi Tahiri Abdallah Ashraf Farouk Fathy Gaber Hassan Ibrahim Kamal Mahmoud Mostafa Nasser Ragab
Said Salem Shawky Soliman Zaki Abboud Aoun Daher Fakhoury Ghanem Khoury Maalouf Najjar Nassar Rizk Saliba Sfeir
Tabet Younes`;
const IRI_FIRST = `Ali Amir Arash Arman Behnam Behzad Ehsan Farhad Hamed Hossein Iman Javad Kaveh Mahdi Mehrad Milad Mohammad Navid
Omid Pouya Reza Saeid Sajjad Salar Sina Vahid`;
const IRI_LAST = `Ahmadi Hosseini Karimi Mohammadi Moradi Rezaei Jafari Rahimi Sadeghi Akbari Ebrahimi Ghasemi Hashemi Heidari
Kazemi Mousavi Norouzi Rostami Salehi Shahidi Sharifi Soltani Tavakoli Yazdani Zamani Davari Farahani Jamshidi`;
const CHN_FIRST = `Wei Jun Hao Ming Tao Bo Lei Peng Kai Yang Jie Bin Qiang Long Feng Chao Zhen Yifan Haoran Zihao Yuhang Jiahao
Minghui Rui Xiang`;
const CHN_LAST = `Wang Li Zhang Liu Chen Yang Zhao Huang Zhou Wu Xu Sun Hu Zhu Gao Lin He Guo Ma Luo Liang Song Zheng Xie Han
Tang Feng Yu Dong Xiao Cheng Cao Yuan Deng Shen Zeng Peng Lu`;
const JPN_FIRST = `Haruto Yuto Sota Yuki Hayato Ryo Kaito Daiki Kenta Takumi Shota Ren Riku Kazuki Naoki Tatsuya Koki Makoto
Hiroki Keisuke Shun Taiga Yudai Junya Ryota`;
const JPN_LAST = `Sato Suzuki Takahashi Tanaka Ito Yamamoto Nakamura Kobayashi Kato Yoshida Yamada Sasaki Yamaguchi Matsumoto Inoue
Kimura Hayashi Shimizu Saito Mori Abe Ikeda Hashimoto Ishikawa Ogawa Goto Okada Hasegawa Murakami Fujita Maeda Endo Nishimura`;

const ITA: NamePool = { first: names(ITA_FIRST), last: names(ITA_LAST) };
const USA: NamePool = { first: names(USA_FIRST), last: names(USA_LAST) };
const GBR: NamePool = { first: names(GBR_FIRST), last: names(GBR_LAST) };
const CARIBBEAN: NamePool = { first: names(USA_FIRST), last: names(GBR_LAST, USA_LAST) };
const FRA: NamePool = { first: names(FRA_FIRST), last: names(FRA_LAST) };
const GER: NamePool = { first: names(GER_FIRST), last: names(GER_LAST) };
const GRE: NamePool = { first: names(GRE_FIRST), last: names(GRE_LAST) };
const LATIN: NamePool = { first: names(LATIN_FIRST), last: names(LATIN_LAST) };
const LUSO: NamePool = { first: names(LUSO_FIRST), last: names(LUSO_LAST) };
const CZE: NamePool = { first: names(CZE_FIRST), last: names(CZE_LAST) };
const NORDIC: NamePool = { first: names(NORDIC_FIRST), last: names(NORDIC_LAST) };
const DUTCH: NamePool = { first: names(NED_FIRST), last: names(NED_LAST) };
const MANDE: NamePool = { first: names(MANDE_FIRST), last: names(MANDE_LAST) };
const CENTRAL: NamePool = { first: names(CENTRAL_FIRST), last: names(CENTRAL_LAST) };
const ARAB: NamePool = { first: names(ARAB_FIRST), last: names(ARAB_LAST) };
const IRANIAN: NamePool = { first: names(IRI_FIRST), last: names(IRI_LAST) };

/** Ogni nazionalità ha il suo elenco: se se ne aggiunge una nuova, il controllo dei tipi lo ricorda. */
export const NAME_POOLS: Record<Nationality, NamePool> = {
  ITA,
  USA,
  GBR,
  AUS: { first: GBR.first, last: names(GBR_LAST, 'Ingham Cooke Goodes Hargreaves Kemble Marriott Naylor Pascoe Rowlands Wardle') },
  NZL: { first: GBR.first, last: names(GBR_LAST, 'Tamati Parata Ngata Henare Rangi Tawhiri Paki Waaka') },
  IRL: GBR,
  CAN: { first: names(USA_FIRST, GBR_FIRST), last: names(USA_LAST, GBR_LAST, 'Bouchard Gagnon Tremblay Côté Pelletier Bergeron') },
  JAM: CARIBBEAN,
  BAH: CARIBBEAN,
  BAR: CARIBBEAN,
  BRB: CARIBBEAN,
  GRN: CARIBBEAN,
  LCA: CARIBBEAN,
  ISV: CARIBBEAN,
  FRA,
  GER,
  AUT: GER,
  SUI: { first: names(GER_FIRST, FRA_FIRST), last: names(GER_LAST, 'Favre Rochat Bächler Zbinden Aebischer Bühlmann Gerber') },
  ESP: { first: names(ESP_FIRST), last: names(ESP_LAST) },
  GRE,
  CYP: GRE,
  TUR: { first: names(TUR_FIRST), last: names(TUR_LAST) },
  SRB: { first: names(SRB_FIRST), last: names(SRB_LAST) },
  MNE: { first: names(SRB_FIRST), last: names(BALKAN_LAST) },
  MKD: { first: names(SRB_FIRST), last: names(MKD_LAST) },
  BIH: { first: names(BIH_FIRST), last: names(BIH_LAST) },
  CRO: { first: names(CRO_FIRST), last: names(CRO_LAST) },
  SLO: { first: names(SLO_FIRST), last: names(SLO_LAST) },
  LTU: { first: names(LTU_FIRST), last: names(LTU_LAST) },
  LAT: { first: names(LAT_FIRST), last: names(LAT_LAST) },
  EST: { first: names(EST_FIRST), last: names(EST_LAST) },
  POL: { first: names(POL_FIRST), last: names(POL_LAST) },
  CZE,
  SVK: CZE,
  HUN: { first: names(HUN_FIRST), last: names(HUN_LAST) },
  ROU: { first: names(ROU_FIRST), last: names(ROU_LAST) },
  BUL: { first: names(BUL_FIRST), last: names(BUL_LAST) },
  UKR: { first: names(EAST_FIRST), last: names(UKR_LAST) },
  RUS: { first: names(EAST_FIRST), last: names(RUS_LAST) },
  BLR: { first: names(EAST_FIRST), last: names(RUS_LAST) },
  FIN: { first: names(FIN_FIRST), last: names(FIN_LAST) },
  SWE: NORDIC,
  DEN: NORDIC,
  NOR: NORDIC,
  ISL: { first: names(ISL_FIRST), last: names(ISL_LAST) },
  NED: DUTCH,
  BEL: DUTCH,
  ISR: { first: names(ISR_FIRST), last: names(ISR_LAST) },
  GEO: { first: names(GEO_FIRST), last: names(GEO_LAST) },
  ARM: { first: names(ARM_FIRST), last: names(ARM_LAST) },
  AZE: { first: names(AZE_FIRST), last: names(AZE_LAST) },
  ARG: LATIN,
  URU: LATIN,
  CHI: LATIN,
  COL: LATIN,
  MEX: LATIN,
  DOM: LATIN,
  PUR: LATIN,
  CUB: LATIN,
  PAN: LATIN,
  BRA: LUSO,
  POR: LUSO,
  ANG: LUSO,
  CPV: LUSO,
  SEN: MANDE,
  MLI: MANDE,
  GUI: MANDE,
  GAM: MANDE,
  CIV: { first: CENTRAL.first, last: names('Kouassi Kouamé Koffi N’Guessan Yao Kouadio N’Dri Brou Aka Assi Bamba Gnahoré Koné Traoré Ouattara Touré Coulibaly Fofana Bakayoko Cissé Diabaté Doumbia Konan Kouakou Dié Zadi Séri Gbané Tapé Loba') },
  CMR: CENTRAL,
  COD: CENTRAL,
  CGO: CENTRAL,
  GAB: CENTRAL,
  CAF: CENTRAL,
  BEN: CENTRAL,
  TOG: CENTRAL,
  HAI: { first: FRA.first, last: names(HAI_LAST) },
  NGA: { first: names(NGA_FIRST), last: names(NGA_LAST) },
  GHA: { first: names(GHA_FIRST), last: names(GHA_LAST) },
  SSD: { first: names(SSD_FIRST), last: names(SSD_LAST) },
  RSA: { first: names(RSA_FIRST), last: names(RSA_LAST) },
  MAD: { first: CENTRAL.first, last: names(MAD_LAST) },
  MAR: ARAB,
  ALG: ARAB,
  EGY: ARAB,
  LBN: ARAB,
  IRI: IRANIAN,
  IRN: IRANIAN,
  CHN: { first: names(CHN_FIRST), last: names(CHN_LAST) },
  JPN: { first: names(JPN_FIRST), last: names(JPN_LAST) },
};

const usedFullNames = new Set<string>();
const surnameUses = new Map<string, number>();

const normalize = (text: string) => text.trim().toLowerCase();
const fullNameKey = (firstName: string, lastName: string) =>
  `${normalize(firstName)} ${normalize(lastName)}`;

export function resetUsedPlayerNames(): void {
  usedFullNames.clear();
  surnameUses.clear();
}

function registerName(firstName: string, lastName: string): void {
  const key = fullNameKey(firstName, lastName);
  if (usedFullNames.has(key)) return;
  usedFullNames.add(key);
  const surname = normalize(lastName);
  surnameUses.set(surname, (surnameUses.get(surname) ?? 0) + 1);
}

/** I nomi già in gioco: non vengono ripetuti e i loro cognomi escono più di rado. */
export function registerUsedPlayerNames(
  players: ReadonlyArray<{ firstName: string; lastName: string }>
): void {
  for (const p of players) {
    if (p.firstName && p.lastName) registerName(p.firstName, p.lastName);
  }
}

/** Riparte dai giocatori della carriera: serve dopo un caricamento o a ogni nuova stagione. */
export function trackCareerNames(career: Pick<CareerSave, 'teams' | 'freeAgents'>): void {
  resetUsedPlayerNames();
  for (const team of career.teams) {
    registerUsedPlayerNames(team.roster);
    registerUsedPlayerNames(team.youthRoster ?? []);
  }
  registerUsedPlayerNames(career.freeAgents);
}

function seededRandom(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SURNAME_CANDIDATES = 10;

/**
 * Nome e cognome di un giocatore inventato. Tra alcuni cognomi estratti a caso prende il meno usato,
 * così si distribuiscono su tutto l'elenco. Consuma sempre due numeri casuali, qualunque sia l'esito:
 * cambiare gli elenchi non sposta il resto della generazione.
 */
export function pickPlayerName(nationality: Nationality): { firstName: string; lastName: string } {
  const random = seededRandom(
    Math.floor(Math.random() * 4294967296) ^ Math.floor(Math.random() * 4294967296)
  );
  const { first, last } = NAME_POOLS[nationality] ?? USA;
  const draw = (list: string[]) => list[Math.floor(random() * list.length)];

  let picked = { firstName: draw(first), lastName: draw(last) };
  for (let attempt = 0; attempt < 40; attempt++) {
    let lastName = draw(last);
    for (let i = 1; i < SURNAME_CANDIDATES; i++) {
      const other = draw(last);
      if ((surnameUses.get(normalize(other)) ?? 0) < (surnameUses.get(normalize(lastName)) ?? 0)) {
        lastName = other;
      }
    }
    picked = { firstName: draw(first), lastName };
    if (!usedFullNames.has(fullNameKey(picked.firstName, picked.lastName))) break;
  }
  registerName(picked.firstName, picked.lastName);
  return picked;
}
