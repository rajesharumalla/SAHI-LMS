import { useApp } from '../context/AppContext';

export { dateLocale, tr } from './i18n';

/** Subscribes a component to the language setting, so text from `tr` updates at once. */
export function useLanguage() {
  return useApp().language;
}
