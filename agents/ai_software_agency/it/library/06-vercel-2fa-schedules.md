# Vercel: app di autenticazione entro il 20 gennaio 2027, e i Cron Jobs diventano Schedules

Fonte: vercel-docs · Versione: changelog dell'11 e del 17 dicembre 2026 · Verificata il: 2026-12-29 · Da ricontrollare entro: 2027-03-29 · Ruoli: AISA-10, AICA-04, AIPCA-07

## Nozione
Accesso:
- Ogni account Vercel deve avere un'app di autenticazione (codici TOTP) entro il 20 gennaio 2027. L'obbligo arriva a tappe e per alcuni account prima, a partire dai team Enterprise; Vercel avvisa via email e nella dashboard.
- Quando l'obbligo vale per un account, senza app non si possono più usare dashboard, CLI e API.
- Una passkey da sola non basta: si tiene e si aggiunge l'app. Vale anche per chi entra in un team con SSO SAML da un account personale.
- Imposizione del 2FA da parte di un team (funzione già attiva oggi, distinta dall'obbligo generale): i token di accesso personali seguono lo stato 2FA del proprietario, quindi le richieste al team, deploy da CLI o CI/CD compresi, possono fallire; vale anche per account di servizio o bot; i token di integrazione sono esenti da questo controllo. Il filtro dei membri senza 2FA non mostra chi ha solo la passkey.
- Limite della fonte: le pagine lette non dicono che cosa succede ai deploy che partono da un push Git.

Cron Jobs:
- I Cron Jobs migrano da soli a Schedules dopo il 30 giugno 2027, quando Schedules sarà in disponibilità generale (oggi è in beta pubblica). Nessuna azione richiesta: `crons` in `vercel.json`, i gestori GET e i comandi `vercel crons` continuano a funzionare.
- Per chi migra prima, a mano: gli Schedules con `path` inviano POST per impostazione predefinita, i Cron Jobs GET; `"requestMethod": "GET"` conserva il gestore. Se `crons` e `schedules` restano insieme, la rotta gira due volte. Gli Schedules nuovi in produzione partono attivi anche se i Cron Jobs erano disattivati. L'orario di avvio cade in una finestra di variazione (jitter): 1 minuto per impostazione predefinita su Pro ed Enterprise, fino a 15 minuti su Hobby. L'intestazione `Authorization` con `CRON_SECRET` resta.

## Come si applica
- Prima del 20 gennaio 2027 elenca gli account che possiedono i token usati in CI/CD e negli script, compresi quelli di servizio, e fai aggiungere l'app; chiedi conferma anche a chi ha solo la passkey, perché il filtro non lo mostra.
- Un deploy da CLI o CI/CD che comincia a fallire vicino a quella data: controlla il 2FA del proprietario del token prima di cambiare la pipeline.
- Salvare i codici di recupero in un posto sicuro; mai chiedere in chat codici, chiave di configurazione o token.
- Cron Jobs: non migrare solo per la data. Se l'utente vuole le funzioni nuove, nello stesso deploy togli `crons`, aggiungi `requestMethod` e ometti i lavori che devono restare in pausa.
- Finché la rotta è pubblica, il controllo di `CRON_SECRET` resta.
- Schedules è in beta: ricontrolla la documentazione prima di proporlo per un lavoro che non può saltare.
