import { buttonVariants, Button } from "@/components/ui";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui";
import { VariantProps } from "class-variance-authority";
import {
  RefAttributes,
  SVGProps,
  ComponentProps,
  ReactElement,
  ReactNode,
} from "react";

type IconProps = RefAttributes<SVGSVGElement> &
  Partial<SVGProps<SVGSVGElement>>;

export interface PageAction extends Omit<ComponentProps<"button">, "children"> {
  /** Unique ID of the Action */
  id: string;
  /** Action title to be displayed as text */
  title: string;
  /** Icon for the button */
  icon?: ReactElement<IconProps>;
  /** Tooltip if any */
  tooltip?: string | ReactNode;
}

export function PageButton({
  id,
  title,
  icon,
  tooltip,
  ...props
}: PageAction & VariantProps<typeof buttonVariants>) {
  return tooltip ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button id={id} variant="default" {...props} aria-label={title}>
          {icon && icon}
          {title}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>{tooltip}</p>
      </TooltipContent>
    </Tooltip>
  ) : (
    <Button id={id} variant="default" {...props}>
      {icon && icon}
      {title}
    </Button>
  );
}
