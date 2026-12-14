import { render } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";

import { I18nProvider, type Locale } from "~/i18n";

/** Renders a component inside `I18nProvider` (default locale `en`), as `App` does. */
export function renderWithI18n(ui: () => JSX.Element, options: { locale?: Locale } = {}) {
  const locale = options.locale ?? "en";
  return render(() => <I18nProvider locale={locale}>{ui()}</I18nProvider>);
}
