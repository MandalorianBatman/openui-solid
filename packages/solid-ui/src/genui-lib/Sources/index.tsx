import { dynamic, type JSX } from "@solidjs/web";
import { createContext, createMemo, For, Show, useContext, type Accessor } from "solid-js";
import { z } from "zod/v4";
import { httpUrl } from "../../components/_shared/utils/safeUrl.js";

export const CardSourceSchema = z.object({
  url: z.string().optional(),
  title: z.string(),
  sourceName: z.string(),
});

export type CardSource = z.infer<typeof CardSourceSchema>;

const CardSourceContext = createContext<Accessor<CardSource[]>>(() => []);

/** Makes a Card's `sources` available to its descendants. */
export function CardSourceProvider(props: {
  sources: CardSource[] | undefined;
  children: JSX.Element;
}) {
  return <CardSourceContext value={() => props.sources ?? []}>{props.children}</CardSourceContext>;
}

/**
 * The `sources` of the enclosing Card, in order (empty without one): `[n]` is the n-th. That is
 * the list the Card received after validation, so numbers follow it if the parser dropped an entry.
 */
export const useCardSources = () => useContext(CardSourceContext);

/** The numbered strip of references of the enclosing `CardSourceProvider`; empty without sources. */
export function Sources() {
  const sources = useCardSources();

  return (
    <Show when={sources().length > 0}>
      <div class="oui-sources">
        <div class="oui-sources__header">Sources</div>
        <ol class="oui-sources__list">
          <For each={sources()} keyed={false}>
            {(source, index) => {
              const href = createMemo(() => httpUrl(source()?.url));
              // A link when the address is safe, otherwise a plain box.
              const Card = dynamic(() => (href() ? "a" : "span"));
              return (
                <li class="oui-sources__item">
                  <Card
                    class={["oui-sources__card", { "oui-sources__card--link": !!href() }]}
                    href={href()}
                    target={href() ? "_blank" : undefined}
                    rel={href() ? "noopener noreferrer" : undefined}
                  >
                    <span class="oui-sources__number">{index + 1}</span>
                    <span class="oui-sources__name">{source()?.sourceName}</span>
                    <span class="oui-sources__title">{source()?.title}</span>
                  </Card>
                </li>
              );
            }}
          </For>
        </ol>
      </div>
    </Show>
  );
}
