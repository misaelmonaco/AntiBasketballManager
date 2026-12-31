# Guida Template Campionati Esteri — Anti Basketball Manager

In questa cartella trovi i due file CSV pronti per essere compilati in Excel o Google Sheets:

1. **`foreign_leagues_teams_template.csv`** — Le 4 leghe europee consigliate già pre-impostate con squadre, città, palazzetti, colori sociali, coppa europea (`EL` / `EC`), budget e prestigio. Puoi modificare qualsiasi nome, colore o parametro.
2. **`foreign_leagues_players_template.csv`** — Il template dei roster giocatori (con 8 righe di esempio che puoi sovrascrivere o mantenere).

---

## Le 4 Leghe Definite

| `league_id` | Campionato | Nazione | Squadre | Regola Locale Suggerita | Coppe Europee |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `GRE_GBL` | Greek Basket League | Grecia | 12 | Max 6 stranieri (ideale come lega pilota!) | PAO, OLY (EL) • AEK, ARIS (EC) |
| `ESP_ACB` | Liga ACB | Spagna | 18 | Min. 4 formazione spagnola (*Cupos*), max 2 extra-UE | RMA, FCB, BKN, VBC (EL) • UNI, GCA, JOV (EC) |
| `FRA_LNB` | Betclic Élite | Francia | 16 | Min. 4–5 formazione francese (*JFL*), max 6 stranieri | MON, PAR, ASV (EL) • BOU (EC) |
| `TUR_BSL` | Türkiye Sigorta BSL | Turchia | 16 | Max 5–6 stranieri a referto | FNB, EFE (EL) • BJK, BAH, TTA (EC) |

*(Consiglio pratico: puoi compilare prima **una sola lega**, ad esempio `GRE_GBL` o `ESP_ACB`, passarmi il CSV e la integriamo subito in gioco per testare tutto, poi aggiungiamo le altre una alla volta!)*

---

## Colonne del CSV Giocatori (`foreign_leagues_players_template.csv`)

| Colonna | Obbligatoria | Formato / Esempio | Note |
| :--- | :---: | :--- | :--- |
| `league_id` | Sì | `ESP_ACB`, `GRE_GBL`, `FRA_LNB`, `TUR_BSL` | Deve corrispondere al file squadre |
| `team_id` | Sì | `esp_real_madrid` | ID univoco della squadra |
| `team_name` | Sì | `Real Madrid Baloncesto` | Nome leggibile del club |
| `first_name` | Sì | `Facundo` | Nome |
| `last_name` | Sì | `Campazzo` | Cognome |
| `jersey_number` | No | `7` | Numero maglia (se vuoto viene generato) |
| `primary_position` | Sì | `PG`, `SG`, `SF`, `PF`, `C` | Ruolo principale |
| `secondary_position` | No | `SG` (o vuoto) | Secondo ruolo opzionale |
| `birth_date` | Sì | `DD/MM/YYYY` (es. `23/03/1991`) | L'età viene calcolata automaticamente |
| `height_cm` | No | `198` | Altezza in cm (se vuota viene stimata per ruolo) |
| `weight_kg` | No | `94` | Peso in kg (se vuoto viene stimato per ruolo) |
| `nationality` | Sì | Codice ISO-3 (`ESP`, `GRE`, `FRA`, `TUR`, `USA`, `SRB`, `ITA`, `CRO`, `SLO`, `LTU`, `GER`, `ARG`, `LAT`, `CAN`, `AUS`, ecc.) | Estenderemo automaticamente le bandierine per tutti i codici presenti |
| `is_local_formation` | No | `true` / `false` | Se vuoto, viene dedotto dalla nazionalità della lega |
| `overall` | Sì | `55`–`92` | Scala coerente col gioco (`LBA ~75`, `ACB ~78`, `EuroLeague Top ~84-89`) |
| `potential` | No | `60`–`95` | Se vuoto, viene calcolato automaticamente dal nostro motore per età + OVR |
| `salary` | No | `1200000` (Euro annui) | Se vuoto, viene stimato automaticamente da OVR + prestigio club |
| `contract_years` | No | `1` o `2` | Se vuoto, viene assegnato automaticamente |

---

## Scala Overall Consigliata per Coerenza col Gioco
- **86 – 90**: Top MVP EuroLeague (es. Tavares, Nunn, Mike James, Campazzo, Vezenkov)
- **80 – 85**: Titolari di alto livello EuroLeague
- **74 – 79**: Titolari LBA / ACB / EuroCup / Rotazioni EuroLeague
- **68 – 73**: Rotazioni solide di prima fascia / Titolari medio-bassa classifica
- **60 – 67**: Panchinari, giovani prospetti U21 (con `potential` alto es. `76–86`)
