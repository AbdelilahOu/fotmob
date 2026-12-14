import { useI18n } from "~/i18n";

export default function Loader() {
  const { t } = useI18n();
  return (
    <div class="flex h-full items-center justify-center pt-8" role="status">
      <span class="h-5 w-5 animate-spin rounded-full border-2 border-current border-e-transparent" />
      <span class="sr-only">{t("common.loading")}</span>
    </div>
  );
}
