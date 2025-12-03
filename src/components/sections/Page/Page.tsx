import { Text } from "@/components/ui";
import { ComponentProps } from "react";
import { PageAction, PageButton, SecondaryActionButtons } from "./PageActions";

export interface PageProps extends ComponentProps<"div"> {
  /** The heading of the page */
  heading: string;
  /** The primary action button */
  primaryAction?: PageAction;
  /** The secondary actions.
   *
   * Default:
   *
   * - If only one action, shows as a button (variant: secondary).
   * - If more than one action, shows the first action as a button (variant: secondary) and a connected disclosure triggered dropdown list of actions.
   */
  secondaryActions?: PageAction[];
}

export function Page({
  heading,
  primaryAction,
  secondaryActions,
  children,
  ...props
}: PageProps) {
  return (
    <div className="flex flex-1 flex-col gap-4" {...props}>
      {/** Page Heading Area */}
      <section
        id="NextHIS-PageHeading-Area"
        className="flex gap-4 justify-between items-center"
      >
        <Text as="h1">{heading}</Text>
        <div
          id="NextHIS-PageHeading-Actions"
          className="flex gap-2 items-center"
        >
          {!!primaryAction && (
            <PageButton variant="default" {...primaryAction} />
          )}
          {!!secondaryActions && (
            <SecondaryActionButtons actions={secondaryActions} />
          )}
        </div>
      </section>

      {/** Page Content Area */}
      {children}
    </div>
  );
}
