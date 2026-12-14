import { Title } from "@solidjs/meta";

import { Page } from "~/components/ui/layout";
import { useI18n } from "~/i18n";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <Page title={t("notFound.title")} description={t("notFound.description")}>
      <Title>{t("notFound.title")}</Title>
      <a class="text-primary underline underline-offset-4" href="/">
        {t("notFound.home")}
      </a>
    </Page>
  );
}
