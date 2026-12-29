import * as bg from "@bgord/ui";
import { useRouter } from "@tanstack/react-router";
import { Language } from "iconoir-react";
import { useRef } from "react";
import { SupportedLanguages } from "../../modules/supported-languages";
import { Select } from "../components";
import { rootRoute } from "../router";

export function ProfileLanguageSelector() {
  const t = bg.useTranslations();
  const router = useRouter();
  const language = bg.useLanguage();

  const select = useRef<HTMLSelectElement>(null);
  const field = bg.useTextField({ name: "language", defaultValue: language });

  const mutation = bg.useMutation({
    perform: () =>
      fetch("/api/preferences/user-language/update", {
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ language: select.current?.value }),
      }),
    onSuccess: async () => {
      if (select.current) bg.Cookies.set("language", select.current.value);
      await router.invalidate({ filter: (match) => match.routeId === rootRoute.id, sync: true });
    },
    onError: field.clear,
  });

  return (
    <div aria-busy={mutation.isLoading} data-gap="5" data-stack="y">
      <div data-cross="center" data-gap="3" data-stack="x">
        <Language data-size="md" />
        <div>{t("profile.change_language.header")}</div>
      </div>

      <Select
        aria-label={t("profile.change_language.header")}
        {...bg.Autocomplete.off}
        {...field.input.props}
        disabled={mutation.isLoading}
        onChange={(event) => {
          field.handleChange(event);
          void mutation.mutate();
        }}
        ref={select}
      >
        {SupportedLanguages.map((option) => (
          <option key={option} value={option}>
            {t(`profile.change_language.${option}.value`)}
          </option>
        ))}
      </Select>

      {mutation.isError && (
        <output aria-live="assertive" data-tone="danger">
          {t("profile.change_language.error")}
        </output>
      )}
    </div>
  );
}
