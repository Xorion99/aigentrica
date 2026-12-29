# Dev Room: terminale, app e domande degli agenti in una vista

Questa guida spiega che cosa c'è nella Dev Room, come collegare la tua app e quali rischi restano quando apri un terminale nel browser. È per chi sviluppa con Claude Code e AIgentrica.

[English](../en/dev-room.md) · [La Dev Room su aigentrica.it](https://aigentrica.it/it/dev-room)

## In breve

La Dev Room è la vista del [pannello](local-panel.md) dove si sviluppa. Tiene insieme tre cose che di solito stanno in finestre diverse: il terminale, l'app che stai costruendo e le domande degli agenti.

![La Dev Room: l'app su localhost, il terminale nella cartella del progetto e, a destra, la domanda di un agente.](../images/dev-room-it.png)

*La schermata mostra un progetto d'esempio, con dati inventati.*

## Dove funziona

| Sistema | Terminale | App e domande |
|---|---|---|
| macOS | sì, con zsh o bash | sì |
| Windows | sì, con PowerShell, cmd o Git Bash | sì |
| Linux | non ancora: usa il tuo | sì |

La vista completa ha bisogno di una finestra larga almeno 1024 pixel. Sotto, vedi i terminali e una barra per aprire il resto.

## Il primo terminale

1. Nel pannello apri il progetto, poi **Dev Room**.
2. Premi **Nuovo terminale**. La prima volta leggi un avviso sui rischi, gli stessi [descritti qui sotto](#rischi-che-restano).
3. Il sistema mostra una finestra con un codice di 6 cifre: scrivilo nella pagina. Il codice prova che davanti al browser ci sei tu, e si chiede una volta per browser, a ogni avvio del pannello.
4. Si apre la shell del tuo computer, nella cartella del progetto. Scrivi `claude`, o quello che ti serve.

È un terminale vero: quello che lanci usa i tuoi accessi e ha i suoi costi, come in qualunque altro terminale. AIgentrica non avvia comandi, non ci scrive e non salva né invia quello che compare.

I terminali restano aperti se cambi vista o progetto. Si chiudono con la pagina, dopo una conferma. Se incolli più righe insieme, il pannello chiede conferma prima di passarle alla shell. Puoi tenerne aperti otto in tutto, contando ogni progetto.

## Collegare la tua app

1. Avvia l'app nel terminale, come fai di solito, per esempio con `npm run dev`.
2. In **Ambiente** scrivi la sua porta, per esempio `3000`, o un indirizzo come `localhost:5173/app`.
3. Premi **Collega**. Se l'app non risponde ancora, il pannello riprova ogni 5 secondi.

Poi scegli il dispositivo (telefono, tablet o computer) e che cosa guardare:

| Vista | Che cosa mostra |
|---|---|
| **Prototipo** | la schermata disegnata nello [Studio Design](design-studio.md) |
| **App** | la tua app |
| **Confronto** | le due affiancate, per vedere se il risultato è quello approvato |

**Tutta vista** le apre a grandezza reale. Valgono solo indirizzi `localhost`: un sito pubblicato non si può collegare.

### Se l'app non si vede

- **«Non risponde»**: l'app è spenta, o la porta è un'altra.
- **«Non si apre qui»**: l'app vieta di essere mostrata dentro un'altra pagina. Usa **Apri nel browser**.
- **Il login non funziona**: dentro il pannello il browser di solito non manda i cookie dell'app. Usa **Apri nel browser**.

## Rispondere mentre lavori

A destra ci sono tre schede:

- **Domande degli agenti**: scegli un'opzione, o scrivi in «Altro», e premi «Invia»;
- **Conversazione**: gli ultimi messaggi delle sessioni accese;
- **Decisioni**: quelle da prendere e le tue ultime risposte.

Una domanda nuova non ti sposta da quello che stai guardando: sale il numero sulla scheda. Le schermate non si approvano qui: **Apri in Studio Design** ti porta nel posto giusto.

## Rischi che restano

Un terminale nel browser è comodo, ma va aperto sapendo questo:

- **Estensioni del browser.** Un'estensione che può leggere e modificare tutti i siti può usare anche il terminale. Con Chrome, Edge o Brave apri il pannello dalla sua [icona](local-panel.md#aprirlo): usa un profilo separato, senza estensioni. Con un altro browser usa un profilo senza estensioni.
- **L'app che colleghi.** Gira in un riquadro isolato e non può leggere il pannello né il terminale. Dopo un clic, però, può trattenere la tastiera, e qualche tasto destinato al terminale può arrivare a lei. Collega solo app di cui ti fidi.
- **Codice di terzi.** Il terminale usa [node-pty](https://github.com/microsoft/node-pty), una libreria di Microsoft già inclusa nel pacchetto. I suoi file sono controllati a ogni rilascio e si caricano solo quando apri un terminale.
- **Windows condivisi.** Se più utenti sono collegati insieme allo stesso computer, la connessione interna del terminale ha i permessi predefiniti di Windows.

## Togliere il terminale

In Claude Code lancia `/mcp__aigentrica__configure`, spegni «Terminale nel pannello» e riavvia il pannello. App e domande continuano a funzionare. Le altre opzioni: [Configurazione](reference/configuration.md).

## Dettagli utili

- **Tastiera.** Ctrl+Shift+E esce dal terminale, così torni a muoverti nella pagina. C'è una modalità per lettori di schermo.
- **Browser.** Per mostrare il terminale serve WebGL, che i browser recenti hanno già attivo.
- **Riavvio del pannello.** Chiude tutti i terminali, anche quelli di altri progetti: prima ti dice quanti sono e chiede conferma. Una conversazione di Claude Code si riprende con `claude --resume`.
- **Variabili d'ambiente.** La shell ha le tue, senza quelle della sessione di Claude Code che ha avviato il pannello.
- **Git Bash su Windows.** Se è installata solo per il tuo utente, scrivi il suo percorso nella variabile d'ambiente `CLAUDE_CODE_GIT_BASH_PATH`.

---

Torna a [Il pannello locale](local-panel.md) · Continua con [Studio Design](design-studio.md) · [README](../../README.it.md)
