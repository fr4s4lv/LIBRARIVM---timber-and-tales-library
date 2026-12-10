# Librarium su iPhone: guida passo passo

Non serve saper programmare: bastano un Mac, Xcode e qualche copia-incolla.

## Una volta sola: prepara il Mac

1. **Node.js**: scarica la versione "LTS" da https://nodejs.org e installala come una normale app.
2. **Xcode**: aprilo almeno una volta e accetta la licenza / installa i componenti aggiuntivi se te li chiede.
3. **Account in Xcode**: menu *Xcode > Settings > Accounts* > "+" > accedi con il tuo Apple ID (va bene quello gratuito).

## Crea il progetto Xcode

1. Decomprimi lo zip e metti la cartella dove vuoi (es. Documenti).
2. Apri l'app **Terminale**.
3. Scrivi `cd ` (con lo spazio dopo), trascina la cartella del progetto dentro la finestra del Terminale e premi Invio.
4. Incolla questo comando e premi Invio:

```
bash setup-ios.sh
```

Lo script fa tutto da solo (qualche minuto) e alla fine apre Xcode.
Se compare un errore, copia il testo rosso/finale e mandamelo.

## Prova l'app (Xcode)

1. Nella colonna a sinistra clicca sull'icona blu **App** (in alto).
2. Vai alla scheda **Signing & Capabilities**.
3. In **Team** scegli il tuo Apple ID.
   Se segnala che il *Bundle Identifier* non è disponibile, cambialo in qualcosa di unico (es. `com.tuonome.librarium`).
4. In alto scegli dove provarla:
   - un **simulatore** (es. iPhone 16), oppure
   - il tuo **iPhone** collegato con cavo.
5. Premi il tasto **▶ Play**.

### Per provarla sul tuo iPhone
- Sull'iPhone: *Impostazioni > Privacy e sicurezza > Modalità sviluppatore* > attiva (richiede riavvio).
- Collega il cavo e tocca "Autorizza" quando richiesto.
- Alla prima apertura: *Impostazioni > Generali > VPN e gestione dispositivo* > tocca il tuo Apple ID > "Autorizza".
- Con l'Apple ID gratuito l'app resta valida **7 giorni**, poi va reinstallata con Play. Per pubblicarla sull'App Store serve l'Apple Developer Program (99 $/anno).

## Dopo aver cambiato qualcosa nel codice

Nel Terminale, nella cartella del progetto:

```
bash update-ios.sh
```

poi premi di nuovo ▶ in Xcode.

## Cose da sapere
- **Font**: l'app carica i caratteri da Google Fonts. Senza internet usa quelli di sistema (l'aspetto cambia leggermente).
- **Libri salvati**: restano nella memoria interna dell'app. Se elimini l'app, la libreria si cancella.
- **Android**: lo aggiungiamo dopo, con lo stesso codice.
