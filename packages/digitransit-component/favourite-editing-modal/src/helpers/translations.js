/* eslint sort-keys: "error" */
const translations = {
  de: {
    translation: {
      cancel: 'Abbrechen',
      delete: 'Löschen',
      'delete-place-header': 'Wollen Sie den Favoriten löschen?',
      'delete-place-name': 'Lösche Favorit: {name}',
      down: 'Favorit nach unten verschieben',
      'edit-place-name': 'Bearbeite Favorit: {name}',
      'edit-places': 'Bearbeite Favoriten',
      up: 'Favorit nach oben verschieben',
    },
  },
  en: {
    translation: {
      cancel: 'Cancel',
      delete: 'Delete',
      'delete-place-header': 'Do you want to delete the place?',
      'delete-place-name': 'Delete place: {name}',
      down: 'Move favourite down',
      'edit-place-name': 'Edit place: {name}',
      'edit-places': 'Edit places',
      up: 'Move favourite up',
    },
  },
  fi: {
    translation: {
      cancel: 'Peruuta',
      delete: 'Poista',
      'delete-place-header': 'Haluatko poistaa paikan?',
      'delete-place-name': 'Poista paikka: {name}',
      down: 'Siirrä suosikkisijaintia alaspäin',
      'edit-place-name': 'Muokkaa paikkaa: {name}',
      'edit-places': 'Muokkaa paikkoja',
      up: 'Siirrä suosikkisijaintia ylöpäin',
    },
  },
  it: {
    translation: {
      cancel: 'Annulla',
      delete: 'Elimina',
      'delete-place-header': 'Vuoi eliminare il luogo?',
      'delete-place-name': 'Elimina luogo: {name}',
      down: 'Sposta il preferito in basso',
      'edit-place-name': 'Modifica luogo: {name}',
      'edit-places': 'Modifica luoghi',
      up: 'Sposta il preferito in alto',
    },
  },
  pl: {
    translation: {
      cancel: 'Anuluj',
      delete: 'Usuń',
      'delete-place-header': 'Czy na pewno chcesz usunąć to miejsce?',
      'delete-place-name': 'Usuń miejsce: {name}',
      down: 'Przenieś ulubione niżej',
      'edit-place-name': 'Edytuj miejsce: {name}',
      'edit-places': 'Edytuj miejsca',
      up: 'Przenieś ulubione wyżej',
    },
  },
  sv: {
    translation: {
      cancel: 'Avbryt',
      delete: 'Ta bort',
      'delete-place-header': 'Vill du ta bort platsen?',
      'delete-place-name': 'Ta bort platsen: {name}',
      down: 'Flytta favoriten nedåt',
      'edit-place-name': 'Edit place: {name}',
      'edit-places': 'Redigera platser',
      up: 'Flytta favoriten uppåt',
    },
  },
};

export default translations;

/** Design system locales for languages it has no built-in messages for. */
export const hslfiLocales = {
  de: { code: 'de', messages: { CloseButton: { close: 'Schließen' } } },
  it: { code: 'it', messages: { CloseButton: { close: 'Chiudi' } } },
  pl: { code: 'pl', messages: { CloseButton: { close: 'Zamknij' } } },
};
