// Testi lunghi del pannello «Informazioni»: informativa privacy e note legali (la guida è in
// guide-content.ts).
// Italiano e inglese; le altre lingue mostrano il testo inglese.
// L'informativa deve restare uguale a quella pubblicata online (docs/privacy/index.html).
import type { Lang } from "@/lib/i18n";

export interface InfoSection {
  title: string;
  body: string[];
}
export interface InfoTexts {
  privacy: InfoSection[];
  privacyUpdated: string;
  legal: InfoSection[];
}

export const PRIVACY_UPDATED = "2026-12-03";

const it: InfoTexts = {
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
