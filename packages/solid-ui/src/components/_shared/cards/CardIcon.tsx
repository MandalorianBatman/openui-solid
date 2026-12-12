import { IconWrapper } from "../icons/IconWrapper.js";

/** A lucide icon inside card blocks (chevrons, badges): the Icon component's renderer at card size. */
export function CardIcon(props: { name: string | undefined; size?: number }) {
  return <IconWrapper name={props.name} size={props.size ?? 16} class="oui-card-icon" />;
}
