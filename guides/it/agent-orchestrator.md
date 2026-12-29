# Come funziona l'orchestratore di agenti

Questa guida spiega che cosa succede fra la tua richiesta e il risultato: chi lavora, in che ordine e dove decidi tu. È per chi usa AIgentrica da poco o sta valutando se provarla.

[English](../en/agent-orchestrator.md) · [L'orchestratore su aigentrica.it](https://aigentrica.it/it/orchestratore)

## In breve

Quando chiedi una funzione a Claude Code, AIgentrica la affida al direttore del reparto giusto. Il direttore sceglie gli specialisti, che lavorano uno alla volta e si passano le consegne. Alla fine il direttore mette insieme i risultati e tu decidi.

![Il percorso di una richiesta: arriva al direttore, che sceglie gli specialisti; lavorano uno alla volta e mandano il loro resoconto; il direttore mette insieme i risultati; decidi tu.](../images/orchestrator-it.png)

## Chi fa che cosa

| | Che cosa fa |
|---|---|
| **AIgentrica** | dà al modello i ruoli, l'ordine, le regole e i controlli; tiene il conto di chi ha lavorato e delle domande che aspettano te |
| **Claude Code, con il modello che usi** | ragiona, legge il progetto, scrive il codice e lancia i comandi, con i permessi che gli concedi |
| **Tu** | scegli, confermi, correggi o fermi |

AIgentrica non chiama modelli e non lancia agenti per conto suo. Un «agente» è un insieme di istruzioni scritte: un ruolo, un metodo, dei limiti e il risultato da consegnare. Il modello le carica e lavora seguendole. Puoi leggerle tutte in [`agents/`](../../agents).

Da questo segue un limite importante: AIgentrica dà istruzioni al modello, non lo costringe. A bloccare davvero un comando sono i permessi di Claude Code e, se li usi, i controlli automatici (CI) del tuo repository.

## Il percorso di una richiesta

1. **Il modello sceglie il reparto.** Legge l'elenco degli agenti e carica il direttore del reparto adatto, che ha sempre il numero 01.
2. **Il direttore organizza il lavoro.** Dice quali specialisti servono, in che ordine e che cosa deve consegnare ognuno. Per una richiesta piccola può bastarne uno.
3. **Gli specialisti lavorano uno alla volta.** Ognuno si presenta, fa la sua parte e lascia un resoconto. Il successivo parte da lì.
4. **Il direttore mette insieme i risultati.** Toglie i doppioni, segnala i contrasti e ti presenta una proposta.
5. **Decidi tu.** Finché non confermi, resta una proposta.

Gli specialisti non lavorano in parallelo: il secondo ha bisogno di sapere che cosa ha concluso il primo, e tu puoi seguire chi sta lavorando in ogni momento.

## Il passaggio di consegne

Fra un agente e l'altro non passa tutta la conversazione, ma un testo breve con tre parti:

- **Esito**: che cosa ha concluso.
- **Rilievi**: i problemi trovati, ognuno con la prova, cioè il file e la riga o il comando eseguito.
- **Domande aperte**: che cosa non ha potuto stabilire.

Per esempio, l'architetto potrebbe lasciare questo allo sviluppatore:

> **Esito**: il PDF si crea sul server, a ogni richiesta, senza salvarlo.
> **Rilievi**: P1, l'indirizzo della fattura non controlla chi la chiede (`src/api/invoices.ts:42`).
> **Domande aperte**: per quanto tempo il cliente può scaricare una fattura?

I rilievi hanno una priorità: `P0` critica, `P1` alta, `P2` media, `P3` bassa. Un `P0` ti viene segnalato subito, senza aspettare la fine del lavoro.

## L'ordine fra i reparti

Una richiesta può toccare più reparti. In quel caso l'ordine è questo:

![L'ordine fra i reparti: business, design, privacy, la tua conferma, software, revisione di design e privacy, revisione del codice, la tua conferma.](../images/order-it.png)

1. **Business**: che cosa fare e perché.
2. **Design**: come si usa.
3. **Privacy**: quali dati di persone tocca e con quali regole.
4. **La tua conferma**: prima di scrivere il codice.
5. **Software**: sviluppo e test.
6. **Revisione di design e privacy**: il risultato è quello concordato?
7. **Revisione del codice**: un controllo indipendente delle modifiche.
8. **La tua conferma**: prima di chiudere.

L'ordine serve a scoprire presto i problemi che costano di più se arrivano tardi: un requisito sbagliato o un dato che non andava raccolto. I passi che non servono si saltano. Per correggere un calcolo sbagliato bastano di solito il reparto software e la tua conferma.

La **sicurezza informatica** non è in questa fila perché si occupa dell'applicazione intera: controlli periodici, accessi, configurazioni, dipendenze, incidenti. Della sicurezza di una singola modifica si occupa uno specialista del reparto software.

## Dove decidi tu

Gli agenti si fermano e chiedono a te prima di:

- fissare priorità, requisiti e contenuto del piano;
- scegliere l'architettura, i dati da salvare o una dipendenza nuova;
- accettare o respingere un rilievo;
- dare per buona una schermata;
- fare commit, merge, push, rilasci e migrazioni.

Le domande arrivano nel [pannello](local-panel.md), con le opzioni, i motivi e quella consigliata per prima. Con il pannello spento arrivano nella chat.

Nei progetti preparati con `aigentrica-mcp init`, Claude Code chiede conferma anche per conto suo prima di push, merge e pubblicazioni: è una sua regola di permesso, scritta nel progetto. Vedi [Progetti](reference/projects.md#conferme).

## Un esempio dall'inizio alla fine

È un esempio inventato, per mostrare il percorso. Scrivi a Claude:

> Voglio che i clienti possano scaricare le fatture in PDF. Parti dagli agenti di AIgentrica.

| Passo | Chi | Che cosa consegna |
|---|---|---|
| 1 | Business | l'obiettivo, chi può scaricare che cosa, come si capisce che la funzione è finita |
| 2 | Design | dove sta il pulsante, che cosa si vede durante l'attesa e se il file non si crea |
| 3 | Privacy | una fattura contiene dati personali: solo il titolare la scarica, e il nome del file non dice di chi è |
| | **Tu** | leggi la proposta e rispondi: «va bene, ma solo le fatture degli ultimi due anni» |
| 4 | Software | architettura, codice e test; un test prova che un cliente non apre la fattura di un altro |
| 5 | Design e privacy | controllano il risultato rispetto ai punti 2 e 3 |
| 6 | Revisore del codice | legge le modifiche e risponde `APPROVE`, `REQUEST_CHANGES` o `COMMENT` |
| | **Tu** | confermi il commit |

Se il revisore chiede modifiche, il lavoro torna a chi ha scritto il codice. Se un punto di design o privacy non si può realizzare, torna al reparto o a te: non si cambia in silenzio.

## Specialisti nella conversazione o come subagent

Di solito gli agenti lavorano tutti nella stessa conversazione: vedi ogni passaggio e puoi intervenire.

Nel pannello, in Workspace › Impostazioni comuni, puoi accendere «Agenti come subagent». Il direttore resta nella conversazione, gli specialisti lavorano come subagent di Claude Code, sempre uno alla volta, ognuno con il modello consigliato per il suo ruolo. Segui meno i dettagli, ma la conversazione principale resta più corta. Anche i subagent consumano i limiti del tuo piano.

| | Nella conversazione | Come subagent |
|---|---|---|
| Vedi il lavoro passo per passo | sì | no, vedi il resoconto |
| Puoi intervenire a metà | sì | di solito alla fine |
| Modello | quello della sessione | quello consigliato per il ruolo |

Come si attiva: [Configurazione](reference/configuration.md). Quali modelli e perché: [Modelli e misure](reference/models-and-measurements.md).

## Consigli per cominciare

- **Descrivi il risultato, non la soluzione.** «I clienti devono poter scaricare le fatture» lascia spazio al direttore; «aggiungi un pulsante» no.
- **Di' da dove partire se vuoi saltare dei passi.** «I requisiti sono già decisi, parti dal reparto software.»
- **Chiedi chi sta lavorando.** Ogni agente si presenta, per esempio `AISA-02 · ALTAIR`, e lo ripete quando passa il lavoro.
- **Apri una sessione nuova per ogni lavoro grande.** La conversazione resta corta e costa meno.

---

Continua con [Reparti e specialisti](departments-and-specialists.md) · Torna al [README](../../README.it.md)
