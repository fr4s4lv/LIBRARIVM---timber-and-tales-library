// Testi lunghi del pannello «Informazioni»: guida, informativa privacy, note legali.
// Italiano e inglese; le altre lingue mostrano il testo inglese.
// L'informativa deve restare uguale a quella pubblicata online (docs/privacy/index.html).
import type { Lang } from "@/lib/i18n";

export interface InfoSection {
  title: string;
  body: string[];
}
export interface InfoTexts {
  guide: InfoSection[];
  privacy: InfoSection[];
  privacyUpdated: string;
  legal: InfoSection[];
}

export const PRIVACY_UPDATED = "2026-12-03";

const it: InfoTexts = {
  guide: [
    {
      title: "Aggiungere libri",
      body: [
        "Toccare + in alto a destra, poi «Importa libri», e scegliere uno o più file.",
        "Formati letti: EPUB, MOBI, AZW e AZW3 (senza DRM), FB2, CBZ, PDF. Vengono convertiti in libro anche TXT, Markdown, HTML, DOCX, RTF e ODT.",
        "Con + → «Nuovo diario» si crea un libro vuoto da scrivere, che sta sullo scaffale con gli altri.",
      ],
    },
    {
      title: "Organizzare la libreria",
      body: [
        "Le schede Tutti, In lettura, Preferiti e Raccolte filtrano gli scaffali; il pulsante con le frecce cambia l'ordinamento.",
        "Tenendo premuto un libro (clic destro sul computer) si apre il suo menu: preferiti, raccolte, copertina, eliminazione. Con la matita (Modifica) si selezionano più libri insieme e si riordinano.",
        "La lente cerca per titolo e autore.",
      ],
    },
    {
      title: "Stile della libreria",
      body: [
        "Il pennello apre lo stile: Antico, Moderno o Classico, con varianti ed essenze del legno.",
        "In «Libri per scaffale» si sceglie quanti libri mettere su ogni ripiano, separatamente per telefono e per tablet o computer. La scelta vale per lo stile e la variante in uso.",
        "Con lo schermo in orizzontale si possono affiancare due campate.",
      ],
    },
    {
      title: "Leggere",
      body: [
        "Toccare la copertina per aprire il libro; la lettura riprende sempre dal punto in cui era rimasta.",
        "Dalla barra in alto si raggiungono indice, segnalibri e impostazioni di lettura: carattere, dimensione del testo, margini, tema di sfondo e colore della carta.",
        "«Audiolibro» legge il testo ad alta voce con le voci installate sul dispositivo; si possono scegliere tipo di voce e velocità e saltare note e apici.",
      ],
    },
    {
      title: "PDF: evidenziare e correggere",
      body: [
        "Selezionare il testo per far comparire la barra: colori di evidenziazione, cestino per togliere un'evidenziazione, «Correggi» per sostituire una parola o una frase, «Nota» per aggiungere un commento.",
        "L'evidenziatore in alto apre gli strumenti: ricerca nel testo ed elenco di tutte le annotazioni.",
        "Ogni modifica si può annullare con «Annulla»; alla prima modifica l'app conserva il file originale, che si può ripristinare in qualsiasi momento.",
        "Nelle impostazioni di lettura, «Selettore pagine» → «Con anteprime» mostra le miniature delle pagine scorrendo.",
      ],
    },
    {
      title: "Libri nascosti",
      body: [
        "In Opzioni → «Libri nascosti» si possono custodire libri protetti da una password, cifrati sul dispositivo.",
        "La password non si può recuperare: se viene dimenticata, l'unica possibilità è «Azzera libri nascosti», che li cancella per sempre.",
      ],
    },
    {
      title: "Sincronizzare più dispositivi",
      body: [
        "In Opzioni → «Sincronizzazione» si sceglie una cartella di un servizio cloud (iCloud Drive, OneDrive, Google Drive…). Scegliendo la stessa cartella su ogni dispositivo, libri e posizioni di lettura restano allineati.",
        "Non serve alcun account Librarium: i dati passano solo per il servizio cloud scelto.",
        "Le modifiche fatte a un PDF dopo il primo caricamento restano sul dispositivo in cui sono state fatte.",
      ],
    },
    {
      title: "Conservare i propri libri",
      body: [
        "I libri stanno nella memoria dell'app: eliminando l'app si cancellano anche loro. Per non perderli conviene attivare la sincronizzazione con una cartella cloud o tenere una copia dei file.",
      ],
    },
  ],
  privacyUpdated: "Ultimo aggiornamento: 3 dicembre 2026",
  privacy: [
    {
      title: "In breve",
      body: [
        "Librarium è gratuita, senza pubblicità e senza account. Non raccoglie, non vende e non condivide dati personali: non ci sono statistiche d'uso, profilazione o sistemi di tracciamento.",
      ],
    },
    {
      title: "Titolare e contatti",
      body: [
        "Lo sviluppatore di Librarium, raggiungibile all'indirizzo frasalv@msn.com, al quale rivolgersi per qualsiasi domanda su questa informativa.",
      ],
    },
    {
      title: "Dati conservati sul dispositivo",
      body: [
        "Libri importati, diari, annotazioni, segnalibri, posizioni di lettura e preferenze vengono salvati solo nella memoria dell'app sul dispositivo. Lo sviluppatore non vi ha accesso.",
        "I libri nascosti sono cifrati con la password scelta, che non viene salvata né trasmessa.",
      ],
    },
    {
      title: "Sincronizzazione",
      body: [
        "Se viene attivata, la sincronizzazione copia libri e posizioni di lettura nella cartella cloud scelta (per esempio iCloud Drive). Quei dati sono gestiti dal fornitore del servizio cloud secondo le sue condizioni; Librarium non li invia a nessun altro.",
      ],
    },
    {
      title: "Connessioni a Internet",
      body: [
        "Per mostrare alcuni caratteri tipografici l'app li scarica da Google Fonts: come per ogni richiesta su Internet, Google riceve l'indirizzo IP del dispositivo. Nessun altro dato viene trasmesso.",
        "Le funzioni «Cerca», «Definizione» e «Traduci» del menu del testo aprono il browser su siti esterni solo quando vengono scelte.",
      ],
    },
    {
      title: "Contatti volontari",
      body: [
        "Scrivendo per email o su Instagram, l'indirizzo e il messaggio vengono usati solo per rispondere e non vengono ceduti a terzi.",
      ],
    },
    {
      title: "Minori",
      body: ["L'app non raccoglie dati di nessuno, quindi neanche di minori."],
    },
    {
      title: "Diritti",
      body: [
        "Poiché lo sviluppatore non detiene dati personali, non c'è nulla da consultare, correggere o cancellare presso di lui; tutti i dati si cancellano eliminando l'app o i singoli libri. Resta sempre possibile scrivere a frasalv@msn.com o rivolgersi al Garante per la protezione dei dati personali.",
      ],
    },
    {
      title: "Modifiche",
      body: [
        "Eventuali modifiche a questa informativa saranno pubblicate nell'app e nella pagina online, con la data di aggiornamento.",
      ],
    },
  ],
  legal: [
    {
      title: "Termini d'uso",
      body: [
        "Librarium è offerta gratuitamente, «così com'è», senza garanzie. Per le copie scaricate dall'App Store valgono le condizioni di licenza standard di Apple (EULA).",
        "I libri importati sono responsabilità di chi li importa: l'app serve a leggere file di cui si ha il diritto di disporre e non aggira protezioni DRM.",
      ],
    },
    {
      title: "Componenti open source",
      body: [
        "Librarium è costruita anche con i componenti elencati qui sotto, usati secondo le rispettive licenze, a cui va il ringraziamento dello sviluppatore.",
      ],
    },
  ],
};

const en: InfoTexts = {
  guide: [
    {
      title: "Adding books",
      body: [
        "Tap + at the top right, then “Import books”, and choose one or more files.",
        "Formats read: EPUB, MOBI, AZW and AZW3 (DRM-free), FB2, CBZ, PDF. TXT, Markdown, HTML, DOCX, RTF and ODT are converted into books.",
        "+ → “New diary” creates an empty book to write in, which sits on the shelf with the others.",
      ],
    },
    {
      title: "Organising the library",
      body: [
        "The All, Reading, Favourites and Collections tabs filter the shelves; the arrows button changes the order.",
        "Pressing and holding a book (right-click on a computer) opens its menu: favourites, collections, cover, delete. With the pencil (Edit) several books can be selected together and reordered.",
        "The magnifier searches by title and author.",
      ],
    },
    {
      title: "Bookcase style",
      body: [
        "The brush opens the style: Antique, Modern or Classic, with models and woods.",
        "“Books per shelf” sets how many books go on each shelf, separately for phone and for tablet or computer. The choice applies to the style and model in use.",
        "With the screen in landscape two bays can stand side by side.",
      ],
    },
    {
      title: "Reading",
      body: [
        "Tap a cover to open the book; reading always resumes where it was left.",
        "The top bar leads to the contents, bookmarks and reading settings: typeface, text size, margins, background theme and paper colour.",
        "“Audiobook” reads the text aloud with the voices installed on the device; voice type and speed can be chosen, and notes and superscripts skipped.",
      ],
    },
    {
      title: "PDF: highlighting and correcting",
      body: [
        "Select text to show the bar: highlight colours, the bin to remove a highlight, “Correct” to replace a word or a sentence, “Note” to add a comment.",
        "The highlighter at the top opens the tools: search in the text and a list of all annotations.",
        "Every change can be undone with “Undo”; at the first change the app keeps the original file, which can be restored at any time.",
        "In the reading settings, “Page selector” → “With previews” shows page thumbnails while scrolling.",
      ],
    },
    {
      title: "Hidden books",
      body: [
        "Options → “Hidden books” keeps books protected by a password, encrypted on the device.",
        "The password cannot be recovered: if it is forgotten, the only way out is “Reset hidden books”, which deletes them for good.",
      ],
    },
    {
      title: "Syncing several devices",
      body: [
        "Options → “Sync” chooses a folder of a cloud service (iCloud Drive, OneDrive, Google Drive…). Choosing the same folder on every device keeps books and reading positions in step.",
        "No Librarium account is needed: the data only goes through the chosen cloud service.",
        "Changes made to a PDF after its first upload stay on the device where they were made.",
      ],
    },
    {
      title: "Keeping your books",
      body: [
        "Books are stored inside the app: deleting the app deletes them too. To avoid losing them, turn on sync with a cloud folder or keep a copy of the files.",
      ],
    },
  ],
  privacyUpdated: "Last updated: 3 December 2026",
  privacy: [
    {
      title: "In short",
      body: [
        "Librarium is free, has no ads and no accounts. It does not collect, sell or share personal data: there are no usage statistics, profiling or tracking.",
      ],
    },
    {
      title: "Controller and contact",
      body: [
        "The developer of Librarium, reachable at frasalv@msn.com, for any question about this notice.",
      ],
    },
    {
      title: "Data kept on the device",
      body: [
        "Imported books, diaries, annotations, bookmarks, reading positions and preferences are saved only in the app's storage on the device. The developer has no access to them.",
        "Hidden books are encrypted with the chosen password, which is neither saved nor sent anywhere.",
      ],
    },
    {
      title: "Sync",
      body: [
        "When turned on, sync copies books and reading positions into the chosen cloud folder (for example iCloud Drive). That data is handled by the cloud provider under its own terms; Librarium sends it to no one else.",
      ],
    },
    {
      title: "Internet connections",
      body: [
        "To show some typefaces the app downloads them from Google Fonts: as with any request on the Internet, Google receives the device's IP address. No other data is sent.",
        "The “Search”, “Define” and “Translate” items of the text menu open the browser on external sites only when chosen.",
      ],
    },
    {
      title: "Voluntary contact",
      body: [
        "When writing by email or on Instagram, the address and message are used only to reply and are not passed on to anyone.",
      ],
    },
    {
      title: "Children",
      body: ["The app collects no one's data, children's included."],
    },
    {
      title: "Your rights",
      body: [
        "As the developer holds no personal data, there is nothing to access, correct or erase with him; all data is erased by deleting the app or single books. Writing to frasalv@msn.com or contacting a data protection authority is always possible.",
      ],
    },
    {
      title: "Changes",
      body: [
        "Any change to this notice will be published in the app and on the web page, with the date of the update.",
      ],
    },
  ],
  legal: [
    {
      title: "Terms of use",
      body: [
        "Librarium is offered free of charge, “as is”, without warranty. Copies downloaded from the App Store are covered by Apple's standard licence terms (EULA).",
        "Imported books are the responsibility of whoever imports them: the app is meant for reading files one is entitled to use and does not bypass DRM protection.",
      ],
    },
    {
      title: "Open-source components",
      body: [
        "Librarium is also built with the components listed below, used under their own licences, with the developer's thanks.",
      ],
    },
  ],
};

export function infoTexts(lang: Lang): InfoTexts {
  return lang === "it" ? it : en;
}
