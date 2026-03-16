// Translations are now provided via window.api.getInitialState() and set here
let translations = {};
let currentLang = 'en';

function setTranslations(data) {
  translations = data;
}

function setLanguage(lang) {
  currentLang = translations[lang] ? lang : 'en';
  document.documentElement.lang = currentLang;
  document.documentElement.dir = currentLang === 'ur' ? 'rtl' : 'ltr';
}

function t(key) {
  const dict = translations[currentLang] || translations.en || {};
  return dict[key] || key;
}

window.i18n = { t, setLanguage, setTranslations };
