import { Title } from "@solidjs/meta";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { Loading } from "solid-js";

import { AppHeader } from "~/components/app-header";
import Loader from "~/components/loader";
import { I18nProvider, initialLocale, useI18n } from "~/i18n";
import { Router } from "~/router";

import "./styles.css";

export default function App() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false } },
  });

  return (
    <I18nProvider locale={initialLocale()}>
      <QueryClientProvider client={queryClient}>
        <Shell />
      </QueryClientProvider>
    </I18nProvider>
  );
}

function Shell() {
  const { t } = useI18n();
  return (
    <Router>
      {(props) => (
        <>
          <Title>{t("app.name")}</Title>
          <AppHeader />
          <main class="min-h-svh px-4 pt-6 pb-16 sm:px-6">
            <Loading fallback={<Loader />}>{props.children}</Loading>
          </main>
        </>
      )}
    </Router>
  );
}
