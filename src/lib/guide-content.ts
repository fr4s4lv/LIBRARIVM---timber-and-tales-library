// Guida di Librarium e guida dei libri nascosti (pannello Informazioni e sezione Libri nascosti).
// Italiano e inglese; le altre lingue mostrano il testo inglese.
// Nei testi, **parola** è in grassetto.
import type { Lang } from "@/lib/i18n";

/** a point of the guide: a bullet (with sub-points, numbered if `ordered`) or a paragraph */
export type GuideItem =
  | { text: string; sub?: string[]; ordered?: boolean }
  | { p: string }
  /** the developer's email and Instagram, as links */
  | { contacts: true };
export interface GuideSection {
  title: string;
  items: GuideItem[];
  /** the points are steps, numbered */
  ordered?: boolean;
}
export interface Guides {
  app: GuideSection[];
  vault: GuideSection[];
}

const it: Guides = {
  app: [
    {
      title: "Aggiungere libri",
      items: [
        {
          text: "Toccare **+** in alto a destra e scegliere **«Importa libri»**: possibilità di selezione singola o di più file contemporaneamente. Da computer è possibile anche trascinare i file direttamente sulla libreria.",
        },
        {
          text: "I libri possono essere selezionati da altre app (File, posta, browser) tramite funzioni **«Apri con»** o **«Condividi»** → Librarium.",
        },
        {
          text: "**Formati supportati:** EPUB, MOBI, AZW e AZW3 (privi di DRM), FB2, CBZ e PDF. I file TXT, Markdown, HTML, DOCX, RTF e ODT vengono convertiti automaticamente in libro.",
        },
        {
          text: "Un libro non ancora aperto è contrassegnato dal nastro **«Nuovo»**. Se un file risulta incompleto, l'app recupera il contenuto leggibile e segnala il problema con un avviso.",
        },
      ],
    },
    {
      title: "Organizzare la libreria",
      items: [
        {
          text: "Le schede **Tutti**, **In lettura**, **Preferiti** e **Raccolte** filtrano i libri mostrati sugli scaffali.",
        },
        {
          text: "Il pulsante con le frecce imposta l'ordinamento: letti di recente, aggiunti di recente, titolo, autore oppure manuale.",
        },
        {
          text: "Il tasto lente consente la ricerca di libri per titolo o autore.",
        },
        {
          text: "La pressione prolungata su un libro (o tasto destro su computer) attiva il menu contestuale: lettura, preferiti, raccolte, modifica della copertina, rinomina, informazioni sul file, gestione del download, occultamento ed eliminazione.",
        },
        {
          text: "**Modalità modifica (matita):**",
          sub: [
            "toccare i libri per selezionarli, oppure tenerli premuti e trascinarli per cambiarne la posizione: l'ordinamento passa automaticamente a «Manuale»;",
            "sulle copertine si attivano i comandi rapidi: eliminare (in alto a sinistra), raccolte (in alto al centro), preferiti (in alto a destra) e download (in basso a sinistra);",
            "i libri selezionati possono essere spostati all'inizio o alla fine, nascosti, eliminati, scaricati oppure resi disponibili online simultaneamente.",
          ],
        },
        {
          text: "**Raccolte:** è possibile creare raccolte per raggruppare libri affini, per esempio per autore o per genere. Si creano, si rinominano e si eliminano dalla scheda Raccolte, oppure attraverso la funzione aggiungi a raccolta del menu contestuale; lo stesso libro può essere inserito in più raccolte.",
        },
        {
          text: "**Copertina:** si può sostituire con un'immagine scelta dalle foto o dai file, oppure con una delle copertine predefinite, e applicare a tutte le viste o a una sola. L'originale si può sempre ripristinare.",
        },
      ],
    },
    {
      title: "Aspetto della libreria",
      items: [
        {
          text: "Il pulsante dello stile (il frontone classico) consente di scegliere lo stile (Antico, Classico o Moderno), la variante e l'essenza del legno o la finitura.",
        },
        {
          text: "**Vista dei libri:** copertine, oppure dorsi. Nella vista a dorsi far scorrere il dito lungo lo scaffale per visualizzare le copertine e doppio colpo o clic per aprire un libro.",
        },
        {
          text: "**Libri per scaffale:** si regolano separatamente per telefono e per tablet o computer; la scelta vale per lo stile e la variante in uso.",
        },
        {
          text: "Con lo schermo in orizzontale si possono affiancare due o più campate a seconda del modello. Nei modelli fotografici, «Adatta allo schermo» estende il mobile fino ai bordi.",
        },
        {
          text: "La scheda **Opzioni** comprende inoltre:",
          sub: [
            "**lingua**: 14 lingue disponibili;",
            "**barra degli strumenti**: sempre visibile, nascosta oppure manuale; nelle ultime due si mostra o si nasconde toccando la scritta LIBRARIVM; nascosta: la barra scompare dopo alcuni secondi di inattività e va riattivata all’occorrenza tramite tocco; manuale: un tocco nasconde e un tocco riattiva la barra;",
            "**aspetto della barra**: automatico, chiaro o scuro;",
            "**sfondo**: legno, oppure tinta unita, chiara di giorno e scura di sera;",
            "**carta** delle pagine nel lettore.",
          ],
        },
      ],
    },
    {
      title: "Lettura",
      items: [
        {
          text: "Toccando la copertina il libro si apre, e la lettura riprende sempre dal punto in cui era stata interrotta.",
        },
        {
          text: "**Barra superiore:**",
          sub: [
            "indice e segnalibri;",
            "nastro per segnare la pagina;",
            "impostazioni di lettura.",
          ],
        },
        {
          text: "**Impostazioni di lettura:**",
          sub: [
            "scorrimento per pagine o verticale;",
            "dimensione del testo, carattere (inclusi caratteri calligrafici e gotici), interlinea, giustificazione e margini;",
            "tema di sfondo: Carta, Seppia, Grigio, Notte, Salvia, Cipria, Lavanda o Cielo;",
            "tipo di carta;",
            "vista a due pagine, in orizzontale o sul computer;",
            "selettore delle pagine, lineare o con anteprime.",
          ],
        },
        {
          text: "**Per i PDF:** adattamento della pagina, colore della carta e ingrandimento.",
        },
        {
          text: "**Gesti:** scorrere verso il basso per tornare alla libreria, verso l'alto per mostrare i comandi.",
        },
      ],
    },
    {
      title: "Audiolibro",
      items: [
        {
          text: "«Audiolibro» legge il testo ad alta voce con le voci di sintesi installate sul dispositivo.",
        },
        {
          text: "Si possono scegliere la voce e il tipo di voce (automatica, femminile o maschile), la velocità e il tono. È possibile anche omettere numeri di nota, apici e pedici.",
        },
        {
          text: "I comandi consentono di mettere in pausa, riprendere e passare alla frase precedente o successiva. Il **timer di spegnimento** interrompe la lettura dopo un tempo stabilito o alla fine del capitolo.",
        },
        {
          text: "Durante l'ascolto lo schermo resta acceso. Per voci più naturali è possibile scaricare voci di qualità superiore attraverso le impostazioni del dispositivo:",
          sub: [
            "iPhone e iPad: Impostazioni › Accessibilità › Contenuto vocale › Voci;",
            "Android: impostazioni della sintesi vocale.",
          ],
        },
      ],
    },
    {
      title: "PDF: evidenziare, correggere, annotare",
      items: [
        {
          text: "Selezionando il testo compare una barra con i colori di evidenziazione e i comandi **Correggi** (sostituisce una parola o una frase), **Nota** (aggiunge un commento sulla pagina) e **Rimuovi**.",
        },
        {
          text: "L'evidenziatore in alto apre la ricerca nel testo e l'elenco di tutte le annotazioni del documento.",
        },
        {
          text: "Ogni modifica può essere annullata. Alla prima modifica l'app conserva il file originale, ripristinabile in qualsiasi momento.",
        },
        {
          text: "Le modifiche si applicano al dispositivo in cui sono state effettuate e non vengono trasmesse agli altri dispositivi sincronizzati.",
        },
      ],
    },
    {
      title: "Diari",
      items: [
        {
          text: "Con **+** → **«Nuovo diario»** viene creato un documento avente lo stile di un libro e collocato sugli scaffali insieme agli altri.",
        },
        {
          text: "Al momento della creazione vi è la possibilità di scegliere:",
          sub: [
            "copertina in pelle, in sei colori;",
            "impostazione delle pagine: per giorno, con la data di ciascuna pagina, oppure a foglio libero;",
            "rigatura: nessuna, righe o quadretti.",
          ],
        },
        {
          text: "Il testo può essere dettato tramite microfono sulla tastiera.",
        },
        {
          text: "Un diario può essere chiuso con il **lucchetto**: resta visibile sullo scaffale, ma le pagine sono cifrate e per l’apertura occorre la stessa password utilizzata per i libri nascosti.",
        },
        {
          text: "Per nascondere completamente il diario è possibile avvalersi della funzione nascondi, analogamente a quanto previsto per i libri.",
        },
      ],
    },
    {
      title: "Libri nascosti",
      items: [
        {
          text: "I libri nascosti sono custoditi in una sezione protetta da password e sono cifrati sul dispositivo; la libreria non ne rivela l'esistenza.",
        },
        {
          text: "Per nasconderne uno, mantenere la pressione e scegliere «Nascondi» dal menu contestuale. Per accedervi successivamente: **Opzioni → Libri nascosti**.",
        },
        {
          text: "Alla creazione della password l'app fornisce una **chiave di recupero**: va conservata con cura, perché è l'unica modalità di accesso in caso di password dimenticata.",
        },
        {
          text: "Per ulteriori dettagli è possibile consultare la **guida ai libri nascosti**, disponibile all'interno della sezione.",
        },
      ],
    },
    {
      title: "Sincronizzare più dispositivi",
      items: [
        {
          text: "In **Opzioni → Sincronizzazione** si collega una cartella di un servizio cloud (iCloud Drive, OneDrive, Google Drive, Dropbox…). Su Android la scelta della cartella avviene tramite selettore di sistema.",
        },
        {
          text: "Collegando la stessa cartella su ogni dispositivo, libri, posizioni di lettura, preferiti e raccolte restano allineati. L’applicazione, anche per una precisa scelta in tema di Privacy, non prevede alcun account: la sincronizzazione, se necessaria, può avvenire attraverso servizi cloud sottoscritti dall’utente. Diversamente i libri rimarranno salvati solo in locale.",
        },
        {
          text: "**Libri su questo dispositivo** (scelta da effettuare per ciascun dispositivo):",
          sub: [
            "**Scaricare tutti:** ogni libro della cartella viene scaricato subito;",
            "**Solo su richiesta:** sono visibili soltanto i dettagli e le copertine, contrassegnate da una nuvoletta. Il download del libro avviene al momento dell’apertura e resta successivamente disponibile anche in modalità offline, fino a rimozione del download o eliminazione automatica.",
          ],
        },
        {
          text: "**Rimuovere download** libera spazio conservando il libro nella libreria e nella cartella condivisa. Se è attiva l’opzione «Scaricare tutti», un libro per cui sia stato rimosso il download non viene scaricato fino a successiva riapertura.",
        },
        {
          text: "**Eliminare i download dopo** (solo su richiesta): 1 giorno, 3 giorni, 1 settimana, 1 mese oppure mai, a partire dall'ultima apertura. Non vengono mai rimossi automaticamente:",
          sub: [
            "i libri in lettura;",
            "quelli contrassegnati attraverso l’opzione «Tenere sempre sul dispositivo»;",
            "il libro aperto;",
            "i PDF annotati sul dispositivo;",
            "i libri non ancora caricati nella cartella condivisa.",
          ],
        },
      ],
    },
    {
      title: "Conservare i propri libri",
      items: [
        {
          text: "I libri non sincronizzati sono salvati nella memoria dell'app: la disinstallazione ne comporta pertanto la cancellazione.",
        },
        {
          text: "Per evitarne la perdita è pertanto consigliabile attivare la sincronizzazione con una cartella cloud, oppure conservare una copia dei file originali.",
        },
      ],
    },
    {
      title: "Informazioni e assistenza",
      items: [
        {
          text: "Il pannello **Informazioni**, oltre alla presente guida, contiene l'informativa sulla privacy e le note legali.",
        },
        {
          text: "Per segnalare un problema, proporre miglioramenti o contribuire alle traduzioni è gradito il contatto:",
        },
        { contacts: true },
      ],
    },
  ],
  vault: [
    {
      title: "Dove si trovano?",
      items: [
        {
          text: "I libri nascosti sono custoditi in una sezione separata, protetta da password e cifrata sul dispositivo. Nulla, nella libreria o nella cartella condivisa, ne rivela l'esistenza.",
        },
        {
          text: "Per nascondere un libro non è richiesta alcuna password. All'accesso, una password errata riceve sempre la stessa risposta, cioè la proposta di creare una nuova sezione, che esistano sezioni o no.",
        },
      ],
    },
    {
      title: "Creare la password",
      items: [
        {
          text: "Aprire **Opzioni → Libri nascosti** e inserire una password di almeno 4 caratteri, anche diversa da quella del dispositivo.",
        },
        {
          text: "Se la password non apre alcuna sezione, l'app propone di crearne una nuova: inserirla di nuovo per conferma e toccare **«Creare»**. Se invece era stata digitata in modo errato, toccare **«Annulla»** e riprovare.",
        },
        {
          text: "L'app mostra la **chiave di recupero**: 8 gruppi di 4 caratteri, per esempio ABCD-EFGH-…. Questa viene mostrata **una sola volta**. Si consiglia di copiare o condividere: conservare in un gestore di password o trascrivere su carta e successivamente confermare attraverso «L'ho salvata».",
        },
      ],
      ordered: true,
    },
    {
      title: "Aprire la sezione",
      items: [
        {
          text: "**Opzioni → Libri nascosti**, poi inserire la password.",
        },
        {
          text: "Se è attivo lo sblocco biometrico (Face ID, Touch ID, oppure impronta o volto su Android), la sezione si apre anche senza digitare la password.",
        },
      ],
    },
    {
      title: "Nascondere e mostrare i libri",
      items: [
        {
          text: "**Nascondere:**",
          sub: [
            "dalla libreria, con il menu del libro → «Nascondi»;",
            "con più libri insieme, in modalità modifica;",
            "dall'interno della sezione, con «Aggiungi libri».",
          ],
        },
        {
          text: "Il libro nascosto dalla libreria va nella **sezione principale** o, se non è stata impostata, nell'ultima sezione aperta sul dispositivo. Per spostarlo in un'altra sezione: «Mostra nella libreria», poi entrare nell'altra sezione e usare «Aggiungi libri».",
        },
        {
          text: "Se non è stata ancora creata alcuna password, i libri nascosti restano in attesa sul dispositivo ed entrano nella prima sezione creata. Per questo, dopo ogni «Nascondi», compare l'avviso di creare subito la password, per evitare che sia creata da altri utenti.",
        },
        {
          text: "**Mostrare:** «Mostra nella libreria» riporta il libro tra gli scaffali.",
        },
        {
          text: "I diari chiusi con il lucchetto richiedono la password della sezione a cui vengono legati.",
        },
      ],
    },
    {
      title: "Sicurezza",
      items: [
        {
          p: "All'interno della sezione, alla voce **Sicurezza**, si può:",
        },
        {
          text: "**cambiare la password**;",
        },
        {
          text: "**generare una nuova chiave di recupero**: quella precedente smette subito di funzionare;",
        },
        {
          text: "attivare o disattivare lo **sblocco biometrico**. Disattivandolo, l'accesso è consentito esclusivamente con la password;",
        },
        {
          text: "creare o eliminare una **password di copertura** (vedi punto 8).",
        },
      ],
    },
    {
      title: "Password dimenticata: la chiave di recupero",
      items: [
        {
          text: "Dopo 5 tentativi errati, che esista o no una sezione, compare il collegamento **«Password dimenticata? Se esiste una sezione nascosta e si è in possesso della chiave di recupero, inserirla ora»**. Contano come tentativi errati solo quelli conclusi con «Annulla»; la creazione di una nuova sezione non viene conteggiata.",
        },
        {
          text: "Inserire la chiave di recupero. Spazi, trattini, maiuscole e minuscole non contano; i caratteri ambigui (I, O, 0, 1) non vengono mai usati.",
        },
        {
          text: "Se la chiave è corretta, l'app chiede di scegliere una nuova password.",
        },
        {
          p: "Dopo il recupero è consigliabile generare una nuova chiave e conservarla.",
        },
      ],
      ordered: true,
    },
    {
      title: "Senza password e senza chiave",
      items: [
        {
          text: "Se si perdono entrambe, non esiste alcun modo per recuperare i libri, nemmeno da parte dello sviluppatore: la cifratura lo impedisce.",
        },
        {
          text: "L'unica possibilità è **Opzioni → «Azzera libri nascosti»**, che cancella definitivamente i libri nascosti di questo dispositivo e la loro password.",
        },
        {
          text: "Per proteggere i libri da azzeramenti non autorizzati:",
          sub: [
            "prima di procedere viene chiesto lo sblocco del dispositivo (codice, Face ID o impronta; sul computer la password di accesso, Touch ID o Windows Hello);",
            "la cancellazione non è immediata, ma avviene **dopo 7 giorni**: fino ad allora i libri restano intatti;",
            "accedendo alla sezione con la password corretta (o con la chiave di recupero), l'azzeramento si annulla automaticamente; si può annullare anche da **Opzioni → «Azzera libri nascosti»**.",
          ],
        },
        {
          text: "L'azzeramento riguarda solo il dispositivo su cui viene eseguito: se la sincronizzazione dei libri nascosti è attiva, le copie nella cartella condivisa e sugli altri dispositivi restano, cifrate, e si recuperano accedendo con la password.",
        },
        {
          text: "Nell'attesa è comunque possibile creare una nuova sezione con una nuova password.",
        },
      ],
    },
    {
      title: "Password di copertura e sezioni",
      items: [
        {
          text: "La password di copertura apre una **seconda sezione**, separata e fittizia, con libri propri. Può essere comunicata a chi chiede di vedere i libri nascosti, senza rivelare la sezione principale.",
        },
        {
          text: "Dopo averla creata, per aggiungere libri alla seconda sezione occorre uscire, entrare con la nuova password e usare «Aggiungi libri».",
        },
        {
          text: "**Sezione principale:**",
          sub: [
            "è quella da cui si vedono e si gestiscono tutte le sezioni del dispositivo, comprese quelle con password sconosciuta, che possono essere collegate o eliminate;",
            "si imposta una sola volta, con «Imposta come principale», ed esclusivamente dalla sezione vera: la scelta non è modificabile.",
          ],
        },
      ],
    },
    {
      title: "Sincronizzazione dei libri nascosti",
      items: [
        {
          text: "Con la cartella condivisa collegata, l'opzione **«Sincronizza i libri nascosti»** copia i libri nella cartella in forma cifrata, insieme a file esca: chi vi accede non può leggerli né dedurne l'esistenza.",
        },
        {
          text: "La sincronizzazione avviene mentre la sezione è aperta.",
        },
        {
          text: "Se su un dispositivo è stata creata una password diversa, le due sezioni non possono unirsi. In tal caso:",
          sub: [
            "azzerare i libri nascosti su quel dispositivo;",
            "entrare con la password usata sugli altri.",
          ],
          ordered: true,
        },
      ],
    },
  ],
};

const en: Guides = {
  app: [
    {
      title: "Adding books",
      items: [
        {
          text: "Tap **+** at the top right and choose **“Import books”**: one or several files can be selected at once. On a computer, files can also be dragged straight onto the library.",
        },
        {
          text: "Books can be opened from other apps (Files, mail, browser) with **“Open with”** or **“Share”** → Librarium.",
        },
        {
          text: "**Supported formats:** EPUB, MOBI, AZW and AZW3 (DRM-free), FB2, CBZ and PDF. TXT, Markdown, HTML, DOCX, RTF and ODT files are converted into books automatically.",
        },
        {
          text: "A book not yet opened carries the **“New”** ribbon. If a file is incomplete, the app recovers the readable content and reports the problem with a notice.",
        },
      ],
    },
    {
      title: "Organising the library",
      items: [
        {
          text: "The **All**, **Reading**, **Favourites** and **Collections** tabs filter the books shown on the shelves.",
        },
        {
          text: "The arrows button sets the order: recently read, recently added, title, author or manual.",
        },
        {
          text: "The magnifier searches books by title or author.",
        },
        {
          text: "Pressing and holding a book (right-click on a computer) opens its context menu: reading, favourites, collections, cover, rename, file information, download, hiding and deletion.",
        },
        {
          text: "**Edit mode (pencil):**",
          sub: [
            "tap books to select them, or press, hold and drag them to move them: the order switches to “Manual” automatically;",
            "quick controls appear on the covers: delete (top left), collections (top centre), favourites (top right) and download (bottom left);",
            "the selected books can be moved to the start or the end, hidden, deleted, downloaded or kept online only, all at once.",
          ],
        },
        {
          text: "**Collections:** group related books, for instance by author or genre. They are created, renamed and deleted from the Collections tab, or with “Collections…” in the context menu; the same book can belong to several collections.",
        },
        {
          text: "**Cover:** can be replaced with a picture from photos or files, or with one of the built-in covers, for every view or just one. The original can always be restored.",
        },
      ],
    },
    {
      title: "Library appearance",
      items: [
        {
          text: "The style button (the classical pediment) chooses the style (Antique, Classic or Modern), the variant and the wood or finish.",
        },
        {
          text: "**Book view:** covers or spines. In the spine view, slide a finger along the shelf to see the covers and tap twice (or double-click) to open a book.",
        },
        {
          text: "**Books per shelf:** set separately for phones and for tablets or computers; the choice applies to the style and variant in use.",
        },
        {
          text: "With the screen in landscape, two or more bays can stand side by side, depending on the model. In the photographic models, “Fit to screen” stretches the bookcase to the edges.",
        },
        {
          text: "**Options** also include:",
          sub: [
            "**language**: 14 languages available;",
            "**toolbar**: always visible, hidden or manual; in the last two it is shown or hidden by tapping LIBRARIVM; hidden: the bar disappears after a few seconds of inactivity and is brought back with a tap when needed; manual: one tap hides the bar and another brings it back;",
            "**toolbar look**: automatic, light or dark;",
            "**background**: wood, or a plain colour, light by day and dark in the evening;",
            "**paper** of the pages in the reader.",
          ],
        },
      ],
    },
    {
      title: "Reading",
      items: [
        {
          text: "Tapping the cover opens the book, and reading always resumes where it was left.",
        },
        {
          text: "**Top bar:**",
          sub: ["contents and bookmarks;", "ribbon to mark the page;", "reading settings."],
        },
        {
          text: "**Reading settings:**",
          sub: [
            "page or vertical scrolling;",
            "text size, typeface (including handwritten, calligraphic and gothic ones), line spacing, justification and margins;",
            "background theme: Paper, Sepia, Grey, Night, Sage, Blush, Lavender or Sky;",
            "paper type;",
            "two-page view, in landscape or on a computer;",
            "page selector, linear or with previews.",
          ],
        },
        {
          text: "**For PDFs:** page fit, paper colour and zoom.",
        },
        {
          text: "**Gestures:** swipe down to go back to the library, up to show the controls.",
        },
      ],
    },
    {
      title: "Audiobook",
      items: [
        {
          text: "“Audiobook” reads the text aloud with the speech voices installed on the device.",
        },
        {
          text: "The voice and its type (automatic, female or male), speed and pitch can be chosen. Note numbers, superscripts and subscripts can also be skipped.",
        },
        {
          text: "The controls pause, resume and move to the previous or next sentence. The **sleep timer** stops reading after a set time or at the end of the chapter.",
        },
        {
          text: "The screen stays on while listening. For more natural voices, higher-quality voices can be downloaded in the device settings:",
          sub: [
            "iPhone and iPad: Settings › Accessibility › Spoken Content › Voices;",
            "Android: text-to-speech settings.",
          ],
        },
      ],
    },
    {
      title: "PDF: highlight, correct, annotate",
      items: [
        {
          text: "Selecting text shows a bar with the highlight colours and the **Correct** (replaces a word or a sentence), **Note** (adds a comment on the page) and **Remove** commands.",
        },
        {
          text: "The highlighter at the top opens the text search and the list of all the annotations of the document.",
        },
        {
          text: "Every change can be undone. At the first change the app keeps the original file, which can be restored at any time.",
        },
        {
          text: "Changes apply to the device where they were made and are not sent to the other synchronised devices.",
        },
      ],
    },
    {
      title: "Diaries",
      items: [
        {
          text: "**+** → **“New diary”** creates a document shaped like a book, placed on the shelves with the others.",
        },
        {
          text: "When creating it, the following can be chosen:",
          sub: [
            "leather cover, in six colours;",
            "page layout: by day, with the date of each page, or free sheet;",
            "ruling: none, lines or squares.",
          ],
        },
        {
          text: "The text can be dictated with the keyboard microphone.",
        },
        {
          text: "A diary can be closed with the **padlock**: it stays visible on the shelf, but its pages are encrypted and opening it requires the same password used for the hidden books.",
        },
        {
          text: "To hide the diary completely, use “Hide”, as for books.",
        },
      ],
    },
    {
      title: "Hidden books",
      items: [
        {
          text: "Hidden books are kept in a password-protected section and encrypted on the device; the library does not reveal that they exist.",
        },
        {
          text: "To hide one, press and hold it and choose “Hide” in the context menu. To reach them later: **Options → Hidden books**.",
        },
        {
          text: "When the password is created, the app provides a **recovery key**: keep it safe, since it is the only way back in if the password is forgotten.",
        },
        {
          text: "For more details, see the **hidden books guide**, available inside the section.",
        },
      ],
    },
    {
      title: "Synchronising several devices",
      items: [
        {
          text: "**Options → Synchronisation** links a folder of a cloud service (iCloud Drive, OneDrive, Google Drive, Dropbox…). On Android the folder is chosen with the system picker.",
        },
        {
          text: "With the same folder linked on every device, books, reading positions, favourites and collections stay aligned. The app, also as a deliberate privacy choice, has no account: synchronisation, when needed, goes through cloud services the user already has. Otherwise books stay saved only on the device.",
        },
        {
          text: "**Books on this device** (a choice for each device):",
          sub: [
            "**Download all:** every book in the folder is downloaded straight away;",
            "**On request only:** only details and covers appear, marked with a small cloud. A book is downloaded when it is opened and then stays available offline too, until its download is removed or it goes automatically.",
          ],
        },
        {
          text: "**Remove download** frees space while keeping the book in the library and in the shared folder. With “Download all”, a book whose download was removed is not downloaded again until it is reopened.",
        },
        {
          text: "**Remove downloads after** (on request only): 1 day, 3 days, 1 week, 1 month or never, from the last opening. Never removed automatically:",
          sub: [
            "books being read;",
            "books marked “Always keep on device”;",
            "the open book;",
            "PDFs annotated on the device;",
            "books not yet uploaded to the shared folder.",
          ],
        },
      ],
    },
    {
      title: "Keeping your books",
      items: [
        {
          text: "Books not synchronised are saved in the app's storage: uninstalling the app deletes them.",
        },
        {
          text: "To avoid losing them, turn on synchronisation with a cloud folder, or keep a copy of the original files.",
        },
      ],
    },
    {
      title: "Information and support",
      items: [
        {
          text: "Besides this guide, the **Information** panel contains the privacy policy and the legal notes.",
        },
        {
          text: "To report a problem, suggest improvements or help with the translations, get in touch:",
        },
        { contacts: true },
      ],
    },
  ],
  vault: [
    {
      title: "Where are they?",
      items: [
        {
          text: "Hidden books are kept in a separate section, protected by a password and encrypted on the device. Nothing in the library or in the shared folder reveals that they exist.",
        },
        {
          text: "No password is needed to hide a book. When entering, a wrong password always gets the same answer, namely the offer to create a new section, whether sections exist or not.",
        },
      ],
    },
    {
      title: "Creating the password",
      ordered: true,
      items: [
        {
          text: "Open **Options → Hidden books** and enter a password of at least 4 characters, which can differ from the device's.",
        },
        {
          text: "If the password opens no section, the app offers to create a new one: enter it again to confirm and tap **“Create”**. If it was mistyped instead, tap **“Cancel”** and try again.",
        },
        {
          text: "The app shows the **recovery key**: 8 groups of 4 characters, for example ABCD-EFGH-…. It is shown **only once**. Copy or share it, keep it in a password manager or write it on paper, then confirm with “I saved it”.",
        },
      ],
    },
    {
      title: "Opening the section",
      items: [
        {
          text: "**Options → Hidden books**, then enter the password.",
        },
        {
          text: "If biometric unlock is on (Face ID, Touch ID, or fingerprint or face on Android), the section opens without typing the password.",
        },
      ],
    },
    {
      title: "Hiding and showing books",
      items: [
        {
          text: "**Hide:**",
          sub: [
            "from the library, with the book menu → “Hide”;",
            "several books at once, in edit mode;",
            "from inside the section, with “Add books”.",
          ],
        },
        {
          text: "A book hidden from the library goes into the **main section** or, if none has been set, into the section opened last on the device. To move it to another section: “Show in the library”, then enter the other section and use “Add books”.",
        },
        {
          text: "If no password has been created yet, hidden books wait on the device and go into the first section created. For this reason, after every “Hide” a notice suggests creating the password at once, to prevent it from being created by other users.",
        },
        {
          text: "**Show:** “Show in the library” puts the book back on the shelves.",
        },
        {
          text: "Diaries closed with the padlock require the password of the section they are tied to.",
        },
      ],
    },
    {
      title: "Security",
      items: [
        {
          p: "Inside the section, under **Security**, it is possible to:",
        },
        {
          text: "**change the password**;",
        },
        {
          text: "**create a new recovery key** (“New recovery key”): the previous one stops working at once;",
        },
        {
          text: "turn **biometric unlock** on or off. With it off, access is allowed only with the password;",
        },
        {
          text: "create or delete a **cover password** (see point 8).",
        },
      ],
    },
    {
      title: "Forgotten password: the recovery key",
      ordered: true,
      items: [
        {
          text: "After 5 wrong attempts, whether a section exists or not, the link **“Forgot the password? If a hidden section exists and you have the recovery key, enter it now”** appears. Only attempts ended with “Cancel” count as wrong; creating a new section is not counted.",
        },
        {
          text: "Enter the recovery key. Spaces, dashes, capitals and small letters do not matter; ambiguous characters (I, O, 0, 1) are never used.",
        },
        {
          text: "If the key is right, the app asks for a new password.",
        },
        {
          p: "After the recovery, it is advisable to create a new key and keep it.",
        },
      ],
    },
    {
      title: "Without password and key",
      items: [
        {
          text: "If both are lost, there is no way to recover the books, not even for the developer: the encryption prevents it.",
        },
        {
          text: "The only option is **Options → “Reset hidden books”**, which permanently deletes the hidden books on this device and their password.",
        },
        {
          text: "To protect the books from unauthorised resets:",
          sub: [
            "before going ahead, the device must be unlocked (code, Face ID or fingerprint; on a computer the login password, Touch ID or Windows Hello);",
            "the deletion is not immediate but takes place **after 7 days**: until then the books remain intact;",
            "entering the section with the correct password (or the recovery key) cancels the reset automatically; it can also be cancelled from **Options → “Reset hidden books”**.",
          ],
        },
        {
          text: "The reset concerns only the device where it is carried out: if synchronisation of the hidden books is on, the copies in the shared folder and on the other devices remain, encrypted, and are recovered by entering with the password.",
        },
        {
          text: "In the meantime, a new section with a new password can still be created.",
        },
      ],
    },
    {
      title: "Cover password and sections",
      items: [
        {
          text: "The cover password opens a **second section**, separate and decoy, with books of its own. It can be given to anyone who asks to see the hidden books, without revealing the main section.",
        },
        {
          text: "Once created, to add books to the second section, leave, enter with the new password and use “Add books”.",
        },
        {
          text: "**Main section:**",
          sub: [
            "it is the one from which all the sections of the device are seen and managed, including those with an unknown password, which can be linked or deleted;",
            "it is set only once, with “Set as main”, and only from the real section: the choice cannot be changed.",
          ],
        },
      ],
    },
    {
      title: "Synchronising hidden books",
      items: [
        {
          text: "With the shared folder linked, the **“Sync the hidden books”** option copies the books to the folder in encrypted form, together with decoy files: anyone with access can neither read them nor tell that they exist.",
        },
        {
          text: "Synchronisation takes place while the section is open.",
        },
        {
          text: "If a different password was created on a device, the two sections cannot merge. In that case:",
          sub: [
            "reset the hidden books on that device;",
            "enter with the password used on the others.",
          ],
          ordered: true,
        },
      ],
    },
  ],
};

export function guides(lang: Lang): Guides {
  return lang === "it" ? it : en;
}
