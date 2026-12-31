# Anti Basketball Manager — MCP Server (Live Bridge)

Server MCP (Model Context Protocol) a zero dipendenze esterne che collega **Antigravity**, **Claude Desktop** o qualsiasi client MCP compatibile direttamente alla tua partita aperta di **Anti Basketball Manager** (sia su app desktop Tauri sia in browser dev) tramite bridge HTTP locale su `127.0.0.1:47821`.

## Come collegarlo in Antigravity / Claude Desktop

In Antigravity aggiungi questa voce in `C:\Users\PC\.gemini\config\mcp_config.json` dentro `"mcpServers"`:

```json
{
  "mcpServers": {
    "basket-manager-italia": {
      "command": "node",
      "args": [
        "C:\\Users\\PC\\Desktop\\ProveSpring\\AntiNewBasketballManager\\mcp-server\\index.mjs"
      ]
    }
  }
}
```

## Come usarlo
1. Riavvia Antigravity dopo aver salvato `mcp_config.json`.
2. Avvia il gioco (o l'app desktop) e carica una carriera.
3. Clicca su **MCP** nella barra superiore in alto a destra e attiva **Live Bridge (127.0.0.1:47821)**.
4. Quando il pallino diventa **verde (Live)**, l'assistente LLM è connesso in tempo reale alla tua carriera e vede subito aggiornarsi la UI ad ogni comando.

## Tool esposti (30)
- **Lettura & Analisi**:
  - `get_career_overview`
  - `get_roster`
  - `get_standings`
  - `get_finances`
  - `get_schedule`
  - `get_match_boxscore`
  - `search_free_agents`
  - `search_players`
  - `get_player_details`
  - `get_inbox_messages`
  - `get_pending_offers`
- **Rotazioni, Tattiche & Partita Live**:
  - `manage_rotations`
  - `set_tactics`
  - `control_live_match`
  - `advance_days`
- **Mercato, Prestiti & Contratti**:
  - `manage_roster_and_youth`
  - `negotiate_free_agent`
  - `withdraw_free_agent_offer`
  - `renew_player_contract`
  - `buyout_rival_player`
  - `propose_trade`
  - `manage_loans`
  - `respond_incoming_offer`
- **Allenamento, Staff & Scouting**:
  - `manage_training`
  - `manage_staff`
  - `manage_scouting`
- **Club, Comunicazione & UI**:
  - `manage_finances`
  - `handle_inbox_and_talks`
  - `manage_club_and_save`
  - `set_active_view`
