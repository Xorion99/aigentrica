# Formato del piano

Questa pagina descrive come sono scritti i file di `plan/` e `audit/`, e che cosa controlla `check`. Serve a chi li modifica a mano o vuole capire un errore.

[English](../../en/reference/plan-format.md)

Il pannello e `check` leggono il formato dei piani creati da `init`, in italiano o in inglese (qui in italiano, con i nomi inglesi fra parentesi), lo stesso del [`plan/`](https://github.com/flgisimone/aigentrica/tree/main/starter/it/plan) e dell'[`audit/`](https://github.com/flgisimone/aigentrica/tree/main/starter/it/audit) del modello di `init`; se qualcosa manca, il pannello dice cosa. Se manca il piano, o non ha ancora fasi, il pannello lo dice come informazione, con le strade per crearlo ([progetto già avviato](projects.md#progetto-già-avviato)).

## L'elenco delle fasi

`plan/README.md` ha una sezione `## Fasi` (`## Phases`) e una tabella `| Fase | File | Contenuto | Stato |`, il file come link (`[14-pannello.md](14-pannello.md)`). Stato: `da fare`, `in corso`, `sospesa` o `completata` (`to do`, `in progress`, `on hold`, `completed`); `sospesa` è per una fase aperta ma in attesa di qualcun altro, ed è accettato anche `suspended`. Conta l'inizio dello stato, quindi `completata (0.10.0)` è completata. La fase aperta è quella dell'ultimo `task_id` passato ad `agent` nella sessione, se non è completata o sospesa; altrimenti la prima in corso, altrimenti la prima non completata né sospesa. Più fasi in corso sono ammesse: `check` dà un avviso che nomina quella mostrata, non un errore.

Facoltativa, sempre in `plan/README.md`, una tabella `## Decisioni` (`## Decisions`) con la colonna `Stato` (`Status`), dove una decisione sostituita dice `sostituita da «Tema»` (`superseded by «Topic»`) e tiene la sua riga.

## Il file di una fase

Contiene: `# Titolo`, una riga `**Obiettivo**: …` (`**Goal**`), `## Backlog` con la tabella `| # | Attività | Priorità |`, `## Criteri di accettazione` e `## Fatto` (`## Acceptance criteria`, `## Done`) come elenchi; un'attività è fatta quando il suo id compare in grassetto in «Fatto» (`- **F14-01** …`).

`## Rilievi aperti` (`## Open findings`) è un elenco, con la priorità (`P0`–`P3`) nel testo; una voce comincia con il suo id in grassetto e ha lo stato fra le parentesi quando non è più aperta: `- **F4-R1** (P2, AISA): testo`, `- **F4-R2** (P3, AISA, not_planned): testo`. Senza stato, una voce che dice «risolto» o «chiuso» («resolved», «closed»; es. «Risolto in F6.») è completata. Una voce completata, non pianificata o duplicata resta nel piano; il pannello la mostra solo se scegli il suo stato nel filtro.

Facoltativa, sotto l'obiettivo, una riga `**Issue**: #12` o con l'indirizzo completo dell'issue su GitHub: il pannello la mostra come link, ricavato dal remote `origin` del repository del codice senza chiamare GitHub; `check` segnala un valore in un'altra forma.

`## Retrospettiva` (`## Retrospective`), nel template, dice cosa cambiare nel modo di lavorare: «nessun cambiamento», una riga di «Decisioni» o un'attività di una fase futura.

### Colonne facoltative del backlog

Le colonne `Stato` (`Status`) e `Reparto` (`Department`) si trovano dall'intestazione, in qualsiasi posizione: lo stato è uno fra `da fare`, `in corso`, `bloccata`, `in revisione`, `fatta`, `annullata` (anche al maschile; in inglese `to do`, `in progress`, `blocked`, `in review`, `done`, `cancelled`), il reparto una o più sigle o id di agenti separati da virgola (`AISA, AIWDA-03`). Con la colonna il pannello mostra il suo stato; senza, «fatta» o «da fare» da «Fatto». Un backlog senza le colonne si legge come prima. Esempio: `| # | Attività | Stato | Reparto | Priorità |`.

La colonna `Dipende da` (`Depends on`) contiene id di attività `FN-NN` separati da virgola, anche di altre fasi; `—` o la cella vuota vuol dire nessuna. Un'attività in «Fatto» è la riga che la nomina in grassetto (`**F3-02**`) o comincia con `- F3-02:`; in una fase non completata con la colonna `Stato`, un'attività fatta ha nella sua voce un'evidenza: un commit fra backtick (`` `a1b2c3d` ``), un comando fra backtick con il suo esito, o un file in `audit/<id>/evidenze/`.

## Stato su GitHub

Per un progetto registrato con [`projects github`](github.md) le attività si leggono dal repository privato scelto per loro (anche quello del codice, dove le milestone senza id di fase e le loro issue si ignorano), `plan/` tiene `README.md` e i file di fase con obiettivo e criteri. Un'attività con la sua issue si legge solo da GitHub, e una che non ce l'ha dal backlog del file di fase, con il segno «Solo nel file» nel pannello. `check` segnala le righe con uno stato diverso da quello della issue e quelle già su GitHub che si possono togliere: nessun file cambia finché non decidi tu.

Come si leggono milestone e issue:

- una milestone `FN — …` è una fase. Chiusa vale `completata`; `sospesa` viene da `plan/README.md`;
- una issue `FN-NN — …` con quella milestone è un'attività. Chiusa vale `fatta`, chiusa come non pianificata vale `annullata`;
- le etichette sono `prio:` (una sola fra `P0`–`P3`), `rep:` (sigle o id di agenti) e `stato:` (solo sulle issue aperte);
- le dipendenze sono le relazioni «blocked by»;
- un'attività fatta chiude la descrizione con il link all'evidenza: un commit o un file di `audit/<id>/evidenze/`.

Si leggono solo le issue di proprietari, membri e collaboratori. `check` segnala una milestone o una issue senza id o nella milestone di un'altra fase (lasciate fuori dallo stato), una `prio:` mancante o ripetuta, una `rep:` o uno `stato:` sconosciuti, uno `stato:` su una issue chiusa e un'attività fatta senza evidenza con la milestone aperta.

Senza token o senza rete si legge `plan/`, con un avviso. Si leggono anche le issue senza milestone, fino a 2.000, per lo stato dei rilievi: un rilievo con la sua issue (il suo id all'inizio del titolo, come `F4-R1 — …`, o citata nel rilievo) ha lo stato della issue, uno senza quello del suo file.

## I file di audit

Un file `audit/<cartella>/<file>.json` ha `agente` (`agent`, es. `"AICA-02 · …"`, da cui il reparto) e un elenco `rilievi` (`findings`, o `observations` nel formato del reparto design) di oggetti con `id`, `titolo`, `priorita` e, facoltativi, `stato` e `nota` (`title`, `priority`, `status`, `note`). Lo stato è uno di quattro, gli stessi di una issue di GitHub, in inglese nelle due lingue; data, fase, motivo e chi ha deciso vanno in `nota`:

| `stato` | Quando |
|---|---|
| `open`, o nessuno stato | da fare, da confermare, o corretto e non ancora verificato |
| `completed` | corretto e verificato, con l'evidenza |
| `not_planned` | rischio accettato, escluso o non applicabile |
| `duplicate` | stesso problema di un altro rilievo; una copia con lo stesso id in un altro file è storia |

«Risolto» e «chiuso» («resolved», «closed») scritti come prima valgono `completed`; ogni altro testo vale `open`. Il pannello si apre sui rilievi aperti; gli altri sono nel filtro per stato.

## Controllo del formato

`check` controlla, senza modelli, la forma dei file di `plan/` e `audit/`. Guarda la struttura, non il contenuto, e non cambia nulla.

```sh
aigentrica-mcp check [cartella del progetto]
```

Si usa in tre modi: lo strumento `check`, che il modello chiama dopo aver scritto in `plan/` o `audit/`; il pannello, che mostra errori e contraddizioni fra gli avvisi; il comando, che stampa `file:riga: causa` ed esce con 1 se trova qualcosa, adatto ai controlli automatici (CI). `check --hook` è il [check alla fine della risposta](projects.md#check-alla-fine-della-risposta), che blocca solo sulle contraddizioni.

**Errori di formato**

- tabelle, sezioni o campi obbligatori mancanti; id ripetuti; file di fase che non esistono;
- una priorità fuori da `P0`–`P3`, uno stato fuori elenco o un reparto sconosciuto nel backlog;
- in `Dipende da`, un id che non è un'attività del piano, un'attività che dipende da sé o un ciclo;
- una decisione `sostituita da` un tema che non c'è nella tabella «Decisioni»;
- una contestazione senza evidenza, o decisa senza `deciso_da`.

**Contraddizioni**, segnalate con le due posizioni e senza scegliere quale vale:

- lo stesso id di rilievo in due file, con titolo, priorità o stato diversi;
- un rilievo chiuso senza evidenza (campo `evidenza`, `evidence`), o con una contestazione ancora aperta;
- un'attività con `Stato` fatta che non è in «Fatto», o il contrario;
- un'attività in corso, in revisione o fatta con dipendenze non fatte;
- in una fase non completata con la colonna `Stato`, un'attività fatta senza evidenza;
- una fase `completata` con attività `P0` che non compaiono in «Fatto»;
- una fase `completata` senza verifiche. In `## Verifiche` (`## Checks`) serve almeno un comando fra backtick con il suo esito sulla stessa riga, per esempio `` - `npm run verify`: 120/120 ``. Valgono anche i titoli `## Esito`, `## Outcome` e `## Verifica`;
- una fase `completata` con «Retrospettiva» presente ma vuota.

**Avvisi**, che non cambiano il codice d'uscita: più fasi in corso; rilievi con uno stato fuori elenco; «Rilievi aperti» con voci senza id; una dipendenza annullata di un'attività non avviata.

Una fase completata mantiene l'esito che aveva. L'evidenza è *dichiarata*: `check` ne legge la forma e non può sapere se il comando è stato eseguito davvero.

**Pronta o in attesa.** Un'attività da fare è *pronta* quando le sue dipendenze sono fatte, altrimenti è *in attesa*. `check` le elenca e il pannello le mostra in Piano, Backlog e Kanban.

**Contestazioni.** Stanno nel rilievo contestato: `contestazioni` (`challenges`) è un elenco di `{ da, evidenza, stato, deciso_da, motivo }`, con stato `aperta`, `accolta` o `respinta` (`open`, `accepted`, `rejected`).

## Cosa blocca e cosa consiglia

Ogni controllo dice chi lo impone e se è un blocco tecnico (anche nella vista Sistema del pannello):

| Controllo | Chi lo impone | Tipo |
|---|---|---|
| `check` nella CI, quando il ruleset di `main` lo richiede | GitHub, con l'uscita 1 | blocco tecnico: blocca il merge |
| Conferma di push, merge, rilasci e deploy (`permissions.ask` scritto da `init`) | Claude Code; l'utente può modificare `.claude/settings.json` | blocco revocabile: chiede il client |
| Stop hook `check --hook` | Claude Code; ferma una volta sola, e se fallisce non blocca | consultivo forte: un richiamo a fine risposta |
| `check` a mano, il pannello, le regole su dipendenze ed evidenza fuori dalla CI | nessuno: segnalano | consultivo |
| Una domanda con `ask_user` | nessuno: il testo lo scrive il modello e non lega l'operazione | consultivo: non vale come approvazione |

---

Le altre pagine di riferimento sono elencate nel [README](../../../README.it.md#documentazione).
